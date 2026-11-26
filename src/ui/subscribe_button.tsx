/**
 * Round subscribe toggle: "+" until subscribed, then a check. `class` picks
 * the look: "on-art" sits in the corner of a `ShowArt`, "row" ends a list row.
 */
export function SubscribeButton(
  { name, subscribed, class: cls, onToggle }: {
    /** The show's name, for the button's label. */
    name: string;
    subscribed: boolean;
    class: "on-art" | "row";
    onToggle: () => void;
  },
) {
  return (
    <button
      type="button"
      class={`circle subscribe ${cls}${subscribed ? " on" : ""}`}
      aria-label={`${subscribed ? "Unsubscribe from" : "Subscribe to"} ${name}`}
      aria-pressed={subscribed}
      onClick={onToggle}
    >
      <i>{subscribed ? "check" : "add"}</i>
    </button>
  );
}
