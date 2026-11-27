import type { NoteBlock, NoteSpan } from "../episodes.ts";

/**
 * Show notes: paragraphs, headings and lists of text that may be bold,
 * italic or a link. Links open outside the app.
 */
export function Notes({ blocks }: { blocks: NoteBlock[] }) {
  // "no-margin": Beer would add its own space between blocks.
  return (
    <div class="notes">
      {blocks.map((block, i) => {
        switch (block.type) {
          case "p":
            return <p key={i} class="no-margin">{spans(block.spans)}</p>;
          case "heading":
            return <h3 key={i} class="no-margin">{spans(block.spans)}</h3>;
          case "ul":
            return (
              <ul key={i} class="no-margin">
                {block.items.map((item, j) => <li key={j}>{spans(item)}</li>)}
              </ul>
            );
          case "ol":
            return (
              <ol key={i} class="no-margin">
                {block.items.map((item, j) => <li key={j}>{spans(item)}</li>)}
              </ol>
            );
        }
      })}
    </div>
  );
}

function spans(list: NoteSpan[]) {
  return list.map((span, i) => {
    let node = <>{span.text}</>;
    if (span.italic) node = <em>{node}</em>;
    if (span.bold) node = <strong>{node}</strong>;
    return span.href
      ? (
        <a key={i} href={span.href} target="_blank" rel="noopener noreferrer">
          {node}
        </a>
      )
      : <span key={i}>{node}</span>;
  });
}
