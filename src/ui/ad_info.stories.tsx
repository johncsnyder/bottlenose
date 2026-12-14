import type { Meta, StoryObj } from "@storybook/preact-vite";
import { fn } from "storybook/test";
import { AdInfo } from "./ad_info.tsx";
import { phone } from "./stories_frame.tsx";

const meta: Meta<typeof AdInfo> = {
  title: "Components/AdInfo",
  component: AdInfo,
  args: {
    summary: "5 ads · 4:07 in all · 2 by fingerprint",
    breaks: [
      [{ when: "0:00 – 0:30", length: "30 s", how: "joins" }],
      // Three back to back: one break.
      [
        { when: "23:26 – 23:44", length: "17 s", how: "joins" },
        { when: "23:44 – 24:36", length: "53 s", how: "joins" },
        { when: "24:36 – 25:20", length: "44 s", how: "known-start" },
      ],
      [{ when: "40:23 – 40:49", length: "26 s", how: "known-inside" }],
    ],
    known: 15,
    onClose: fn(),
  },
  // The sheet covers the app, so it's shown in an (empty) phone-sized one.
  parameters: { phoneHeight: "640px" },
  decorators: [phone],
};
export default meta;

type Story = StoryObj<typeof AdInfo>;

export const Default: Story = {};

/** Looked through, and nothing found. */
export const None: Story = {
  args: { summary: "No ads found", breaks: [], note: "No ads were found." },
};

/** Not on the device: there is nothing to look through. */
export const NotDownloaded: Story = {
  args: {
    summary: "Not downloaded",
    breaks: [],
    known: undefined,
    note: "Ads are only looked for in downloaded episodes.",
  },
};
