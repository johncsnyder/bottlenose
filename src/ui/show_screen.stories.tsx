import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useArgs } from "storybook/preview-api";
import { fn } from "storybook/test";
import { ShowScreen } from "./show_screen.tsx";
import { SHOW, SHOW_EPISODES, SHOW_WITH_COVER } from "./stories_data.ts";
import { phone } from "./stories_frame.tsx";
import { notesFromText } from "../episodes.ts";

type Props = Parameters<typeof ShowScreen>[0];

const meta: Meta<typeof ShowScreen> = {
  title: "Screens/Show",
  component: ShowScreen,
  args: {
    show: SHOW,
    author: "Tidepool Audio",
    description: notesFromText(SHOW.description ?? ""),
    descriptionOpen: false,
    subscribed: true,
    notifying: false,
    episodes: SHOW_EPISODES,
    total: SHOW_EPISODES.length,
    newestFirst: true,
    feed: "none",
    playing: false,
    newIds: new Set([SHOW_EPISODES[0].id]),
    savedIds: new Set([SHOW_EPISODES[1].id]),
    inboxIds: new Set([SHOW_EPISODES[0].id, SHOW_EPISODES[1].id]),
    downloadingIds: new Set<string>(),
    onBack: fn(),
    onToggleSubscribe: fn(),
    onToggleNotify: fn(),
    onToggleDescription: fn(),
    onToggleSort: fn(),
    onShowMore: fn(),
    onRetry: fn(),
    onOpenEpisode: fn(),
    onPlay: fn(),
    onToggleDownload: fn(),
    onToggleInbox: fn(),
    queuedIds: new Set(),
    favoriteIds: new Set(),
    downloading: new Map(),
    onOpenMenu: fn(),
    onShareShow: fn(),
    unplayedCount: 3,
    onMarkAllPlayed: fn(),
    onOpenShowMenu: fn(),
    onCloseShowMenu: fn(),
    onCloseMenu: fn(),
    onShare: fn(),
    onToggleQueue: fn(),
    onQueue: fn(),
    onTogglePlayed: fn(),
    onToggleFavorite: fn(),
  },
  argTypes: {
    show: { control: false },
    episodes: { control: false },
    savedIds: { control: false },
    downloadingIds: { control: false },
    feed: {
      control: "inline-radio",
      options: ["none", "loading", "error", "unsupported", "done"],
    },
  },
  // Stands in for the app: the buttons update the story's args (subscribe,
  // bell, description, sort order, the episode playing, downloads, Inbox,
  // and an episode's menu with its queue and favorite actions).
  render: (args) => {
    const [, update] = useArgs<Props>();
    return (
      <ShowScreen
        {...args}
        onToggleSubscribe={() => {
          args.onToggleSubscribe();
          update({ subscribed: !args.subscribed });
        }}
        onToggleNotify={() => {
          args.onToggleNotify();
          update({ notifying: !args.notifying });
        }}
        onToggleDescription={() => {
          args.onToggleDescription();
          update({ descriptionOpen: !args.descriptionOpen });
        }}
        onToggleSort={() => {
          args.onToggleSort();
          update({
            newestFirst: !args.newestFirst,
            episodes: [...args.episodes].reverse(),
          });
        }}
        onPlay={(e) => {
          args.onPlay(e);
          update({
            currentId: e.id,
            playing: !(args.currentId === e.id && args.playing),
          });
        }}
        onToggleDownload={(e) => {
          args.onToggleDownload(e);
          const savedIds = new Set(args.savedIds);
          if (!savedIds.delete(e.id)) savedIds.add(e.id);
          update({ savedIds });
        }}
        onOpenShowMenu={() => {
          args.onOpenShowMenu();
          update({ showMenu: true });
        }}
        onCloseShowMenu={() => {
          args.onCloseShowMenu();
          update({ showMenu: false });
        }}
        onOpenMenu={(e) => {
          args.onOpenMenu(e);
          update({ menu: e });
        }}
        onCloseMenu={() => {
          args.onCloseMenu();
          update({ menu: undefined });
        }}
        onToggleQueue={(e) => {
          args.onToggleQueue(e);
          const queuedIds = new Set(args.queuedIds);
          if (!queuedIds.delete(e.id)) queuedIds.add(e.id);
          update({ queuedIds });
        }}
        onToggleFavorite={(e) => {
          args.onToggleFavorite(e);
          const favoriteIds = new Set(args.favoriteIds);
          if (!favoriteIds.delete(e.id)) favoriteIds.add(e.id);
          update({ favoriteIds });
        }}
        onToggleInbox={(e) => {
          args.onToggleInbox(e);
          const inboxIds = new Set(args.inboxIds);
          if (!inboxIds.delete(e.id)) inboxIds.add(e.id);
          update({ inboxIds });
        }}
      />
    );
  },
  decorators: [phone],
};
export default meta;

type Story = StoryObj<typeof ShowScreen>;

/** A subscribed show with a mix of new, started and played episodes. */
export const Default: Story = {};

export const WithCover: Story = { args: { show: SHOW_WITH_COVER } };

/** Not subscribed, as when opened from Explore or search. */
export const NotSubscribed: Story = {
  args: { subscribed: false, inboxIds: undefined },
};

export const Notifying: Story = { args: { notifying: true } };

/** One of its episodes is in the player, playing. */
export const Playing: Story = {
  args: { currentId: SHOW_EPISODES[1].id, playing: true },
};

export const DescriptionOpen: Story = { args: { descriptionOpen: true } };

/** More episodes than are listed: "Show more" at the end. */
export const MoreEpisodes: Story = {
  args: { episodes: SHOW_EPISODES.slice(0, 2), total: 120 },
};

/** A directory show whose feed is still loading. */
export const Loading: Story = {
  args: {
    subscribed: false,
    author: undefined,
    description: undefined,
    episodes: [],
    total: 0,
    feed: "loading",
  },
};

/** The feed failed and nothing is saved from before. */
export const LoadError: Story = {
  args: { subscribed: false, episodes: [], total: 0, feed: "error" },
};

/** The show's host can't be read from in a browser. */
export const Unsupported: Story = {
  args: { subscribed: false, episodes: [], total: 0, feed: "unsupported" },
};

/** The feed failed, but episodes saved earlier are still listed. */
export const RefreshError: Story = { args: { feed: "error" } };

export const NoEpisodes: Story = {
  args: { episodes: [], total: 0, feed: "done" },
};

/** An episode's "more" button opens its menu of actions over the screen. */
export const MenuOpen: Story = { args: { menu: SHOW_EPISODES[0] } };

/** The header's "more" button opens the show's own menu. */
export const ShowMenuOpen: Story = { args: { showMenu: true } };
