import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useArgs } from "storybook/preview-api";
import { fn } from "storybook/test";
import { QueueScreen } from "./queue_screen.tsx";
import { EPISODES, showOf } from "./stories_data.ts";
import { phone } from "./stories_frame.tsx";

type Props = Parameters<typeof QueueScreen>[0];

const meta: Meta<typeof QueueScreen> = {
  title: "Screens/Queue",
  component: QueueScreen,
  args: {
    current: EPISODES[2],
    playing: false,
    buffering: false,
    items: EPISODES.filter((_, i) => i !== 2).slice(0, 5),
    // Downloaded: the one in the player, and two of those up next (one of
    // them started).
    savedIds: new Set([
      EPISODES[2].id,
      ...EPISODES.filter((_, i) => i !== 2).slice(0, 5)
        .filter((e, i) => i === 1 || e.progress > 0).map((e) => e.id),
    ]),
    downloading: new Map(),
    pendingIds: new Set(),
    showOf,
    onOpenPlayer: fn(),
    onTogglePlay: fn(),
    onEject: fn(),
    onPlay: fn(),
    onRemove: fn(),
    onMove: fn(),
    onClear: fn(),
    onOpenMenu: fn(),
    onCloseMenu: fn(),
    onDownloadAll: fn(),
  },
  argTypes: { current: { control: false }, items: { control: false } },
  // Stands in for the app: playing, removing, reordering and clearing
  // change the story's `current` and `items`.
  render: (args) => {
    const [, update] = useArgs<Props>();
    return (
      <QueueScreen
        {...args}
        onTogglePlay={() => {
          args.onTogglePlay();
          update({ playing: !args.playing });
        }}
        onEject={() => {
          args.onEject();
          update({ current: undefined, playing: false });
        }}
        onPlay={(e) => {
          args.onPlay(e);
          update({
            current: e,
            playing: true,
            items: args.items.filter((q) => q.id !== e.id),
          });
        }}
        onRemove={(e) => {
          args.onRemove(e);
          update({ items: args.items.filter((q) => q.id !== e.id) });
        }}
        onMove={(e, to) => {
          args.onMove(e, to);
          const items = args.items.filter((q) => q.id !== e.id);
          items.splice(to, 0, e);
          update({ items });
        }}
        onOpenMenu={() => {
          args.onOpenMenu();
          update({ menu: true });
        }}
        onCloseMenu={() => {
          args.onCloseMenu();
          update({ menu: false });
        }}
        onDownloadAll={() => {
          args.onDownloadAll();
          update({
            menu: false,
            savedIds: new Set([
              ...args.savedIds,
              ...args.items.map((e) => e.id),
            ]),
          });
        }}
        onClear={() => {
          args.onClear();
          update({ items: [], menu: false });
        }}
      />
    );
  },
  decorators: [phone],
};
export default meta;

type Story = StoryObj<typeof QueueScreen>;

export const Default: Story = {};

export const Playing: Story = { args: { playing: true } };

/** The episode in the player and one up next downloading, another waiting. */
export const Downloading: Story = {
  args: {
    savedIds: new Set(),
    downloading: new Map([[EPISODES[2].id, 0.35], [EPISODES[0].id, 0.62]]),
    pendingIds: new Set([EPISODES[1].id]),
  },
};

/** The header's "more" button opens the queue's own menu. */
export const MenuOpen: Story = { args: { menu: true } };

/** Nothing queued: the peaceful dolphin, and where episodes come from. */
export const Empty: Story = { args: { items: [] } };

/** Nothing queued and nothing in the player. */
export const EmptyAndIdle: Story = { args: { items: [], current: undefined } };
