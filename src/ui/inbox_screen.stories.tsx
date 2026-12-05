import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useArgs } from "storybook/preview-api";
import { fn } from "storybook/test";
import { groupByRecency, matchesFilter } from "../episodes.ts";
import { InboxScreen } from "./inbox_screen.tsx";
import { EPISODES, showOf } from "./stories_data.ts";
import { phone } from "./stories_frame.tsx";

type Props = Parameters<typeof InboxScreen>[0];

const meta: Meta<typeof InboxScreen> = {
  title: "Screens/Inbox",
  component: InboxScreen,
  args: {
    newCount: 3,
    refreshing: false,
    filter: "all",
    groups: [],
    hasOlder: false,
    showOf,
    newIds: new Set(["e1", "e2", "e4"]),
    savedIds: new Set(["e3", "e6"]),
    downloading: new Map(),
    pendingIds: new Set(),
    archivedIds: new Set(["e5"]),
    queuedIds: new Set(),
    favoriteIds: new Set(),
    onRefresh: fn(),
    onOpenSearch: fn(),
    onSearch: fn(),
    onCloseSearch: fn(),
    onFilter: fn(),
    onShowOlder: fn(),
    onOpenEpisode: fn(),
    onOpenMenu: fn(),
    onCloseMenu: fn(),
    onPlay: fn(),
    onToggleDownload: fn(),
    onShare: fn(),
    onRemoveFromInbox: fn(),
    onToggleQueue: fn(),
    onQueue: fn(),
    onOpenShow: fn(),
    onTogglePlayed: fn(),
    onToggleFavorite: fn(),
    onToggleArchive: fn(),
    onSelectStart: fn(),
    onToggleSelect: fn(),
    onClearSelection: fn(),
    onOpenSelectionMenu: fn(),
    downloadCount: 2,
    filterCount: 8,
    unplayedCount: 6,
    unarchivedCount: 8,
    onMarkAllPlayed: fn(),
    onArchiveAll: fn(),
    onOpenInboxMenu: fn(),
    onRemoveDownloads: fn(),
    onToggleDownloadSelected: fn(),
    onToggleArchiveSelected: fn(),
    onToggleQueueSelected: fn(),
    onTogglePlayedSelected: fn(),
    onRemoveSelectedFromInbox: fn(),
  },
  argTypes: {
    groups: { control: false },
    savedIds: { control: false },
    downloading: { control: false },
    pendingIds: { control: false },
    archivedIds: { control: false },
    menu: { control: false },
    selectedIds: { control: false },
  },
  // Stands in for the app: lists the sample episodes that match the story's
  // `filter`, which the chips change. A row's "more" button opens its menu,
  // whose actions change `savedIds` and `archivedIds`. Pressing and holding
  // a row starts a selection, which the header's menu acts on.
  render: (args) => {
    const [, update] = useArgs<Props>();
    const toggled = (ids: ReadonlySet<string>, id: string) => {
      const next = new Set(ids);
      if (!next.delete(id)) next.add(id);
      return next;
    };
    return (
      <InboxScreen
        {...args}
        groups={groupByRecency(
          EPISODES.filter((e) =>
            matchesFilter(e, args.filter, {
              downloaded: args.savedIds,
              archived: args.archivedIds,
              favorites: args.favoriteIds,
              fresh: args.newIds,
            })
          ),
        )}
        onOpenSearch={() => {
          args.onOpenSearch();
          update({ search: "" });
        }}
        onSearch={(search) => {
          args.onSearch(search);
          update({ search });
        }}
        onCloseSearch={() => {
          args.onCloseSearch();
          update({ search: undefined });
        }}
        onFilter={(filter) => {
          args.onFilter(filter);
          update({ filter });
        }}
        onOpenMenu={(e) => {
          args.onOpenMenu(e);
          update({ menu: e });
        }}
        onCloseMenu={() => {
          args.onCloseMenu();
          update({ menu: undefined, selectionMenu: false });
        }}
        onSelectStart={(e) => {
          args.onSelectStart(e);
          update({ selectedIds: new Set([e.id]) });
        }}
        onToggleSelect={(e) => {
          args.onToggleSelect(e);
          const next = toggled(args.selectedIds ?? new Set(), e.id);
          update({ selectedIds: next.size ? next : undefined });
        }}
        onClearSelection={() => {
          args.onClearSelection();
          update({ selectedIds: undefined });
        }}
        onOpenSelectionMenu={() => {
          args.onOpenSelectionMenu();
          update({ selectionMenu: true });
        }}
        onToggleDownloadSelected={() => {
          args.onToggleDownloadSelected();
          const ids = [...(args.selectedIds ?? [])];
          const savedIds = new Set(args.savedIds);
          if (ids.every((id) => savedIds.has(id))) {
            ids.forEach((id) => savedIds.delete(id));
          } else ids.forEach((id) => savedIds.add(id));
          update({ savedIds, selectedIds: undefined, selectionMenu: false });
        }}
        onToggleArchiveSelected={() => {
          args.onToggleArchiveSelected();
          const ids = [...(args.selectedIds ?? [])];
          const archivedIds = new Set(args.archivedIds);
          if (ids.every((id) => archivedIds.has(id))) {
            ids.forEach((id) => archivedIds.delete(id));
          } else ids.forEach((id) => archivedIds.add(id));
          update({
            archivedIds,
            selectedIds: undefined,
            selectionMenu: false,
          });
        }}
        onPlay={(e) => {
          args.onPlay(e);
          update({ menu: undefined });
        }}
        onToggleDownload={(e) => {
          args.onToggleDownload(e);
          update({
            menu: undefined,
            savedIds: toggled(args.savedIds, e.id),
          });
        }}
        onShare={(e) => {
          args.onShare(e);
          update({ menu: undefined });
        }}
        onRemoveFromInbox={(e) => {
          args.onRemoveFromInbox(e);
          update({ menu: undefined });
        }}
        onTogglePlayed={(e) => {
          args.onTogglePlayed(e);
          update({ menu: undefined });
        }}
        onToggleQueue={(e) => {
          args.onToggleQueue(e);
          update({ menu: undefined, queuedIds: toggled(args.queuedIds, e.id) });
        }}
        onToggleFavorite={(e) => {
          args.onToggleFavorite(e);
          update({
            menu: undefined,
            favoriteIds: toggled(args.favoriteIds, e.id),
          });
        }}
        onToggleArchive={(e) => {
          args.onToggleArchive(e);
          update({
            menu: undefined,
            archivedIds: toggled(args.archivedIds, e.id),
          });
        }}
      />
    );
  },
  decorators: [phone],
};
export default meta;

type Story = StoryObj<typeof InboxScreen>;

export const Default: Story = {};

/** The refresh button spins while feeds are checked. */
export const Refreshing: Story = { args: { refreshing: true } };

export const Downloading: Story = {
  args: { downloading: new Map([["e1", 0.4], ["e2", 0.92]]) },
};

/**
 * Several were saved at once: they download one at a time, and the ones
 * waiting show the indicator greyed out at 0%.
 */
export const DownloadsQueued: Story = {
  args: {
    downloading: new Map([["e1", 0.4]]),
    pendingIds: new Set(["e2", "e4"]),
  },
};

/** Older episodes exist: a button (and scrolling to the bottom) asks for them. */
export const HasOlder: Story = { args: { hasOlder: true } };

/** Nothing to list at all: no subscriptions, or none with episodes. */
export const NoEpisodes: Story = {
  args: { newCount: 0 },
  render: (args) => <InboxScreen {...args} groups={[]} />,
};

/** A filter that matches nothing. */
export const Empty: Story = {
  args: { filter: "downloaded", savedIds: new Set() },
};

/** Only the archived episodes; every other filter leaves them out. */
export const Archived: Story = { args: { filter: "archived" } };

export const NothingArchived: Story = {
  args: { filter: "archived", archivedIds: new Set() },
};

/** A row's "more" button opens that episode's menu over the screen. */
export const MenuOpen: Story = { args: { menu: EPISODES[0] } };

/**
 * Pressing and holding a row starts a selection: check marks appear down the
 * left, tapping a row selects or deselects it, and the header counts them.
 */
export const Selecting: Story = {
  args: { selectedIds: new Set(["e1", "e3"]) },
};

/** The Inbox's own menu, from the header's "more" button. */
export const InboxMenuOpen: Story = { args: { inboxMenu: true } };

/** The header's menu, with the actions that apply to several episodes. */
export const SelectionMenuOpen: Story = {
  args: { selectedIds: new Set(["e1", "e3"]), selectionMenu: true },
};

/** The search button swaps the header for a search box. */
export const Searching: Story = { args: { search: "" } };

/** A search that matches nothing. */
export const SearchNoMatches: Story = {
  args: { search: "zzz" },
  render: (args) => <InboxScreen {...args} groups={[]} />,
};
