/**
 * A short message that floats just above whatever follows it (the mini
 * player and navigation) for a few seconds, e.g. why a download didn't
 * happen. It takes up no room in the layout: nothing moves when it comes
 * and goes.
 *
 * It may have one thing to do about it, as a button beside the message:
 * "Undo", after archiving an episode.
 */
export function Toast(
  { message, action, onAction }: {
    message: string;
    /** What the button says; without it there is none. */
    action?: string;
    onAction?: () => void;
  },
) {
  return (
    <div class="toast-anchor">
      <div class={action ? "toast with-action" : "toast"}>
        <p role="status">{message}</p>
        {action && (
          <button type="button" class="toast-action" onClick={onAction}>
            {action}
          </button>
        )}
      </div>
    </div>
  );
}
