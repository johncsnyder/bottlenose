import { pulseTappedIcon } from "./pulse.ts";

/** One kind of file the app makes and takes in, and what's going on with it. */
export interface TransferSection {
  /** The page's title. */
  title: string;
  /** What it's for. */
  intro: string;
  /** The action that takes a file in ("Restore from a backup"). */
  importLabel: string;
  /**
   * A file has been chosen, and taking it in waits on the user: what will
   * happen, and the ways to go ahead with it or not.
   */
  confirm?: {
    message: string;
    label: string;
    onConfirm: () => void;
    onCancel: () => void;
  };
  /** The action that makes a file ("Create backup"). */
  exportLabel: string;
  /** There is something to make a file of. */
  canExport: boolean;
  /** The action that makes a file comes before the one that takes one in. */
  exportFirst?: boolean;
  /** A file being taken in: how many of its shows are done. */
  busy?: { done: number; total: number };
  /** How the last action went. */
  result?: string;
  onExport: () => void;
  /** A file was chosen to take in. */
  onImport: (file: File) => void;
}

/**
 * A page of More for taking data out of the app as a file, and bringing it
 * in from one: what it's for, then its two actions. There is one for the
 * app's own backups and one for OPML.
 */
export function TransferScreen(
  { section: s, onBack }: { section: TransferSection; onBack: () => void },
) {
  // A label, so the whole row opens the file chooser.
  const takeIn = (
    <label class={s.busy ? "transfer-action busy" : "transfer-action"}>
      <i aria-hidden="true">upload_file</i>
      <span class="transfer-name">{s.importLabel}</span>
      <input
        type="file"
        class="sr-only"
        disabled={!!s.busy || !!s.confirm}
        onChange={(ev) => {
          const input = ev.currentTarget;
          const file = input.files?.[0];
          // Cleared, so the same file can be chosen again.
          input.value = "";
          if (file) {
            s.onImport(file);
          }
        }}
      />
    </label>
  );
  const make = (
    <button
      type="button"
      class="transfer-action"
      disabled={!s.canExport || !!s.busy || !!s.confirm}
      onClick={s.onExport}
    >
      <i aria-hidden="true">download</i>
      <span class="transfer-name">{s.exportLabel}</span>
    </button>
  );
  return (
    <>
      <header class="sub-header" onClick={pulseTappedIcon}>
        <button
          type="button"
          class="circle transparent"
          aria-label="Back to More"
          onClick={onBack}
        >
          <i>arrow_back</i>
        </button>
      </header>
      <div class="sub-title">
        <h1>{s.title}</h1>
      </div>
      <main class="more">
        <p class="transfer-intro">{s.intro}</p>
        <div class="more-card">
          {s.exportFirst ? [make, takeIn] : [takeIn, make]}
        </div>
        {s.confirm && (
          <div class="transfer-confirm" role="alertdialog" aria-label="Restore">
            <p>{s.confirm.message}</p>
            <div class="transfer-confirm-actions">
              <button
                type="button"
                class="border"
                onClick={s.confirm.onCancel}
              >
                Cancel
              </button>
              <button
                type="button"
                class="transfer-confirm-go"
                onClick={s.confirm.onConfirm}
              >
                {s.confirm.label}
              </button>
            </div>
          </div>
        )}
        {/* How taking a file in is going, then how it (or making one) went. */}
        {(s.busy || s.result) && (
          <p class="transfer-result" role="status">
            {s.busy
              ? s.busy.total
                ? `Adding ${s.busy.done} of ${s.busy.total}…`
                : "Working…"
              : s.result}
          </p>
        )}
      </main>
    </>
  );
}
