import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useArgs } from "storybook/preview-api";
import { fn } from "storybook/test";
import { BottomNav } from "./bottom_nav.tsx";
import { TABS } from "./stories_data.ts";
import { phoneWidth } from "./stories_frame.tsx";

type Props = Parameters<typeof BottomNav<string>>[0];

const meta: Meta<Props> = {
  title: "Components/BottomNav",
  component: BottomNav,
  args: { tabs: TABS, active: "inbox", onSelect: fn() },
  // Clicking a tab makes it the story's `active` one.
  render: (args) => {
    const [, update] = useArgs<Props>();
    return (
      <BottomNav
        {...args}
        onSelect={(active) => {
          args.onSelect(active);
          update({ active });
        }}
      />
    );
  },
  decorators: [phoneWidth],
};
export default meta;

type Story = StoryObj<Props>;

/** Inbox selected, with its count of new episodes. */
export const Default: Story = {};

export const OtherTab: Story = { args: { active: "shows" } };

export const NoBadge: Story = {
  args: { tabs: TABS.map((t) => ({ ...t, badge: 0 })) },
};
