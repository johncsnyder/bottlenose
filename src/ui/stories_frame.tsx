/** Decorators that give stories the surroundings a component has in the app. */
import type { Decorator } from "@storybook/preact-vite";

/**
 * A phone-sized app shell: screens lay themselves out inside `#app` (a column
 * with a scrolling `main`), so screen stories need one. A story can set its
 * height with `parameters: { phoneHeight: "560px" }`.
 */
export const phone: Decorator = (Story, { parameters }) => (
  <div
    id="app"
    style={{
      width: "412px",
      maxWidth: "100vw",
      height: `min(${parameters.phoneHeight ?? "780px"}, 100dvh - 2rem)`,
      outline: "1px solid var(--outline-variant)",
    }}
  >
    <Story />
  </div>
);

/** Phone width only, for rows and bars that stretch across the screen. */
export const phoneWidth: Decorator = (Story) => (
  <div style={{ width: "412px", maxWidth: "100vw" }}>
    <Story />
  </div>
);
