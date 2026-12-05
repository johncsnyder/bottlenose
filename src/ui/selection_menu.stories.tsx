import type { Meta, StoryObj } from "@storybook/preact-vite";
import { fn } from "storybook/test";
import { SelectionMenu } from "./selection_menu.tsx";
import { phone } from "./stories_frame.tsx";

const meta: Meta<typeof SelectionMenu> = {
  title: "Components/SelectionMenu",
  component: SelectionMenu,
  args: {
    count: 3,
    allSaved: false,
    allQueued: false,
    allPlayed: false,
    allArchived: false,
    onClose: fn(),
    onToggleDownload: fn(),
    onToggleQueue: fn(),
    onTogglePlayed: fn(),
    onToggleArchive: fn(),
    onRemoveFromInbox: fn(),
  },
  // The sheet covers the app, so it's shown in an (empty) phone-sized one.
  parameters: { phoneHeight: "480px" },
  decorators: [phone],
};
export default meta;

type Story = StoryObj<typeof SelectionMenu>;

/** Some of the selected episodes aren't saved or archived yet. */
export const Default: Story = {};

/** Every selected episode is on the device: the action removes them. */
export const AllSaved: Story = { args: { allSaved: true } };

/** Every selected episode is archived (the Archived filter). */
export const AllArchived: Story = { args: { allArchived: true } };

/** Every selected episode is queued and played: both actions undo that. */
export const AllQueuedAndPlayed: Story = {
  args: { allQueued: true, allPlayed: true },
};

export const One: Story = { args: { count: 1 } };
