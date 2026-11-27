import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useArgs } from "storybook/preview-api";
import { fn } from "storybook/test";
import { ShowArt } from "./show_art.tsx";
import { SHOW } from "./stories_data.ts";
import { SubscribeButton } from "./subscribe_button.tsx";

type Props = Parameters<typeof SubscribeButton>[0];

const meta: Meta<typeof SubscribeButton> = {
  title: "Components/SubscribeButton",
  component: SubscribeButton,
  args: { name: SHOW.name, subscribed: false, class: "in-row", onToggle: fn() },
  argTypes: {
    class: { control: "inline-radio", options: ["in-row", "on-art"] },
  },
  // Clicking toggles the story's `subscribed`.
  render: (args) => {
    const [, update] = useArgs<Props>();
    return (
      <SubscribeButton
        {...args}
        onToggle={() => {
          args.onToggle();
          update({ subscribed: !args.subscribed });
        }}
      />
    );
  },
};
export default meta;

type Story = StoryObj<typeof SubscribeButton>;

/** At the end of a list row. */
export const Row: Story = {};

export const RowSubscribed: Story = { args: { subscribed: true } };

/** In the corner of an Explore card's artwork. */
export const OnArt: Story = {
  args: { class: "on-art" },
  decorators: [
    (Story) => (
      <ShowArt show={SHOW} class="explore">
        <Story />
      </ShowArt>
    ),
  ],
};
