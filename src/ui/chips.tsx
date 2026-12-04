/**
 * A horizontally scrolling row of chips where exactly one is selected (Inbox
 * filters, Explore categories). A chip with an `icon` shows that in place of
 * its label, which is still what a screen reader says.
 */
export function Chips<T extends string>(
  { label, options, value, onChange }: {
    /** Names the group for screen readers. */
    label: string;
    options: readonly { id: T; label: string; icon?: string }[];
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
            class={`chip${on ? " selected" : ""}${o.icon ? " icon" : ""}`}
            aria-pressed={on}
            aria-label={o.icon ? o.label : undefined}
            onClick={() => onChange(o.id)}
          >
            {o.icon ? <i class={on ? "fill" : undefined}>{o.icon}</i> : o.label}
          </button>
        );
      })}
    </div>
  );
}
