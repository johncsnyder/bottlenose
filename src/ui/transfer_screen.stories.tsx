import type { Meta, StoryObj } from "@storybook/preact-vite";
import { fn } from "storybook/test";
import { phone } from "./stories_frame.tsx";
import { TransferScreen } from "./transfer_screen.tsx";

const meta: Meta<typeof TransferScreen> = {
  title: "Screens/Import & export",
  component: TransferScreen,
  args: { count: 9, onBack: fn(), onExport: fn(), onImport: fn() },
  decorators: [phone],
};
export default meta;

type Story = StoryObj<typeof TransferScreen>;

export const Default: Story = {};

/** Partway through a file. */
export const Importing: Story = {
  args: { importing: { done: 7, total: 24 } },
};

/** After an import. */
export const Imported: Story = {
  args: { count: 27, result: "Added 18 shows. 6 were already in your shows." },
};

/** Nothing subscribed to: nothing to export. */
export const NoShows: Story = { args: { count: 0 } };
