import { Fragment } from "react";

import { imageDerivatives } from "@/lib/images";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import siteConfig from "@/lib/site-config.json";
import contentJson from "@/content/how-to-remove-watermark-from-photo.json";
import { renderInline } from "@/lib/inline";
import { FaqList } from "./shared/Faq";

// The task guide ("How to Remove a Watermark from a Photo"): the copy
// agent's frozen words in content/how-to-remove-watermark-from-photo.json,
// rendered in the site's document family — the same header, footer, page
// hero, on-this-page line, prose column and FAQ list /how-it-works/ and
// /refund-policy/ use. No tool, no sign-in, no price: this page is content.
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

function GuideFigure() {
  const alt =
    "Before and after: a desk photo with a corner watermark mark, and the same photo after the brush-and-fill removal";
  const src = "/images/guide-before-after.jpg";
  const derived = imageDerivatives(src);
  return (
    <picture>
      {(derived?.sources ?? []).map((source) => (
        <source key={source.type} type={source.type} srcSet={source.srcSet} />
      ))}
      <img src={src} width={720} height={574} alt={alt} loading="lazy" />
    </picture>
  );
}

export default function HowToRemoveWatermarkPage({ content }: { content?: unknown }) { // authored native page
  const c = (content ?? contentJson) as GuideContent;
  const sections = c.sections ?? [];
  const ctas = c.ctas ?? [];
  return (
    <>
      <SiteHeader config={siteConfig} strings={strings} />
      <main id="main" className="site-main">
        <div className="page-hero">
          <div className="container">
            <h1>{c.h1 ?? "How to Remove a Watermark from a Photo"}</h1>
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
                    <a href="#faq">{c.faqHeading ?? strings.faqHeading}</a>
                  </li>
                </ul>
              </nav>
            )}
            <article className="prose reading">
              {sections.map((section) => (
                <section key={section.id} id={section.id}>
                  <h2>{section.title}</h2>
                  {(section.body ?? "")
                    .split(/\n{2,}/)
                    .filter((para) => para.trim().length > 0)
                    .map((para, index) => (
                      <p key={index}>{renderInline(para)}</p>
                    ))}
                  {(section.items ?? []).map((item) => (
                    <Fragment key={item.title}>
                      <h3>{item.title}</h3>
                      <p>{renderInline(item.body)}</p>
                    </Fragment>
                  ))}
                  {(section.steps ?? []).length > 0 && (
                    <ol className="step-strip">
                      {section.steps!.map((step, index) => (
                        <li key={step.title} className="step-card">
                          <span className="step-num" aria-hidden="true">
                            {index + 1}
                          </span>
                          <h3>{step.title}</h3>
                          <p>{renderInline(step.body)}</p>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
              ))}
            </article>
            <figure className="guide-figure">
              <GuideFigure />
              <figcaption>
                A worked example from the tool: the mark above (before), and the same photo after the fill (after). Photo: Jarosław Ceborski (CC0) via Wikimedia Commons. Demo mark added by this site.
              </figcaption>
            </figure>
            <FaqList
              items={c.faq ?? []}
              heading={c.faqHeading ?? strings.faqHeading}
              id="faq"
            />
          </div>
        </section>
      </main>
      <SiteFooter config={siteConfig} strings={strings} />
    </>
  );
}
