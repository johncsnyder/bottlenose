/**
 * A log of what went wrong, to read on the device itself (More, "Debug
 * log"): errors nothing caught, promises that failed with nothing to hear
 * of it, and whatever the app says to the console (warnings, errors and
 * notes). A phone has no console to look at.
 *
 * Kept in memory only, the most recent entries: it starts again with the
 * app, and nothing of it leaves the device unless the user copies it.
 */
import { signal } from "@preact/signals";

export type LogLevel = "error" | "warn" | "info";

export interface LogEntry {
  /** When (ms). */
  at: number;
  level: LogLevel;
  text: string;
}

/** No more than this many entries are kept: the oldest go first. */
const MAX_ENTRIES = 300;
/** And no more of one than this (characters). */
const MAX_TEXT = 2000;
/** Lines of an error's stack worth having. */
const STACK_LINES = 6;

export const debugLog = signal<readonly LogEntry[]>([]);

/** Something logged, as text: an error with where it was thrown from. */
export function describe(value: unknown): string {
  if (typeof value === "string") return value;
  if (value instanceof Error) {
    const head = `${value.name}: ${value.message}`;
    // Some browsers' stacks begin with the message, some don't.
    const stack = (value.stack ?? "").split("\n")
      .filter((line) => line.trim() && !head.includes(line.trim()))
      .slice(0, STACK_LINES)
      .map((line) => `  ${line.trim()}`);
    const cause = value.cause === undefined
      ? []
      : [`  caused by ${describe(value.cause)}`];
    return [head, ...stack, ...cause].join("\n");
  }
  if (typeof value === "object" && value !== null) {
    try {
      const json = JSON.stringify(value);
      // An event, say, has nothing of its own to show.
      if (json && json !== "{}") return json;
    } catch { /* circular: as it names itself */ }
  }
  return String(value);
}

function add(level: LogLevel, parts: readonly unknown[]): void {
  let text = parts.map(describe).join(" ");
  if (text.length > MAX_TEXT) text = `${text.slice(0, MAX_TEXT)}…`;
  debugLog.value = [
    ...debugLog.value.slice(-(MAX_ENTRIES - 1)),
    { at: Date.now(), level, text },
  ];
}

export function clearDebugLog(): void {
  debugLog.value = [];
}

const two = (n: number) => String(n).padStart(2, "0");

/** The time of day an entry was made, to the millisecond. */
export function logTime(at: number): string {
  const d = new Date(at);
  return `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}.${
    String(d.getMilliseconds()).padStart(3, "0")
  }`;
}

/** The whole log as text, to copy: under what it's the log of. */
export function debugLogText(about: string): string {
  return [
    about,
    navigator.userAgent,
    location.origin,
    "",
    ...debugLog.value.map((e) =>
      `${logTime(e.at)} ${e.level.toUpperCase()} ${e.text}`
    ),
  ].join("\n");
}

let started = false;

/**
 * Starts keeping the log. The console still gets everything it did; this
 * listens in.
 */
export function startDebugLog(): void {
  if (started) return;
  started = true;
  for (const level of ["error", "warn", "info"] as const) {
    const original = console[level].bind(console);
    console[level] = (...parts: unknown[]) => {
      original(...parts);
      // Never let the log itself be what goes wrong.
      try {
        add(level, parts);
      } catch { /* not logged */ }
    };
  }
  addEventListener("error", (ev) => {
    const where = ev.filename
      ? ` (${ev.filename.split("/").pop()}:${ev.lineno}:${ev.colno})`
      : "";
    add("error", [
      "Uncaught",
      ev.error ?? ev.message ?? "error",
      where,
    ]);
  });
  addEventListener("unhandledrejection", (ev) => {
    add("error", ["Unhandled rejection:", ev.reason]);
  });
}
