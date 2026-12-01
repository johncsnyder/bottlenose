import type { Meta, StoryObj } from "@storybook/preact-vite";
import { fn } from "storybook/test";
import { phone } from "./stories_frame.tsx";
import { TransferScreen, type TransferSection } from "./transfer_screen.tsx";

const BACKUP: TransferSection = {
  title: "Backup & restore",
  intro: "Back up your app data. Downloaded audio not included.",
  exportLabel: "Create backup",
  importLabel: "Restore from a backup",
  exportFirst: true,
  canExport: true,
  onExport: fn(),
  onImport: fn(),
};
const OPML: TransferSection = {
  title: "OPML import & export",
  intro:
    "Transfer your subscriptions between supported podcast apps via OPML format.",
  importLabel: "OPML import",
  exportLabel: "OPML export",
  canExport: true,
  onExport: fn(),
  onImport: fn(),
};

const meta: Meta<typeof TransferScreen> = {
  title: "Screens/Backup & restore",
  component: TransferScreen,
  args: { section: BACKUP, onBack: fn() },
  decorators: [phone],
};
export default meta;

type Story = StoryObj<typeof TransferScreen>;

export const Default: Story = {};

/** After a backup. */
export const BackedUp: Story = {
  args: { section: { ...BACKUP, result: "Backed up 9 shows." } },
};

/** A backup has been chosen: restoring it waits to be confirmed. */
export const ConfirmRestore: Story = {
  args: {
    section: {
      ...BACKUP,
      confirm: {
        message:
          "Restore your backup from Dec 1, 2026? This will replace all your existing app data.",
        label: "Confirm",
        onConfirm: fn(),
        onCancel: fn(),
      },
    },
  },
};

/** The page for OPML. */
export const Opml: Story = { args: { section: OPML } };

/** Partway through an OPML file. */
export const Importing: Story = {
  args: { section: { ...OPML, busy: { done: 7, total: 24 } } },
};

/** After an import. */
export const Imported: Story = {
  args: {
    section: {
      ...OPML,
      result: "Added 18 shows. 6 were already in your shows.",
    },
  },
};

/** Nothing subscribed to: nothing to back up. */
export const NoShows: Story = {
  args: { section: { ...BACKUP, canExport: false } },
};
