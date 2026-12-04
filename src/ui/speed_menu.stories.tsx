import type { Meta, StoryObj } from "@storybook/preact-vite";
import { fn } from "storybook/test";
import { SpeedMenu } from "./speed_menu.tsx";
import { phone } from "./stories_frame.tsx";

const meta: Meta<typeof SpeedMenu> = {
  title: "Components/SpeedMenu",
  component: SpeedMenu,
  args: {
    speeds: [0.8, 1, 1.25, 1.5, 1.75, 2],
    value: 1,
    onChoose: fn(),
    onClose: fn(),
  },
  // The sheet covers the app, so it's shown in an (empty) phone-sized one.
  parameters: { phoneHeight: "640px" },
  decorators: [phone],
};
export default meta;

type Story = StoryObj<typeof SpeedMenu>;

/** The speed in use is ticked. */
export const Normal: Story = {};

export const Faster: Story = { args: { value: 1.5 } };
