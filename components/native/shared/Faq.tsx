import { renderInline } from "@/lib/inline";

export type FaqItem = { question: string; answer: string };

/** The FAQ list every page below the tool renders: details/summary items in
 *  the site's own style. Headless when the page's copy has no questions. */
export function FaqList({
  items,
  heading,
  lede,
  id,
}: {
  items: readonly FaqItem[];
  heading: string;
  lede?: string;
  id?: string;
}) {
  if (!items.length) return null;
  return (
    <div id={id}>
      <div className="section-head">
        <h2>{heading}</h2>
        {lede ? <p className="section-lede">{lede}</p> : null}
      </div>
      <div className="faq-list">
        {items.map((item) => (
          <details className="faq-item" key={item.question}>
            <summary>{item.question}</summary>
            <div className="faq-answer">{renderInline(item.answer)}</div>
          </details>
        ))}
      </div>
    </div>
  );
}
