import type { Meta, StoryObj } from "@storybook/preact-vite";
import { useArgs } from "storybook/preview-api";
import { fn } from "storybook/test";
import { MoreScreen } from "./more_screen.tsx";
import { phone } from "./stories_frame.tsx";

const meta: Meta<typeof MoreScreen> = {
  title: "Screens/More",
  component: MoreScreen,
  args: {
    version: "0.1.0",
    beta: true,
    theme: "system",
    autoDownload: false,
    onAutoDownload: fn(),
    autoDownloadWifi: false,
    onAutoDownloadWifi: fn(),
    removeOnArchive: true,
    onRemoveOnArchive: fn(),
    refreshEvery: 60,
    refreshChoices: [
      { minutes: 0, label: "Off" },
      { minutes: 30, label: "Every 30 minutes" },
      { minutes: 60, label: "Every hour" },
      { minutes: 180, label: "Every 3 hours" },
    ],
    onRefreshEvery: fn(),
    notices: true,
    onNotices: fn(),
    detectAds: true,
    onDetectAds: fn(),
    skipAds: false,
    onSkipAds: fn(),
    onTheme: fn(),
    onOpenBackup: fn(),
    onOpenOpml: fn(),
    onOpenDebugLog: fn(),
  },
  // Stands in for the app: choosing a theme selects it. (The story's own
  // colors follow Storybook's theme menu.)
  render: (args) => {
    const [, update] = useArgs<Parameters<typeof MoreScreen>[0]>();
    return (
      <MoreScreen
        {...args}
        onTheme={(theme) => {
          args.onTheme(theme);
          update({ theme });
        }}
        onAutoDownload={(autoDownload) => {
          args.onAutoDownload(autoDownload);
          update({ autoDownload });
        }}
        onAutoDownloadWifi={(autoDownloadWifi) => {
          args.onAutoDownloadWifi?.(autoDownloadWifi);
          update({ autoDownloadWifi });
        }}
        onRemoveOnArchive={(removeOnArchive) => {
          args.onRemoveOnArchive(removeOnArchive);
          update({ removeOnArchive });
        }}
        onRefreshEvery={(refreshEvery) => {
          args.onRefreshEvery(refreshEvery);
          update({ refreshEvery });
        }}
        onNotices={(notices) => {
          args.onNotices?.(notices);
          update({ notices });
        }}
        onDetectAds={(detectAds) => {
          args.onDetectAds(detectAds);
          update({ detectAds });
        }}
        onSkipAds={(skipAds) => {
          args.onSkipAds(skipAds);
          update({ skipAds });
        }}
      />
    );
  },
  decorators: [phone],
};
export default meta;

type Story = StoryObj<typeof MoreScreen>;

/** A beta version. */
export const Default: Story = {};

/** A full release: no beta label. */
export const Released: Story = { args: { version: "1.0.0", beta: false } };
