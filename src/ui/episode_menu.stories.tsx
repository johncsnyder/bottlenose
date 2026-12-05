import type { Meta, StoryObj } from "@storybook/preact-vite";
import { fn } from "storybook/test";
import { EpisodeMenu } from "./episode_menu.tsx";
import { EPISODE, showOf, UNPLAYED } from "./stories_data.ts";
import { phone } from "./stories_frame.tsx";

const meta: Meta<typeof EpisodeMenu> = {
  title: "Components/EpisodeMenu",
  component: EpisodeMenu,
  args: {
    episode: UNPLAYED,
    show: showOf(UNPLAYED),
    saved: false,
    archived: false,
    onClose: fn(),
    onPlay: fn(),
    onToggleDownload: fn(),
    onShare: fn(),
    onQueueNext: fn(),
    onQueueLast: fn(),
    onRemoveFromQueue: fn(),
    onTogglePlayed: fn(),
    onToggleFavorite: fn(),
    onToggleArchive: fn(),
    onToggleInbox: fn(),
    onOpenShow: fn(),
  },
  argTypes: {
    show: { control: false },
    episode: { control: false },
    downloadProgress: {
      control: { type: "range", min: 0, max: 1, step: 0.01 },
    },
  },
  // The sheet covers the app, so it's shown in an (empty) phone-sized one.
  parameters: { phoneHeight: "720px" },
  decorators: [phone],
};
export default meta;

type Story = StoryObj<typeof EpisodeMenu>;

export const Default: Story = {};

/** The audio is on the device: the second action removes it. */
export const Saved: Story = {
  args: { episode: EPISODE, show: showOf(EPISODE), saved: true },
};

/** While it downloads, the action shows progress and can't be pressed. */
export const Downloading: Story = { args: { downloadProgress: 0.4 } };

/** Queued behind other downloads: the action waits, and can't be pressed. */
export const DownloadPending: Story = { args: { downloadPending: true } };

/** An archived episode: its action brings it back. */
export const Archived: Story = { args: { archived: true } };

/** In the queue: one action takes it out, in place of the two to add it. */
export const Queued: Story = { args: { queued: true } };

/**
 * As Now Playing has it: only what the player's own buttons don't do, with
 * the way to the episode's page and its show's.
 */
export const FromThePlayer: Story = {
  args: {
    onPlay: undefined,
    onShare: undefined,
    onQueueNext: undefined,
    onQueueLast: undefined,
    onRemoveFromQueue: undefined,
    onToggleFavorite: undefined,
    onToggleArchive: undefined,
    onToggleInbox: undefined,
    onOpenEpisode: fn(),
  },
};
