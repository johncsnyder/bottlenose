import type { Meta, StoryObj } from "@storybook/preact-vite";
import { PlaceholderScreen } from "./placeholder_screen.tsx";
import { phone } from "./stories_frame.tsx";

const meta: Meta<typeof PlaceholderScreen> = {
  title: "Screens/Placeholder",
  component: PlaceholderScreen,
  args: { title: "Queue" },
  decorators: [phone],
};
export default meta;

export const Default: StoryObj<typeof PlaceholderScreen> = {};
