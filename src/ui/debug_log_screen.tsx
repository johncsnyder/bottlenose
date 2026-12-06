import { pulseTappedIcon } from "./pulse.ts";

/** One thing logged: when (already as text), how bad, and what. */
export interface DebugLogLine {
  time: string;
  level: "error" | "warn" | "info";
  text: string;
}

/**
 * The debug log's page, over More: what has gone wrong since the app was
 * opened, newest first, with buttons to copy it all and to clear it.
 */
export function DebugLogScreen(
  { lines, onBack, onCopy, onClear }: {
    /** Newest first. */
    lines: readonly DebugLogLine[];
    onBack: () => void;
    onCopy: () => void;
    onClear: () => void;
  },
) {
  return (
    <>
      <header class="sub-header" onClick={pulseTappedIcon}>
        <button
          type="button"
          class="circle transparent"
          aria-label="Back to More"
          onClick={onBack}
        >
          <i>arrow_back</i>
        </button>
        <span class="max" />
        <button
          type="button"
          class="circle transparent"
          aria-label="Copy the log"
          disabled={lines.length === 0}
          onClick={onCopy}
        >
          <i>content_copy</i>
        </button>
        <button
          type="button"
          class="circle transparent"
          aria-label="Clear the log"
          disabled={lines.length === 0}
          onClick={onClear}
        >
          <i>delete</i>
        </button>
      </header>
      <div class="sub-title">
        <h1>Debug log</h1>
      </div>
      <main class="more">
        <p class="transfer-intro">
          Errors and warnings since the app was opened, newest first. Nothing is
          sent anywhere.
        </p>
        {lines.length === 0
          ? <p class="debug-log-empty">Nothing logged.</p>
          : (
            <ol class="debug-log" aria-label="Debug log">
              {lines.map((line, i) => (
                // Newest first: counted from the end, an entry keeps its key.
                <li key={lines.length - i} class={`debug-log-${line.level}`}>
                  <div class="debug-log-head">
                    <span class="debug-log-level">{line.level}</span>
                    <time>{line.time}</time>
                  </div>
                  <pre>{line.text}</pre>
                </li>
              ))}
            </ol>
          )}
      </main>
    </>
  );
}
