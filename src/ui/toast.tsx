/**
 * A short message that floats just above whatever follows it (the mini
 * player and navigation) for a few seconds, e.g. why a download didn't
 * happen. It takes up no room in the layout: nothing moves when it comes
 * and goes.
 */
export function Toast({ message }: { message: string }) {
  return (
    <div class="toast-anchor">
      <p class="toast" role="status">{message}</p>
    </div>
  );
}
