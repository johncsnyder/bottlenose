import type { Meta, StoryObj } from "@storybook/preact-vite";
import {
  FastForwardIcon,
  PauseIcon,
  PlayIcon,
  RewindIcon,
  SkipNextIcon,
  SleepIcon,
  SpeedIcon,
} from "./icons.tsx";

const ICONS = {
  SpeedIcon,
  RewindIcon,
  PlayIcon,
  PauseIcon,
  FastForwardIcon,
  SkipNextIcon,
  SleepIcon,
};

const meta: Meta = { title: "Components/Icons" };
export default meta;

/** Every custom icon. They draw in the text color. */
export const All: StoryObj = {
  render: () => (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(4, 7rem)",
        gap: "1.5rem 1rem",
      }}
    >
      {Object.entries(ICONS).map(([name, Icon]) => (
        <div
          key={name}
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "0.5rem",
          }}
        >
          <Icon />
          <code style={{ fontSize: "0.75rem" }}>{name}</code>
        </div>
      ))}
    </div>
  ),
};

/** Icons take the color of the text around them. */
export const Colored: StoryObj = {
  render: () => (
    <div style={{ display: "flex", gap: "1rem", color: "var(--primary)" }}>
      {Object.entries(ICONS).map(([name, Icon]) => <Icon key={name} />)}
    </div>
  ),
};
