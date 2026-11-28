import type { NoteBlock } from "../episodes.ts";
import { Notes } from "./notes.tsx";

/**
 * Formatted text (paragraphs, lists, links: see `Notes`) clamped to three
 * lines, with a "Show more" toggle if it overflows. The toggle is hidden by
 * CSS until the text is measured as overflowing (see `[data-overflows]` in
 * styles.css).
 */
export function ExpandableText(
  { blocks, open, onToggle }: {
    blocks: NoteBlock[];
    open: boolean;
    onToggle: () => void;
  },
) {
  return (
    <div class="sd-description">
      <div
        class={open ? "sd-desc-text open" : "sd-desc-text"}
        // Runs after every render: while clamped, record whether text is cut.
        ref={(el) => {
          if (!el || open) return;
          const cut = el.scrollHeight > el.clientHeight + 1;
          el.parentElement?.toggleAttribute("data-overflows", cut);
        }}
      >
        <Notes blocks={blocks} />
      </div>
      <button
        type="button"
        class="sd-desc-toggle"
        aria-expanded={open}
        onClick={onToggle}
      >
        {open ? "Show less" : "Show more"}
      </button>
    </div>
  );
}
