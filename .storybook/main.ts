import type { StorybookConfig } from "@storybook/preact-vite";

const modules = "../node_modules";
const jsx = { runtime: "automatic", importSource: "preact" } as const;

const config: StorybookConfig = {
  framework: "@storybook/preact-vite",
  stories: ["../src/ui/**/*.stories.tsx"],
  // The app's stylesheets and fonts, laid out under app/ as the build lays
  // them out in dist/, so the URLs inside the CSS files resolve.
  staticDirs: [
    { from: "../public", to: "/app" },
    { from: `${modules}/beercss/dist/cdn`, to: "/app/vendor/beercss" },
    {
      from: `${modules}/@fontsource-variable/inter/files`,
      to: "/app/vendor/fonts",
    },
    {
      from: `${modules}/@fontsource-variable/space-grotesk/files`,
      to: "/app/vendor/fonts",
    },
  ],
  core: { disableTelemetry: true },
  viteFinal: (config) => ({
    ...config,
    // JSX settings live in deno.json, which Vite doesn't read.
    oxc: { jsx },
    // Vite would otherwise also copy public/ to the root, over Storybook's
    // own index.html; staticDirs above already serves it under app/.
    publicDir: false,
    optimizeDeps: {
      ...config.optimizeDeps,
      rolldownOptions: { transform: { jsx } },
    },
  }),
};

export default config;
