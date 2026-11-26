import "beercss/dist/cdn/beer.min.js"; // Beer CSS behaviors, as in src/main.tsx
import type { Preview } from "@storybook/preact-vite";

type Theme = "system" | "light" | "dark";

const preview: Preview = {
  parameters: { layout: "centered" },
  // A toolbar menu that forces light or dark, the way Beer CSS does it: a
  // class on <body>. "System" follows the browser.
  globalTypes: {
    theme: {
      description: "Color scheme",
      toolbar: {
        title: "Theme",
        icon: "contrast",
        dynamicTitle: true,
        items: [
          { value: "system", title: "System theme" },
          { value: "light", title: "Light" },
          { value: "dark", title: "Dark" },
        ],
      },
    },
  },
  initialGlobals: { theme: "system" },
  decorators: [
    (Story, { globals }) => {
      const theme = globals.theme as Theme;
      document.body.classList.toggle("light", theme === "light");
      document.body.classList.toggle("dark", theme === "dark");
      return <Story />;
    },
  ],
};

export default preview;
