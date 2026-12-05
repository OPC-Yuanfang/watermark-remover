import type { ReactNode } from "react";
import { renderInline } from "@/lib/inline";
import { FaqList, type FaqItem } from "../shared/Faq";

export type DocSection = { id: string; title: string; body: string };
export type DocCta = { label: string; href: string; primary?: boolean; action?: string };
export type DocContent = {
  h1?: string;
  heroText?: string;
  sections?: DocSection[];
  faq?: FaqItem[];
  ctas?: DocCta[];
};

/** A legal document page: the hero carries the title and the one onward action,
 *  a compact on-this-page line helps a scanning visitor land, and the article
 *  itself runs in the reading column. The sections render in the copy's own
 *  order, each as its own anchored section. */
export function LegalDoc({
  content,
  onThisPage,
  faqHeading,
  cta,
}: {
  content: DocContent;
  onThisPage: string;
  faqHeading: string;
  cta?: ReactNode;
}) {
  const sections = content.sections ?? [];
  return (
    <>
      <div className="page-hero">
        <div className="container">
          <h1>{content.h1 ?? "Document"}</h1>
          {content.heroText ? <p className="lede">{renderInline(content.heroText)}</p> : null}
          {cta ? (
            <div className="hero-ctas">
              {cta}
            </div>
          ) : null}
        </div>
      </div>
      <section className="section-tight">
        <div className="container">
          {sections.length > 0 && (
            <nav className="doc-toc" aria-label={onThisPage}>
              <h2 className="doc-toc-title">{onThisPage}</h2>
              <ul>
                {sections.map((section) => (
                  <li key={section.id}>
                    <a href={`#${section.id}`}>{section.title}</a>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          <article className="prose reading">
            {sections.map((section) => (
              <section key={section.id} id={section.id}>
                <h2>{section.title}</h2>
                {section.body
                  .split(/\n{2,}/)
                  .map((chunk, index) => {
                    const lines = chunk
                      .split("\n")
                      .map((line) => line.trim())
                      .filter(Boolean);
                    if (lines.length > 0 && lines.every((line) => line.startsWith("- "))) {
                      return (
                        <ul key={index}>
                          {lines.map((line, i) => (
                            <li key={i}>{renderInline(line.slice(2))}</li>
                          ))}
                        </ul>
                      );
                    }
                    return chunk.trim() ? <p key={index}>{renderInline(chunk)}</p> : null;
                  })}
              </section>
            ))}
          </article>
          <FaqList items={content.faq ?? []} heading={faqHeading} />
        </div>
      </section>
    </>
  );
}
