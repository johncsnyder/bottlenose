import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useArgs } from "storybook/preview-api";
import { fn } from "storybook/test";
import { EpisodeScreen } from "./episode_screen.tsx";
import { SHOW, SHOW_EPISODES, SHOW_WITH_COVER } from "./stories_data.ts";
import { phone } from "./stories_frame.tsx";

type Props = Parameters<typeof EpisodeScreen>[0];
const [fresh, started, played] = SHOW_EPISODES;

const meta: Meta<typeof EpisodeScreen> = {
  title: "Screens/Episode",
  component: EpisodeScreen,
  args: {
    episode: fresh,
    show: SHOW,
    isNew: true,
    current: false,
    playing: false,
    saved: false,
    queued: false,
    favorite: false,
    onBack: fn(),
    onShare: fn(),
    onOpenShow: fn(),
    onPlay: fn(),
    onToggleDownload: fn(),
    onToggleQueue: fn(),
    onQueue: fn(),
    onToggleInbox: fn(),
    onOpenMenu: fn(),
    onCloseMenu: fn(),
    onTogglePlayed: fn(),
    onToggleFavorite: fn(),
  },
  argTypes: {
    show: { control: false },
    episode: { control: false },
    downloadProgress: {
      control: { type: "range", min: 0, max: 1, step: 0.01 },
    },
  },
  // Stands in for the app: the play button and the four actions update the
  // story's args.
  render: (args) => {
    const [, update] = useArgs<Props>();
    return (
      <EpisodeScreen
        {...args}
        onPlay={() => {
          args.onPlay();
          update({ current: true, playing: !(args.current && args.playing) });
        }}
        onToggleDownload={() => {
          args.onToggleDownload();
          update({ saved: !args.saved, downloadProgress: undefined });
        }}
        onToggleQueue={() => {
          args.onToggleQueue();
          update({ queued: !args.queued });
        }}
        onTogglePlayed={() => {
          args.onTogglePlayed();
          const done = args.episode.progress >= 1;
          update({
            playing: false,
            episode: { ...args.episode, progress: done ? 0 : 1 },
          });
        }}
        onToggleFavorite={() => {
          args.onToggleFavorite();
          update({ favorite: !args.favorite });
        }}
      />
    );
  },
  decorators: [phone],
};
export default meta;

type Story = StoryObj<typeof EpisodeScreen>;

/** A new, unplayed episode. */
export const Default: Story = {};

export const WithCover: Story = { args: { show: SHOW_WITH_COVER } };

/** Started earlier: the button offers to resume. */
export const InProgress: Story = { args: { episode: started } };

/** In the player, playing: the button pauses. */
export const Playing: Story = {
  args: { episode: started, current: true, playing: true },
};

/** Finished: marked played, and the button offers to play it again. */
export const Played: Story = { args: { episode: played } };

export const Downloaded: Story = { args: { saved: true } };

/** While downloading, the action shows how far along it is. */
export const Downloading: Story = { args: { downloadProgress: 0.4 } };

export const QueuedAndFavorite: Story = {
  args: { queued: true, favorite: true },
};

/** The header's "more" button opens the episode's menu over the page. */
export const MenuOpen: Story = { args: { menu: true, inInbox: true } };

/** A feed that gives no season or episode number, size or notes. */
export const Bare: Story = {
  args: {
    episode: {
      ...fresh,
      notes: undefined,
      blurb: undefined,
      season: undefined,
      number: undefined,
      sizeMB: 0,
    },
  },
};

export const LongTitle: Story = {
  args: {
    episode: {
      ...fresh,
      title:
        "Everything you wanted to know about orchards, onions and ocean tides but were afraid to ask a scientist",
    },
  },
};
