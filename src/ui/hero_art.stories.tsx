import type { Decorator, Meta, StoryObj } from "@storybook/preact-vite";
import { HeroArt } from "./hero_art.tsx";
import {
  LONG_NAME_SHOW,
  SHOW,
  SHOW_WITH_BROKEN_COVER,
  SHOW_WITH_COVER,
} from "./stories_data.ts";

/** Stands in for Now Playing's `.np-art-slot`, which sizes the art. */
const slot = (width: string, height: string): Decorator => (Story) => (
  <div class="np-art-slot" style={{ width, height, paddingTop: 0 }}>
    <Story />
  </div>
);

const meta: Meta<typeof HeroArt> = {
  title: "Components/HeroArt",
  component: HeroArt,
  args: { show: SHOW },
  argTypes: { show: { control: false } },
  decorators: [slot("24rem", "20rem")],
};
export default meta;

type Story = StoryObj<typeof HeroArt>;

/** Full size (300px) when there's room. */
export const Default: Story = {};

/** A show with a cover image: it fills the square. */
export const WithCover: Story = { args: { show: SHOW_WITH_COVER } };

/** When the cover fails to load, the monogram and rings stay. */
export const BrokenCover: Story = { args: { show: SHOW_WITH_BROKEN_COVER } };

export const LongName: Story = { args: { show: LONG_NAME_SHOW } };

/** Shrinks to fit a short slot, as on a small phone; the type scales too. */
export const Small: Story = { decorators: [slot("24rem", "9rem")] };
