import type { Meta, StoryObj } from "@storybook/preact-vite";
import { fn } from "storybook/test";
import { QueueMenu } from "./queue_menu.tsx";
import { phone } from "./stories_frame.tsx";

const meta: Meta<typeof QueueMenu> = {
  title: "Components/QueueMenu",
  component: QueueMenu,
  args: {
    count: 5,
    toDownload: 3,
    onClose: fn(),
    onDownloadAll: fn(),
    onClear: fn(),
  },
  // The sheet covers the app, so it's shown in an (empty) phone-sized one.
  parameters: { phoneHeight: "360px" },
  decorators: [phone],
};
export default meta;

type Story = StoryObj<typeof QueueMenu>;

export const Default: Story = {};

/** Every episode up next is on the device: nothing to download. */
export const AllDownloaded: Story = { args: { toDownload: 0 } };
