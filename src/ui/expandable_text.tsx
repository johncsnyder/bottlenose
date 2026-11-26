import { useLayoutEffect, useRef, useState } from "preact/hooks";

/** Text clamped to three lines, with "Show more" if it overflows. */
export function ExpandableText({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const ref = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const p = ref.current;
    if (p && !open) setOverflows(p.scrollHeight > p.clientHeight + 1);
  }, [text, open]);
  return (
    <div class="sd-description">
      <p ref={ref} class={open ? "open" : undefined}>{text}</p>
      {(overflows || open) && (
        <button
          type="button"
          class="sd-desc-toggle"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? "Show less" : "Show more"}
        </button>
      )}
    </div>
  );
}
