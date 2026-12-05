import type { Meta, StoryObj } from "@storybook/preact-vite";
import { Toast } from "./toast.tsx";
import { phoneWidth } from "./stories_frame.tsx";

const meta: Meta<typeof Toast> = {
  title: "Components/Toast",
  component: Toast,
  // The toast floats above where it's placed: leave it room.
  decorators: [
    (Story) => (
      <div style={{ paddingTop: "6rem" }}>
        <Story />
      </div>
    ),
    phoneWidth,
  ],
};
export default meta;

export const DownloadNotSupported: StoryObj<typeof Toast> = {
  args: {
    message: "Downloads not supported for this podcast.",
  },
};

export const Short: StoryObj<typeof Toast> = {
  args: { message: "Couldn’t download. Check your connection." },
};

/** With something to do about it: the button beside the message. */
export const WithUndo: StoryObj<typeof Toast> = {
  args: { message: "Episode archived", action: "Undo" },
};
