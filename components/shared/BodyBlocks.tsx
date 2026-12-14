import type { ReactNode } from "react";

import { renderInline } from "@/lib/inline";

/** A document body as blocks: paragraphs split on blank lines, where a block
 * of lines each starting "- " renders as one scannable bullet list. The copy
 * uses it to break a long paragraph into scannable structure without losing
 * a word of it. */
export function BodyBlocks({ text }: { text: string }): ReactNode {
  const blocks = text.split(/\n{2,}/);
  const out: ReactNode[] = [];
  let list: string[] = [];
  const flushList = (key: string) => {
    if (list.length > 0) {
      out.push(
        <ul key={key}>
          {list.map((item, i) => (
            <li key={i}>{renderInline(item)}</li>
          ))}
        </ul>,
      );
      list = [];
    }
  };
  blocks.forEach((block, i) => {
    const lines = block.split("\n");
    if (lines.every((line) => line.startsWith("- "))) {
      lines.forEach((line) => list.push(line.slice(2)));
    } else {
      flushList(`blocks-${i}`);
      out.push(<p key={`block-${i}`}>{renderInline(block)}</p>);
    }
  });
  flushList("blocks-last");
  return <>{out}</>;
}
