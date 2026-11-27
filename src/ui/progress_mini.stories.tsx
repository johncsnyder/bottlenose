import type { Meta, StoryObj } from "@storybook/preact-vite";
import { ProgressMini } from "./progress_mini.tsx";

const meta: Meta<typeof ProgressMini> = {
  title: "Components/ProgressMini",
  component: ProgressMini,
  args: { progress: 0.4 },
  argTypes: {
    progress: { control: { type: "range", min: 0, max: 1, step: 0.01 } },
  },
  // The bar is laid out by its row (a flex container), as in an episode row.
  decorators: [
    (Story) => (
      <div class="episode-meta">
        <Story />
      </div>
    ),
  ],
};
export default meta;

type Story = StoryObj<typeof ProgressMini>;

export const Partial: Story = {};

export const JustStarted: Story = { args: { progress: 0.03 } };

export const AlmostDone: Story = { args: { progress: 0.95 } };

/** Beside the time left, as episode rows show it. */
export const WithLabel: Story = {
  render: ({ progress }) => (
    <>
      <ProgressMini progress={progress} />
      <span>9 min left</span>
    </>
  ),
};
