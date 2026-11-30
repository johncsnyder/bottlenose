import type { Meta, StoryObj } from "@storybook/preact-vite";
import { fn } from "storybook/test";
import { EpisodeRow } from "./episode_row.tsx";
import { EPISODE, showOf, UNPLAYED } from "./stories_data.ts";
import { phoneWidth } from "./stories_frame.tsx";

const meta: Meta<typeof EpisodeRow> = {
  title: "Components/EpisodeRow",
  component: EpisodeRow,
  args: {
    episode: UNPLAYED,
    show: showOf(UNPLAYED),
    isNew: false,
    saved: false,
    onOpen: fn(),
    onPlay: fn(),
    onToggleDownload: fn(),
    onToggleQueue: fn(),
    onToggleArchive: fn(),
    onMore: fn(),
    onLongPress: fn(),
    onToggleSelect: fn(),
  },
  argTypes: {
    show: { control: false },
    downloadProgress: {
      control: { type: "range", min: 0, max: 1, step: 0.01 },
    },
  },
  decorators: [phoneWidth],
};
export default meta;

type Story = StoryObj<typeof EpisodeRow>;

export const Unplayed: Story = {};

/** Started: a progress bar and the time left. */
export const InProgress: Story = {
  args: { episode: EPISODE, show: showOf(EPISODE) },
};

/** The audio is on the device. */
export const Saved: Story = {
  args: { episode: EPISODE, show: showOf(EPISODE), saved: true },
};

export const Downloading: Story = { args: { downloadProgress: 0.4 } };

/** Queued behind other downloads: the indicator greyed out at 0%. */
export const DownloadPending: Story = { args: { downloadPending: true } };

export const Played: Story = {
  args: { episode: { ...UNPLAYED, progress: 1 } },
};

/** Feeds that give no file size leave it out. */
export const NoSize: Story = { args: { episode: { ...UNPLAYED, sizeMB: 0 } } };

/** The episode in the player, playing: its play button is a pause button. */
export const Playing: Story = { args: { current: true, playing: true } };

/** In the queue: the queue button takes the accent colour. */
export const Queued: Story = { args: { queued: true } };

/** In the archive: the archive button takes it back out. */
export const Archived: Story = { args: { archived: true } };

/**
 * While rows are being selected: the actions are greyed out. This row isn't
 * selected.
 */
export const Selecting: Story = { args: { selected: false } };

/** Selected: the row is tinted. */
export const Selected: Story = { args: { selected: true } };

/** Came into the Inbox and hasn't been played or archived since. */
export const New: Story = { args: { isNew: true } };
