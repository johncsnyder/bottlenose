package app.bottlenose;

import android.net.Uri;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/**
 * Downloads episodes' audio to files for the web app (src/audio_files.ts):
 * straight to the device's storage, so that none of it has to cross to the
 * web view, with word of how far each has got.
 *
 * A download can be stopped ({@code cancel}), which ends its request there
 * and then. One that fails partway leaves what it had beside where the file
 * is to go (".part", and ".part.json" saying what it's part of), and the
 * next try at it carries on from there, if the host will send the rest of
 * that same file; if not, it starts again from nothing.
 *
 * Hosts that insert ads send a different file to each request, and send
 * each request round several other hosts first. So what's carried on is
 * the file at the address those led to, and only if the host says it's
 * still the same one (by its ETag or date, and its length).
 */
@CapacitorPlugin(name = "Download")
public class DownloadPlugin extends Plugin {

    /** Word of progress no more often than this (ms): each crosses to the web view. */
    private static final long PROGRESS_MS = 250;
    private static final int MAX_REDIRECTS = 10;
    private static final int CONNECT_TIMEOUT_MS = 15_000;
    private static final int READ_TIMEOUT_MS = 30_000;

    private final ExecutorService threads = Executors.newCachedThreadPool();
    /** The downloads under way, by the id the web app gave each. */
    private final Map<String, Task> tasks = new ConcurrentHashMap<>();

    /** A download under way. */
    private static final class Task {

        volatile boolean cancelled = false;
        /** Cancelled, but what it has is to be left for another try. */
        volatile boolean keep = false;
        volatile HttpURLConnection connection;
    }

    /** What a download was stopped for, when it's not a failure. */
    private static final class Cancelled extends Exception {}

    /**
     * Downloads {@code url} to the file at {@code path} (a path, or a file:
     * address), under {@code id}. Resolves when the whole file is there,
     * with its size and how much of it was carried on from an earlier try;
     * or as {@code cancelled}, if it's stopped.
     */
    @PluginMethod
    public void start(PluginCall call) {
        String id = call.getString("id");
        String url = call.getString("url");
        String path = call.getString("path");
        if (id == null || url == null || path == null) {
            call.reject("A download needs an id, a url and a path");
            return;
        }
        Task task = new Task();
        if (tasks.putIfAbsent(id, task) != null) {
            call.reject("Already downloading " + id);
            return;
        }
        File file = new File(path.startsWith("file:") ? Uri.parse(path).getPath() : path);
        threads.execute(() -> {
            File part = new File(file.getPath() + ".part");
            File about = new File(file.getPath() + ".part.json");
            try {
                long resumed = download(id, task, url, part, about);
                if (file.exists() && !file.delete()) throw new Exception("The old file couldn't be replaced");
                if (!part.renameTo(file)) throw new Exception("The download couldn't be put in place");
                about.delete();
                JSObject result = new JSObject();
                result.put("id", id);
                result.put("size", file.length());
                result.put("resumedFrom", resumed);
                call.resolve(result);
            } catch (Exception e) {
                // Stopped (which ends the request with an error of its own):
                // not a failure, so not rejected, which would be logged as one.
                if (task.cancelled || e instanceof Cancelled) {
                    if (!task.keep) {
                        part.delete();
                        about.delete();
                    }
                    JSObject result = new JSObject();
                    result.put("id", id);
                    result.put("cancelled", true);
                    call.resolve(result);
                } else {
                    // What it had stays, to be carried on from.
                    call.reject(e.getMessage() == null ? e.toString() : e.getMessage(), "FAILED", e);
                }
            } finally {
                tasks.remove(id, task);
            }
        });
    }

    /**
     * Stops the download under {@code id}, if there is one, and removes what
     * it had fetched (unless {@code keep}: then the next try carries on from
     * it). The download's own call resolves, as cancelled.
     */
    @PluginMethod
    public void cancel(PluginCall call) {
        String id = call.getString("id");
        Task task = id == null ? null : tasks.get(id);
        if (task != null) {
            task.keep = Boolean.TRUE.equals(call.getBoolean("keep", false));
            task.cancelled = true;
            HttpURLConnection connection = task.connection;
            // Off the calling thread: ending a request can wait on the network.
            if (connection != null) threads.execute(connection::disconnect);
        }
        call.resolve();
    }

    /**
     * Fetches the file into {@code part}, carrying on from what's there if
     * the host goes along with that. Returns how many bytes were carried on
     * from (0: it was fetched whole).
     */
    private long download(String id, Task task, String url, File part, File about) throws Exception {
        long have = part.exists() ? part.length() : 0;
        JSONObject was = have > 0 ? read(about) : null;
        String resolved = was == null ? null : was.optString("url", null);
        HttpURLConnection connection = null;
        boolean resume = false;

        if (have > 0 && resolved != null) {
            // The rest of the same file, if it still is.
            String same = was.optString("etag", null);
            if (same == null) same = was.optString("modified", null);
            connection = open(task, resolved, have, same);
            int status = connection.getResponseCode();
            long total = was.optLong("total", -1);
            if (status == HttpURLConnection.HTTP_PARTIAL && startOf(connection) == have && (total < 0 || totalOf(connection) == total)) {
                resume = true;
            } else if (status == 416 && total == have) {
                // All of it was there already.
                connection.disconnect();
                return have;
            } else {
                connection.disconnect();
                connection = null;
            }
        }
        if (!resume) {
            have = 0;
            part.delete();
            about.delete();
            connection = open(task, url, 0, null);
            int status = connection.getResponseCode();
            if (status != HttpURLConnection.HTTP_OK) {
                connection.disconnect();
                throw new Exception("The host answered " + status);
            }
            long length = connection.getContentLengthLong();
            JSONObject now = new JSONObject();
            now.put("url", connection.getURL().toString());
            now.put("total", length);
            if (connection.getHeaderField("ETag") != null) now.put("etag", connection.getHeaderField("ETag"));
            if (connection.getHeaderField("Last-Modified") != null) now.put("modified", connection.getHeaderField("Last-Modified"));
            write(about, now);
            was = now;
        }

        long total = was.optLong("total", -1);
        long resumedFrom = have;
        long toldAt = 0;
        try (InputStream in = connection.getInputStream(); FileOutputStream out = new FileOutputStream(part, resume)) {
            byte[] buffer = new byte[64 * 1024];
            int n;
            while ((n = in.read(buffer)) != -1) {
                if (task.cancelled) throw new Cancelled();
                out.write(buffer, 0, n);
                have += n;
                long time = System.currentTimeMillis();
                if (time - toldAt >= PROGRESS_MS) {
                    toldAt = time;
                    tell(id, have, total);
                }
            }
        } finally {
            connection.disconnect();
        }
        if (task.cancelled) throw new Cancelled();
        if (total >= 0 && have != total) throw new Exception("The download stopped short: " + have + " of " + total + " bytes");
        tell(id, have, total);
        return resumedFrom;
    }

    /**
     * Asks for the file at {@code url}, from byte {@code from} on, going
     * where the hosts send it (they may change between http and https, which
     * isn't followed unasked). {@code same} is what the file must still
     * answer to (its ETag or date) for only the rest of it to be sent.
     */
    private HttpURLConnection open(Task task, String url, long from, String same) throws Exception {
        String at = url;
        for (int hop = 0; hop <= MAX_REDIRECTS; hop++) {
            if (task.cancelled) throw new Cancelled();
            HttpURLConnection connection = (HttpURLConnection) new URL(at).openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(CONNECT_TIMEOUT_MS);
            connection.setReadTimeout(READ_TIMEOUT_MS);
            // As it is: a file squeezed on the way would be of another length.
            connection.setRequestProperty("Accept-Encoding", "identity");
            if (from > 0) {
                connection.setRequestProperty("Range", "bytes=" + from + "-");
                if (same != null) connection.setRequestProperty("If-Range", same);
            }
            task.connection = connection;
            int status = connection.getResponseCode();
            if (status < 300 || status >= 400 || status == HttpURLConnection.HTTP_NOT_MODIFIED) return connection;
            String to = connection.getHeaderField("Location");
            connection.disconnect();
            if (to == null) throw new Exception("The host sent on to nowhere");
            at = new URL(new URL(at), to).toString();
        }
        throw new Exception("The host sent on too many times");
    }

    /** Where what's being sent starts, from "Content-Range: bytes 100-999/1000". -1 if it doesn't say. */
    private static long startOf(HttpURLConnection connection) {
        String range = connection.getHeaderField("Content-Range");
        if (range == null) return -1;
        try {
            return Long.parseLong(range.substring(range.indexOf(' ') + 1, range.indexOf('-')).trim());
        } catch (Exception e) {
            return -1;
        }
    }

    /** How long the whole file is, from the same. -1 if it doesn't say. */
    private static long totalOf(HttpURLConnection connection) {
        String range = connection.getHeaderField("Content-Range");
        if (range == null) return -1;
        try {
            return Long.parseLong(range.substring(range.indexOf('/') + 1).trim());
        } catch (Exception e) {
            return -1;
        }
    }

    private void tell(String id, long bytes, long total) {
        JSObject data = new JSObject();
        data.put("id", id);
        data.put("bytes", bytes);
        data.put("total", total);
        notifyListeners("progress", data);
    }

    private static JSONObject read(File file) {
        try (FileInputStream in = new FileInputStream(file)) {
            ByteArrayOutputStream text = new ByteArrayOutputStream();
            byte[] buffer = new byte[4096];
            int n;
            while ((n = in.read(buffer)) != -1) text.write(buffer, 0, n);
            return new JSONObject(new String(text.toByteArray(), StandardCharsets.UTF_8));
        } catch (Exception e) {
            return null;
        }
    }

    private static void write(File file, JSONObject data) throws Exception {
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(data.toString().getBytes(StandardCharsets.UTF_8));
        }
    }
}
