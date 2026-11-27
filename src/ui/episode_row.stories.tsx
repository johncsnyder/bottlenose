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
    saved: false,
    onOpen: fn(),
    onMore: fn(),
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

export const Played: Story = {
  args: { episode: { ...UNPLAYED, progress: 1 } },
};

/** Feeds that give no file size leave it out. */
export const NoSize: Story = { args: { episode: { ...UNPLAYED, sizeMB: 0 } } };
