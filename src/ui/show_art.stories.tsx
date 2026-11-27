import type { Meta, StoryObj } from "@storybook/preact-vite";
import { ShowArt } from "./show_art.tsx";
import {
  SHOW,
  SHOW_WITH_BROKEN_COVER,
  SHOW_WITH_COVER,
} from "./stories_data.ts";

const SIZES = ["small", "large", "featured", "tile", "explore", "sd-art"];

const meta: Meta<typeof ShowArt> = {
  title: "Components/ShowArt",
  component: ShowArt,
  args: { show: SHOW, class: "large" },
  argTypes: {
    class: { control: "select", options: SIZES },
    show: { control: false },
  },
};
export default meta;

type Story = StoryObj<typeof ShowArt>;

/** No cover image: the show's monogram on its color. */
export const Monogram: Story = {};

export const WithCover: Story = { args: { show: SHOW_WITH_COVER } };

/** When the cover fails to load, the monogram stays. */
export const BrokenCover: Story = { args: { show: SHOW_WITH_BROKEN_COVER } };

/** Every size class, smallest first. */
export const Sizes: Story = {
  render: ({ show }) => (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "end",
        gap: "1rem",
      }}
    >
      {SIZES.map((size) => (
        <div key={size} style={{ width: size === "tile" ? "7rem" : undefined }}>
          <ShowArt show={show} class={size} />
          <code style={{ fontSize: "0.75rem" }}>{size}</code>
        </div>
      ))}
    </div>
  ),
};

/** Children are laid over the art, like the count of new episodes. */
export const WithBadge: Story = {
  render: ({ show }) => (
    <div style={{ width: "7rem" }}>
      <ShowArt show={show} class="tile">
        <span class="new-badge" aria-label="3 new">3</span>
      </ShowArt>
    </div>
  ),
};
