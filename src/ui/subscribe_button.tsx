/**
 * Round subscribe toggle: "+" until subscribed, then a check. `class` picks
 * the look: "on-art" sits in the corner of a `ShowArt`, "in-row" ends a list
 * row. (Not "row": that is a Beer CSS layout class, and it pushed the icon
 * off center.)
 */
export function SubscribeButton(
  { name, subscribed, class: cls, onToggle }: {
    /** The show's name, for the button's label. */
    name: string;
    subscribed: boolean;
    class: "on-art" | "in-row";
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
