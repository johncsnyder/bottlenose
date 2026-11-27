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
    newCount: 5,
    refreshing: false,
    filter: "all",
    groups: [],
    hasOlder: false,
    showOf,
    savedIds: new Set(["e3", "e6"]),
    downloading: new Map(),
    onRefresh: fn(),
    onFilter: fn(),
    onShowOlder: fn(),
    onOpenEpisode: fn(),
    onToggleDownload: fn(),
  },
  argTypes: {
    groups: { control: false },
    savedIds: { control: false },
    downloading: { control: false },
  },
  // Stands in for the app: lists the sample episodes that match the story's
  // `filter`, which the chips change; download buttons change `savedIds`.
  render: (args) => {
    const [, update] = useArgs<Props>();
    return (
      <InboxScreen
        {...args}
        groups={groupByRecency(
          EPISODES.filter((e) => matchesFilter(e, args.filter, args.savedIds)),
        )}
        onFilter={(filter) => {
          args.onFilter(filter);
          update({ filter });
        }}
        onToggleDownload={(e) => {
          args.onToggleDownload(e);
          const savedIds = new Set(args.savedIds);
          if (!savedIds.delete(e.id)) savedIds.add(e.id);
          update({ savedIds });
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

/** A message about the last refresh sits above the list. */
export const WithNote: Story = {
  args: { note: "Couldn’t refresh 2 of 6 shows. Check your connection." },
};

export const Downloading: Story = {
  args: { downloading: new Map([["e1", 0.4], ["e2", 0.92]]) },
};

/** Older episodes exist: a button (and scrolling to the bottom) asks for them. */
export const HasOlder: Story = { args: { hasOlder: true } };

/** A filter that matches nothing. */
export const Empty: Story = {
  args: { filter: "downloaded", savedIds: new Set() },
};
