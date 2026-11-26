/**
 * A horizontally scrolling row of chips where exactly one is selected (Inbox
 * filters, Explore categories).
 */
export function Chips<T extends string>(
  { label, options, value, onChange }: {
    /** Names the group for screen readers. */
    label: string;
    options: readonly { id: T; label: string }[];
    value: T;
    onChange: (id: T) => void;
  },
) {
  return (
    <div class="filter-chips" role="group" aria-label={label}>
      {options.map((o) => {
        const on = value === o.id;
        return (
          <button
            type="button"
            key={o.id}
            class={on ? "chip selected" : "chip"}
            aria-pressed={on}
            onClick={() => onChange(o.id)}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
