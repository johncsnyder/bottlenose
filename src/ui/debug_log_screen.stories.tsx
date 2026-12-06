import type { Meta, StoryObj } from "@storybook/preact-vite";
import { fn } from "storybook/test";
import { DebugLogScreen } from "./debug_log_screen.tsx";
import { phone } from "./stories_frame.tsx";

const meta: Meta<typeof DebugLogScreen> = {
  title: "Screens/DebugLog",
  component: DebugLogScreen,
  args: {
    lines: [
      {
        time: "14:05:09.120",
        level: "warn",
        text:
          "Download failed https://example.com/audio/episode.mp3 TypeError: Failed to fetch\n  at fetchRange (main.js:1200:15)\n  at ChunkStream.begin (main.js:1422:27)",
      },
      {
        time: "14:04:58.003",
        level: "error",
        text:
          "Unhandled rejection: QuotaExceededError: The quota has been exceeded.",
      },
      {
        time: "14:04:51.770",
        level: "info",
        text:
          "Streaming instead of playing the download: Error: Not downloaded",
      },
    ],
    onBack: fn(),
    onCopy: fn(),
    onClear: fn(),
  },
  decorators: [phone],
};
export default meta;

type Story = StoryObj<typeof DebugLogScreen>;

export const Default: Story = {};

/** Nothing has gone wrong: the buttons are out of use. */
export const Empty: Story = { args: { lines: [] } };
