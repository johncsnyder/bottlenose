export interface NavTab<T extends string> {
  id: T;
  /** Material Symbols icon name. */
  icon: string;
  label: string;
  /** A count shown on the icon when above zero. */
  badge?: number;
}

/** The app's bottom navigation bar. */
export function BottomNav<T extends string>(
  { tabs, active, onSelect }: {
    tabs: readonly NavTab<T>[];
    active: T;
    onSelect: (id: T) => void;
  },
) {
  return (
    <nav class="bottom" aria-label="Main">
      {tabs.map((t) => {
        const on = active === t.id;
        return (
          <a
            key={t.id}
            href={`#${t.id}`}
            class={on ? "active" : undefined}
            aria-current={on ? "page" : undefined}
            onClick={(ev) => {
              ev.preventDefault();
              onSelect(t.id);
            }}
          >
            <i>
              {t.icon}
              {!!t.badge && <span class="badge">{t.badge}</span>}
            </i>
            <span>{t.label}</span>
          </a>
        );
      })}
    </nav>
  );
}
