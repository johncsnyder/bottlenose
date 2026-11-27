import "beercss/dist/cdn/beer.min.js"; // Beer CSS behaviors, as in src/main.tsx
import type { Preview } from "@storybook/preact-vite";
import { type ComponentChild, render } from "preact";

type Theme = "system" | "light" | "dark";

/** Always the same component, so re-rendering a story updates it in place. */
const Harness = ({ storyFn }: { storyFn: () => ComponentChild }) => storyFn();

/**
 * Replaces Storybook's Preact renderer, which mounts the story function
 * itself as a component. That function is a new one on every render, so each
 * change of a story's args rebuilt the DOM from scratch: inputs lost focus
 * while typing, a drag on a slider was cut short and animations restarted.
 */
const renderToCanvas: Preview["renderToCanvas"] = (
  { storyFn, showMain, forceRemount },
  canvasElement,
) => {
  if (forceRemount) render(null, canvasElement);
  showMain();
  render(<Harness storyFn={storyFn} />, canvasElement);
};

const preview: Preview = {
  renderToCanvas,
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
