import { pulse } from "./pulse.ts";

/**
 * Text clamped to three lines, with a "Show more" toggle if it overflows.
 * The toggle is hidden by CSS until the text is measured as overflowing (see
 * `[data-overflows]` in styles.css).
 */
export function ExpandableText(
  { text, open, onToggle }: {
    text: string;
    open: boolean;
    onToggle: () => void;
  },
) {
  return (
    <div class="sd-description">
      <p
        class={open ? "open" : undefined}
        // Runs after every render: while clamped, record whether text is cut.
        ref={(p) => {
          if (!p || open) return;
          const cut = p.scrollHeight > p.clientHeight + 1;
          p.parentElement?.toggleAttribute("data-overflows", cut);
        }}
      >
        {text}
      </p>
      <button
        type="button"
        class="sd-desc-toggle"
        aria-expanded={open}
        onClick={(ev) => {
          pulse(ev.currentTarget);
          onToggle();
        }}
      >
        {open ? "Show less" : "Show more"}
      </button>
    </div>
  );
}
