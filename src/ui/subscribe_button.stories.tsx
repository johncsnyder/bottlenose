import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useState } from "preact/hooks";
import { ShowArt } from "./show_art.tsx";
import { SHOW } from "./stories_data.ts";
import { SubscribeButton } from "./subscribe_button.tsx";

const meta: Meta<typeof SubscribeButton> = {
  title: "SubscribeButton",
  component: SubscribeButton,
  args: { name: SHOW.name, subscribed: false, class: "row" },
  argTypes: {
    class: { control: "inline-radio", options: ["row", "on-art"] },
    onToggle: { action: "toggle" },
  },
};
export default meta;

type Story = StoryObj<typeof SubscribeButton>;

/** At the end of a list row. */
export const Row: Story = {};

export const RowSubscribed: Story = { args: { subscribed: true } };

/** In the corner of an Explore card's artwork. Click to toggle. */
export const OnArt: Story = {
  render: ({ name }) => {
    const [subscribed, setSubscribed] = useState(false);
    return (
      <ShowArt show={SHOW} class="explore">
        <SubscribeButton
          name={name}
          subscribed={subscribed}
          class="on-art"
          onToggle={() => setSubscribed(!subscribed)}
        />
      </ShowArt>
    );
  },
};
