import type { Meta, StoryObj } from "@storybook/preact-vite";
import { fn } from "storybook/test";
import { HomeScreen } from "./home_screen.tsx";
import { EPISODES, showOf, SUBSCRIBED } from "./stories_data.ts";
import { phone } from "./stories_frame.tsx";

const meta: Meta<typeof HomeScreen> = {
  title: "Screens/Home",
  component: HomeScreen,
  args: {
    queue: [EPISODES[2], EPISODES[5]],
    queueCount: 6,
    queueMinutes: 215,
    inbox: EPISODES.slice(0, 3),
    inboxCount: 7,
    newCount: 3,
    newIds: new Set(["e1", "e2", "e4"]),
    shows: SUBSCRIBED,
    newByShow: new Map(SUBSCRIBED.slice(0, 2).map((s) => [s.id, 1])),
    showOf,
    playing: false,
    onOpenEpisode: fn(),
    onPlay: fn(),
    onOpenShow: fn(),
    onSeeAll: fn(),
  },
  argTypes: {
    queue: { control: false },
    inbox: { control: false },
    shows: { control: false },
  },
  decorators: [phone],
};
export default meta;

type Story = StoryObj<typeof HomeScreen>;

export const Default: Story = {};

/** An episode on the screen is the one playing: its button pauses it. */
export const Playing: Story = {
  args: { currentId: EPISODES[2].id, playing: true },
};

/** Nothing anywhere: each section stays, and says so. */
export const Empty: Story = {
  args: {
    queue: [],
    queueCount: 0,
    queueMinutes: 0,
    inbox: [],
    inboxCount: 0,
    newCount: 0,
    shows: [],
  },
};

/** Subscribed, with nothing queued. */
export const NothingQueued: Story = {
  args: { queue: [], queueCount: 0, queueMinutes: 0 },
};

/** Neither list has more than Home shows: nothing under their episodes. */
export const NothingMore: Story = { args: { queueCount: 2, inboxCount: 3 } };
