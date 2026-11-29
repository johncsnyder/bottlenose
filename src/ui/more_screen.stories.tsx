import type { Meta, StoryObj } from "@storybook/preact-vite";
import { MoreScreen } from "./more_screen.tsx";
import { phone } from "./stories_frame.tsx";

const meta: Meta<typeof MoreScreen> = {
  title: "Screens/More",
  component: MoreScreen,
  args: { version: "0.1.0", beta: true },
  decorators: [phone],
};
export default meta;

type Story = StoryObj<typeof MoreScreen>;

/** A beta version. */
export const Default: Story = {};

/** A full release: no beta label. */
export const Released: Story = { args: { version: "1.0.0", beta: false } };
