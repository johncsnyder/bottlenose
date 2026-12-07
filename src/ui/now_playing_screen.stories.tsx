import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useArgs } from "storybook/preview-api";
import { fn } from "storybook/test";
import { NowPlayingScreen } from "./now_playing_screen.tsx";
import { EPISODE, showOf } from "./stories_data.ts";
import { phone } from "./stories_frame.tsx";
import { LINES } from "./transcript_view.stories.tsx";

type Props = Parameters<typeof NowPlayingScreen>[0];
const SPEEDS = [0.8, 1, 1.25, 1.5, 1.75, 2];

const meta: Meta<typeof NowPlayingScreen> = {
  title: "Screens/NowPlaying",
  component: NowPlayingScreen,
  args: {
    episode: EPISODE,
    show: showOf(EPISODE),
    favorite: false,
    playing: false,
    buffering: false,
    speed: 1,
    position: 432,
    duration: 960,
    hasNext: true,
    onClose: fn(),
    onToggleFavorite: fn(),
    onOpenSleep: fn(),
    onShare: fn(),
    onOpenMenu: fn(),
    onOpenShow: fn(),
    onOpenEpisode: fn(),
    onScrub: fn(),
    onScrubEnd: fn(),
    onSkip: fn(),
    onOpenSpeed: fn(),
    onTogglePlay: fn(),
    onNext: fn(),
  },
  argTypes: {
    show: { control: false },
    downloaded: { control: { type: "range", min: 0, max: 1, step: 0.01 } },
  },
  // Stands in for the player: the controls update the story's args (play,
  // favorite, speed, and the position when scrubbing or skipping).
  render: (args) => {
    const [, update] = useArgs<Props>();
    const seek = (s: number) =>
      update({ position: Math.min(Math.max(s, 0), args.duration) });
    return (
      <NowPlayingScreen
        {...args}
        onToggleFavorite={() => {
          args.onToggleFavorite();
          update({ favorite: !args.favorite });
        }}
        onTogglePlay={() => {
          args.onTogglePlay();
          update({ playing: !args.playing });
        }}
        onOpenSpeed={() => {
          args.onOpenSpeed();
          // Stands in for the menu: goes on to the next speed.
          const next = (SPEEDS.indexOf(args.speed) + 1) % SPEEDS.length;
          update({ speed: SPEEDS[next] });
        }}
        onScrub={(s) => {
          args.onScrub(s);
          seek(s);
        }}
        onSkip={(s) => {
          args.onSkip(s);
          seek(args.position + s);
        }}
      />
    );
  },
  decorators: [phone],
};
export default meta;

type Story = StoryObj<typeof NowPlayingScreen>;

export const Paused: Story = {};

export const Playing: Story = { args: { playing: true } };

/** The episode's audio is on the device: a tick after the show and date. */
export const Downloaded: Story = { args: { saved: true, downloaded: 1 } };

/** The play button pulses while audio loads. */
export const Buffering: Story = { args: { playing: true, buffering: true } };

export const Favorite: Story = { args: { favorite: true } };

/** While the audio downloads, a faint fill on the scrubber shows how much is in. */
export const Downloading: Story = {
  args: { downloaded: 0.6, downloadProgress: 0.6 },
};

/** Downloaded, with the ads found in the file marked in red. */
export const WithAds: Story = {
  args: {
    downloaded: 1,
    ads: [
      { start: 0, end: 0.03 },
      { start: 0.42, end: 0.47 },
      { start: 0.81, end: 0.83 },
    ],
  },
};

/** The episode has a transcript: a button in the header shows it. */
export const HasTranscript: Story = {
  args: {
    transcript: {
      open: false,
      onToggle: fn(),
      state: "ready",
      lines: LINES,
      current: 62,
      onSeek: fn(),
    },
  },
};

/** The transcript, in the artwork's place, with the episode named small. */
export const TranscriptOpen: Story = {
  args: {
    saved: true,
    downloaded: 1,
    ads: [{ start: 0.42, end: 0.47 }],
    transcript: {
      open: true,
      onToggle: fn(),
      state: "ready",
      lines: LINES,
      current: 62,
      onSeek: fn(),
    },
  },
};

/** The sleep timer is set: the time left shows beside its icon. */
export const SleepTimer: Story = { args: { sleep: "14:32" } };

/** Set to stop at the end of the episode. */
export const SleepAtEpisodeEnd: Story = { args: { sleep: "End" } };

export const FasterSpeed: Story = { args: { speed: 1.5 } };

/** Nothing queued after this episode: "Next" is disabled. */
export const NoNext: Story = { args: { hasNext: false } };

export const LongEpisode: Story = {
  args: {
    episode: {
      ...EPISODE,
      title:
        "Market meltdowns, revisited: five crashes and what they taught us",
    },
    position: 3725,
    duration: 7260,
  },
};

/** On a short screen the artwork shrinks to leave room for the controls. */
export const ShortScreen: Story = { parameters: { phoneHeight: "560px" } };
