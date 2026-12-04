import BackgroundTasks
import UIKit
import UserNotifications

/// Looks for new episodes while the app isn't in view, on the schedule chosen
/// in More, and tells of them with a notification each. The iPhone's side of
/// what RefreshWorker.java does in the Android app.
///
/// It doesn't do what a refresh in the app does (that is the web app's work):
/// it reads the start of each feed whose show has its bell on, and takes as
/// new any episode that came out after the newest the app knew of (which the
/// app says, in `RefreshPlugin.configure`). The episodes themselves come into
/// the Inbox when the app is next opened, and refreshes: tapping a
/// notification does that.
///
/// iOS runs it when it suits it, and no sooner than asked: how often depends
/// on how much the app is used, and it isn't run at all with Background App
/// Refresh turned off (in Settings), in Low Power Mode, or once the app has
/// been swiped away.
enum BackgroundRefresh {

    /// The task's name, as Info.plist permits it (BGTaskSchedulerPermittedIdentifiers).
    static let task = "app.bottlenose.refresh"
    /// What the app last said: the schedule, and the shows to look at.
    private static let config = "refresh.config"
    /// Ids of episodes told of here, for the app not to tell of again.
    private static let told = "refresh.told"
    /// When the next look is due, and the schedule that was set by.
    private static let due = "refresh.due"
    private static let dueMinutes = "refresh.dueMinutes"
    /// Groups the notifications, as the app's own are.
    private static let thread = "new-episodes"
    /// Episodes read from the start of a feed: the new ones are there.
    private static let items = 30
    /// As much of a feed as is read for them.
    private static let bytes = 1_000_000
    /// New episodes told of for one show at one time.
    private static let perShow = 3
    private static let toldKept = 300
    /// Feeds read at one time: iOS gives a look about half a minute in all.
    private static let atOnce = 6

    private static var defaults: UserDefaults { .standard }

    /// Says what to do when iOS runs the task. Before the app has finished
    /// launching, as iOS requires.
    static func register() {
        BGTaskScheduler.shared.register(forTaskWithIdentifier: task, using: nil) { task in
            // The next look is asked for at each one: iOS has no repeating task.
            schedule(restart: true)
            let work = Task {
                await look()
                task.setTaskCompleted(success: !Task.isCancelled)
            }
            task.expirationHandler = { work.cancel() }
        }
    }

    // MARK: What the app said

    static func configure(_ said: [String: Any]) {
        if let data = try? JSONSerialization.data(withJSONObject: said) {
            defaults.set(data, forKey: config)
        }
        schedule(restart: false)
    }

    private struct Show {
        let id: String
        let name: String
        let feedUrl: URL
        /// When the newest episode the app knows of came out (ms).
        let since: Int64
    }

    private struct Config {
        var minutes = 0
        var notify = false
        /// The shows to look at: those with their bell on, and a feed.
        var watched: [Show] = []
    }

    private static func said() -> Config {
        guard let data = defaults.data(forKey: config),
              let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
        else { return Config() }
        var result = Config()
        result.minutes = (json["minutes"] as? NSNumber)?.intValue ?? 0
        result.notify = json["notify"] as? Bool ?? false
        for show in json["shows"] as? [[String: Any]] ?? [] {
            guard show["bell"] as? Bool == true,
                  let id = show["id"] as? String,
                  let feed = show["feedUrl"] as? String, let url = URL(string: feed)
            else { continue }
            result.watched.append(Show(
                id: id,
                name: show["name"] as? String ?? "",
                feedUrl: url,
                since: (show["since"] as? NSNumber)?.int64Value ?? 0))
        }
        return result
    }

    /// The episodes told of in the background.
    static func toldEpisodes() -> [String] {
        defaults.stringArray(forKey: told) ?? []
    }

    // MARK: The schedule

    /// Sets the schedule from what the app last said, or takes it away. A
    /// wait already begun is kept (when only the list of shows has changed,
    /// say) unless `restart`.
    private static func schedule(restart: Bool) {
        let config = said()
        guard config.minutes > 0, config.notify, !config.watched.isEmpty else {
            BGTaskScheduler.shared.cancel(taskRequestWithIdentifier: task)
            defaults.removeObject(forKey: due)
            return
        }
        let now = Date()
        var at = now.addingTimeInterval(Double(config.minutes) * 60)
        if !restart, defaults.integer(forKey: dueMinutes) == config.minutes,
           let waiting = defaults.object(forKey: due) as? Date, waiting > now, waiting < at {
            at = waiting
        }
        defaults.set(at, forKey: due)
        defaults.set(config.minutes, forKey: dueMinutes)
        // Takes the place of one already asked for.
        let request = BGAppRefreshTaskRequest(identifier: task)
        request.earliestBeginDate = at
        do {
            try BGTaskScheduler.shared.submit(request)
        } catch {
            // The simulator has no background tasks; nor a phone with
            // Background App Refresh turned off for the app.
            print("Background refresh not scheduled: \(error)")
        }
    }

    // MARK: Looking

    /// Looks once. `whatever` the app being in view (for trying it out).
    static func look(whatever: Bool = false) async {
        // The app is in view: it does its own refreshing, and its own telling.
        if !whatever, await MainActor.run(body: { UIApplication.shared.applicationState == .active }) { return }
        let config = said()
        guard config.minutes > 0, config.notify, !config.watched.isEmpty else { return }
        // Not allowed to notify: there would be nothing to show for it.
        let allowed = await UNUserNotificationCenter.current().notificationSettings().authorizationStatus
        guard allowed == .authorized || allowed == .provisional else { return }

        await withTaskGroup(of: Void.self) { group in
            var waiting = config.watched[...]
            var running = 0
            while !Task.isCancelled, let show = waiting.popFirst() {
                if running >= atOnce {
                    await group.next()
                    running -= 1
                }
                group.addTask {
                    do {
                        try await look(at: show)
                    } catch {
                        print("Not looked at: \(show.name): \(error)")
                    }
                }
                running += 1
            }
        }
    }

    private struct Failed: Error, CustomStringConvertible {
        let description: String
    }

    private static func look(at show: Show) async throws {
        // The newest episode known: by the app, or by an earlier look here.
        let sinceKey = "refresh.since:" + show.id
        let etagKey = "refresh.etag:" + show.id
        let modifiedKey = "refresh.modified:" + show.id
        let since = max(show.since, (defaults.object(forKey: sinceKey) as? NSNumber)?.int64Value ?? 0)

        // Asked "if changed" here, not by the system's cache, to hear when it hasn't.
        var request = URLRequest(url: show.feedUrl, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 15)
        if let etag = defaults.string(forKey: etagKey) { request.setValue(etag, forHTTPHeaderField: "If-None-Match") }
        if let modified = defaults.string(forKey: modifiedKey) { request.setValue(modified, forHTTPHeaderField: "If-Modified-Since") }
        let (stream, response) = try await URLSession.shared.bytes(for: request)
        guard let http = response as? HTTPURLResponse else { throw Failed(description: "Not HTTP") }
        if http.statusCode == 304 { return }
        guard http.statusCode == 200 else { throw Failed(description: "HTTP \(http.statusCode)") }
        // Only the start of the feed: leaving off here ends the download.
        var data = Data()
        for try await byte in stream {
            data.append(byte)
            if data.count >= bytes { break }
        }
        let read = FeedStart.read(data, items: items)

        var newest = since
        var fresh: [FeedStart.Item] = []
        for item in read {
            guard item.title != nil, item.audio != nil, item.published > since else { continue }
            newest = max(newest, item.published)
            fresh.append(item)
        }
        // A show never looked at, by the app or here: nothing is new yet.
        if since > 0, !fresh.isEmpty {
            let episodes = fresh.prefix(perShow).map { show.id + "|" + ($0.guid ?? $0.audio!) }
            for (episode, item) in zip(episodes, fresh) {
                await tell(episode: episode, show: show.name, title: item.title!)
            }
            // Shows are looked at side by side: the list is one at a time's.
            await MainActor.run {
                defaults.set(Array((toldEpisodes() + episodes).suffix(toldKept)), forKey: told)
            }
        }
        defaults.set(http.value(forHTTPHeaderField: "ETag"), forKey: etagKey)
        defaults.set(http.value(forHTTPHeaderField: "Last-Modified"), forKey: modifiedKey)
        defaults.set(NSNumber(value: newest), forKey: sinceKey)
    }

    // MARK: Telling

    /// The number the app gives an episode's notification (episode_notices.ts).
    static func number(for episode: String) -> Int64 {
        var hash: Int32 = 0
        for scalar in episode.unicodeScalars {
            hash = hash &* 31 &+ Int32(truncatingIfNeeded: scalar.value)
        }
        return abs(Int64(hash))
    }

    private static func tell(episode: String, show: String, title: String) async {
        let content = UNMutableNotificationContent()
        content.title = show.isEmpty ? "New episode" : show
        content.body = title
        content.sound = .default
        content.threadIdentifier = thread
        // As the notifications plugin keeps what the app gives it, so that a
        // tap reaches the app as it does for one of the app's own.
        content.userInfo = ["cap_extra": ["episodeId": episode]]
        let request = UNNotificationRequest(identifier: String(number(for: episode)), content: content, trigger: nil)
        do {
            try await UNUserNotificationCenter.current().add(request)
        } catch {
            print("Not told of: \(title): \(error)")
        }
    }
}

/// The first episodes of a feed (RSS 2.0), read as far as they go: the feed
/// may have been cut short.
private final class FeedStart: NSObject, XMLParserDelegate {

    /// One episode in a feed, as far as this needs to know it.
    struct Item {
        var title: String?
        var guid: String?
        var audio: String?
        /// When it came out, in ms (0 if that can't be read).
        var published: Int64 = 0
    }

    static func read(_ data: Data, items: Int) -> [Item] {
        let reader = FeedStart(wanted: items)
        let parser = XMLParser(data: data)
        parser.delegate = reader
        parser.parse()
        return reader.items
    }

    private let wanted: Int
    private var items: [Item] = []
    private var item: Item?
    private var depth = 0
    /// How deep the item being read is.
    private var itemDepth = 0
    /// The text of the item's child being read, if it is one of those wanted.
    private var text: String?

    private init(wanted: Int) {
        self.wanted = wanted
    }

    func parser(_ parser: XMLParser, didStartElement name: String, namespaceURI: String?, qualifiedName: String?, attributes: [String: String] = [:]) {
        depth += 1
        if item == nil {
            if name == "item" {
                item = Item()
                itemDepth = depth
            }
        } else if depth == itemDepth + 1 {
            // An item's own children, not theirs.
            switch name {
            case "title", "guid", "pubDate": text = ""
            case "enclosure": item?.audio = attributes["url"]
            default: break
            }
        }
    }

    func parser(_ parser: XMLParser, foundCharacters string: String) {
        text? += string
    }

    func parser(_ parser: XMLParser, foundCDATA block: Data) {
        text? += String(decoding: block, as: UTF8.self)
    }

    func parser(_ parser: XMLParser, didEndElement name: String, namespaceURI: String?, qualifiedName: String?) {
        defer { depth -= 1 }
        guard item != nil else { return }
        if depth == itemDepth + 1, let text {
            let value = text.trimmingCharacters(in: .whitespacesAndNewlines)
            self.text = nil
            if !value.isEmpty {
                switch name {
                case "title": item?.title = value
                case "guid": item?.guid = value
                case "pubDate": item?.published = Self.date(value)
                default: break
                }
            }
        } else if depth == itemDepth, name == "item" {
            items.append(item!)
            item = nil
            if items.count >= wanted { parser.abortParsing() }
        }
    }

    private static let dates: [DateFormatter] = [
        "EEE, dd MMM yyyy HH:mm:ss Z", "EEE, dd MMM yyyy HH:mm:ss zzz", "dd MMM yyyy HH:mm:ss Z", "EEE, dd MMM yyyy HH:mm Z",
    ].map { pattern in
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = pattern
        return formatter
    }

    /// When a pubDate says, in ms (0 if it can't be read).
    private static func date(_ text: String) -> Int64 {
        for formatter in dates {
            if let date = formatter.date(from: text) { return Int64(date.timeIntervalSince1970 * 1000) }
        }
        return 0
    }
}
