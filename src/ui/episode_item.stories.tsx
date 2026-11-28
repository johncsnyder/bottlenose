import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useArgs } from "storybook/preview-api";
import { fn } from "storybook/test";
import { EpisodeItem } from "./episode_item.tsx";
import { SHOW_EPISODES } from "./stories_data.ts";
import { phoneWidth } from "./stories_frame.tsx";

type Props = Parameters<typeof EpisodeItem>[0];
const [fresh, started, played] = SHOW_EPISODES;

const meta: Meta<typeof EpisodeItem> = {
  title: "Components/EpisodeItem",
  component: EpisodeItem,
  args: {
    episode: fresh,
    isNew: true,
    current: false,
    playing: false,
    saved: false,
    downloading: false,
    onOpen: fn(),
    onPlay: fn(),
    inInbox: false,
    onToggleDownload: fn(),
    onToggleInbox: fn(),
    queued: false,
    onToggleQueue: fn(),
    onMore: fn(),
  },
  // The play button makes the episode current and toggles `playing`; the
  // download button toggles `saved`.
  render: (args) => {
    const [, update] = useArgs<Props>();
    return (
      <EpisodeItem
        {...args}
        onPlay={() => {
          args.onPlay();
          update({ current: true, playing: !(args.current && args.playing) });
        }}
        onToggleDownload={() => {
          args.onToggleDownload();
          update({ saved: !args.saved, downloading: false });
        }}
      />
    );
  },
  decorators: [
    // The list a show's page puts its episodes in.
    (Story) => (
      <section class="sd-episodes">
        <ul>
          <Story />
        </ul>
      </section>
    ),
    phoneWidth,
  ],
};
export default meta;

type Story = StoryObj<typeof EpisodeItem>;

/** Unplayed and out this week: marked "New". */
export const New: Story = {};

export const InProgress: Story = { args: { episode: started } };

/** Played episodes are dimmed. */
export const Played: Story = { args: { episode: played } };

/** The episode in the player, playing. */
export const Playing: Story = {
  args: { episode: started, current: true, playing: true },
};

/** The episode in the player, paused. */
export const CurrentPaused: Story = {
  args: { episode: started, current: true },
};

export const Saved: Story = { args: { saved: true } };

export const Downloading: Story = { args: { downloading: true } };

export const NoSummary: Story = {
  args: { episode: { ...fresh, blurb: undefined } },
};
