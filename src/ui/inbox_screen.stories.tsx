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
    archivedIds: new Set(["e5"]),
    onRefresh: fn(),
    onFilter: fn(),
    onShowOlder: fn(),
    onOpenEpisode: fn(),
    onOpenMenu: fn(),
    onCloseMenu: fn(),
    onPlay: fn(),
    onToggleDownload: fn(),
    onShare: fn(),
    onToggleArchive: fn(),
  },
  argTypes: {
    groups: { control: false },
    savedIds: { control: false },
    downloading: { control: false },
    archivedIds: { control: false },
    menu: { control: false },
  },
  // Stands in for the app: lists the sample episodes that match the story's
  // `filter`, which the chips change. A row's "more" button opens its menu,
  // whose actions change `savedIds` and `archivedIds`.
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
            matchesFilter(e, args.filter, args.savedIds, args.archivedIds)
          ),
        )}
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
          update({ menu: undefined });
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

/** Only the archived episodes; every other filter leaves them out. */
export const Archived: Story = { args: { filter: "archived" } };

export const NothingArchived: Story = {
  args: { filter: "archived", archivedIds: new Set() },
};

/** A row's "more" button opens that episode's menu over the screen. */
export const MenuOpen: Story = { args: { menu: EPISODES[0] } };
