import { Fragment } from "react";

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import siteConfig from "@/lib/site-config.json";
import contentJson from "@/content/remove-text-from-image.json";
import { renderInline } from "@/lib/inline";
import { FaqList } from "./shared/Faq";

// The text-removal task page ("How to Remove Text from an Image Online,
// Free"): the copy in content/remove-text-from-image.json, rendered in the
// site's document family — the same header, footer, page hero, on-this-page
// line, prose column and FAQ list the other guides use. Steps render as the
// shared step strip; no tool, no sign-in, no price: this page is content.
const strings = uiStringsFor(siteConfig.language ?? "en");

type GuideItem = { title: string; body: string };
type GuideSection = { id: string; title: string; body: string; items?: GuideItem[]; steps?: GuideItem[] };
type GuideCta = { label: string; href: string; primary?: boolean };
type GuideContent = {
  h1?: string;
  heroText?: string;
  ctas?: GuideCta[];
  sections?: GuideSection[];
  faq?: { question: string; answer: string }[];
  faqHeading?: string;
};

export default function RemoveTextFromImagePage({ content }: { content?: unknown }) { // authored native page
  const c = (content ?? contentJson) as GuideContent;
  const sections = c.sections ?? [];
  const ctas = c.ctas ?? [];
  const faqHeading = c.faqHeading ?? strings.faqHeading;
  return (
    <>
      <SiteHeader config={siteConfig} strings={strings} />
      <main id="main" className="site-main">
        <div className="page-hero">
          <div className="container">
            <h1>{c.h1 ?? "How to Remove Text from an Image Online, Free"}</h1>
            {c.heroText ? <p className="lede">{renderInline(c.heroText)}</p> : null}
            {ctas.length > 0 ? (
              <div className="hero-ctas">
                {ctas.map((cta) => (
                  <a
                    key={cta.label}
                    className={`btn btn-small ${cta.primary ? "btn-primary" : "btn-secondary"}`}
                    href={cta.href}
                  >
                    {cta.label}
                  </a>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        <section className="section-tight">
          <div className="container">
            {sections.length > 0 && (
              <nav className="doc-toc" aria-label={strings.onThisPage}>
                <h2 className="doc-toc-title">{strings.onThisPage}</h2>
                <ul>
                  {sections.map((section) => (
                    <li key={section.id}>
                      <a href={`#${section.id}`}>{section.title}</a>
                    </li>
                  ))}
                  <li>
                    <a href="#faq">{faqHeading}</a>
                  </li>
                </ul>
              </nav>
            )}
            <article className="prose reading">
              {sections.map((section) => (
                <section key={section.id} id={section.id}>
                  <h2>{section.title}</h2>
                  {section.body
                    .split(/\n{2,}/)
                    .map((para, index) => (
                      <p key={index}>{renderInline(para)}</p>
                    ))}
                  {(section.steps ?? []).length > 0 ? (
                    <ol className="step-strip">
                      {(section.steps ?? []).map((step, index) => (
                        <li key={step.title} className="step-card">
                          <span className="step-num" aria-hidden="true">
                            {index + 1}
                          </span>
                          <h3>{step.title}</h3>
                          <p>{renderInline(step.body)}</p>
                        </li>
                      ))}
                    </ol>
                  ) : null}
                  {(section.items ?? []).map((item) => (
                    <Fragment key={item.title}>
                      <h3>{item.title}</h3>
                      <p>{renderInline(item.body)}</p>
                    </Fragment>
                  ))}
                </section>
              ))}
            </article>
            <FaqList items={c.faq ?? []} heading={faqHeading} id="faq" />
            <section className="section section-tight closing-section" aria-label="Back to the tool">
              <div className="container closing-inner">
                <p className="closing-line">Mark the text, run the fill, keep the picture.</p>
                <a className="quiet-link" href="/">
                  Remove text from an image
                </a>
              </div>
            </section>
          </div>
        </section>
      </main>
      <SiteFooter config={siteConfig} strings={strings} />
    </>
  );
}
