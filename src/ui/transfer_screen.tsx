import { pluralize } from "../episodes.ts";
import { pulseTappedIcon } from "./pulse.ts";

/**
 * Import & export, a page of More: taking the subscriptions out of the app
 * as an OPML file, and bringing in those in a file from another app.
 */
export function TransferScreen(
  { count, importing, result, onBack, onExport, onImport }: {
    /** How many subscriptions there are to export. */
    count: number;
    /** An import under way: how many of the file's shows are done. */
    importing?: { done: number; total: number };
    /** How the last import or export went. */
    result?: string;
    onBack: () => void;
    onExport: () => void;
    /** A file was chosen to import. */
    onImport: (file: File) => void;
  },
) {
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
        <h1>Import &amp; export</h1>
      </div>
      <main class="more">
        <p class="transfer-intro">
          Move your subscriptions between podcast apps with an OPML file, which
          most of them can read and write.
        </p>
        <div class="more-card">
          {/* A label, so the whole row opens the file chooser. */}
          <label
            class={importing ? "transfer-action busy" : "transfer-action"}
          >
            <i aria-hidden="true">upload_file</i>
            <span class="transfer-text">
              <span class="transfer-name">Import subscriptions</span>
              <span class="transfer-detail" aria-live="polite">
                {importing
                  ? `Adding ${importing.done} of ${importing.total}…`
                  : "Choose an OPML file from another app"}
              </span>
            </span>
            <input
              type="file"
              class="sr-only"
              disabled={!!importing}
              onChange={(ev) => {
                const input = ev.currentTarget;
                const file = input.files?.[0];
                // Cleared, so the same file can be chosen again.
                input.value = "";
                if (file) onImport(file);
              }}
            />
          </label>
          <button
            type="button"
            class="transfer-action"
            disabled={count === 0}
            onClick={onExport}
          >
            <i aria-hidden="true">download</i>
            <span class="transfer-text">
              <span class="transfer-name">Export subscriptions</span>
              <span class="transfer-detail">
                {count === 0
                  ? "No shows to export yet"
                  : `${pluralize(count, "show")}, as an OPML file`}
              </span>
            </span>
          </button>
        </div>
        {result && <p class="transfer-result" role="status">{result}</p>}
      </main>
    </>
  );
}
