import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useState } from "preact/hooks";
import { FILTERS } from "../episodes.ts";
import { CATEGORIES } from "../shows.ts";
import { Chips } from "./chips.tsx";

type Option = { id: string; label: string };
const categories: Option[] = CATEGORIES.map((c) => ({ id: c, label: c }));

/** Holds the selection so the chips can be clicked. */
function Stateful(
  { label, options, width }: {
    label: string;
    options: Option[];
    width?: string;
  },
) {
  const [value, setValue] = useState(options[0].id);
  return (
    <div style={{ width }}>
      <Chips
        label={label}
        options={options}
        value={value}
        onChange={setValue}
      />
    </div>
  );
}

const meta: Meta = { title: "Chips" };
export default meta;

/** The Inbox filters. */
export const Filters: StoryObj = {
  render: () => <Stateful label="Filter episodes" options={FILTERS} />,
};

/** Explore's categories. */
export const Categories: StoryObj = {
  render: () => <Stateful label="Categories" options={categories} />,
};

/** In a narrow space the row scrolls sideways. */
export const Scrolling: StoryObj = {
  render: () => (
    <Stateful label="Categories" options={categories} width="18rem" />
  ),
};
