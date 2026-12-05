"use client";

import { useRef, type ReactNode } from "react";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import WatermarkTool, { type ToolSample, type WatermarkToolHandle } from "./WatermarkTool";
import SampleTiles, { SampleTileButtons } from "./SampleTiles";
import PlannedPhoto from "./shared/PlannedPhoto";
import { imageDerivatives } from "@/lib/images";
import siteConfig from "@/lib/site-config.json";
import home from "@/content/home.json";
import samplesManifest from "@/lib/samples.json";

type Step = { title: string; body: string };
type Section = {
  id: string;
  title: string;
  body?: string | string[];
  steps?: Step[];
  items?: Step[];
};
type FaqItem = { question: string; answer: string };
type SampleEntry = {
  id: string;
  src: string;
  width: number;
  height: number;
  titleKey: string;
  altKey: string;
  labelKey: string;
  credit: string;
  sourceUrl: string;
};

const strings = uiStringsFor(siteConfig.language ?? "en");
const s = strings as unknown as Record<string, string>;

const sections = ((home as unknown as { sections?: Section[] }).sections ?? []);
const faq = ((home as unknown as { faq?: FaqItem[] }).faq ?? []);
const ctas = ((home as unknown as { ctas?: { label: string; href: string; primary?: boolean }[] }).ctas ?? []);
const closing = ((home as unknown as { closing?: { text: string; action: { label: string; href: string } } }).closing) ?? null;

/** Render "[text](href)" inline links inside a paragraph of approved copy. */
function inlineLinks(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  let key = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    parts.push(
      <a key={`link-${key++}`} href={match[2]}>
        {match[1]}
      </a>,
    );
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

function Paragraphs({ text }: { text: string | string[] | undefined }) {
  const paras = Array.isArray(text) ? text : typeof text === "string" ? text.split(/\n\n+/) : [];
  return (
    <>
      {paras.map((paragraph, i) => (
        <p key={i}>{inlineLinks(paragraph)}</p>
      ))}
    </>
  );
}

/** A wordless picture of the three steps: brush the mark, the fill rebuilds
 * those pixels from the photo around them, the rest stays untouched. */
/** The tool's own before/after on one of the licensed sample photos: the
 * demo caption mark (top) and the same corner after the on-device fill
 * rebuilt it (bottom; scripts/make-after.cjs produced this file). */
function ProofPair() {
  const after = imageDerivatives("/images/made-clean-desk-corner.jpg");
  return (
    <figure className="proof-pair">
      <div className="proof-cells">
        <img
          src="/samples/sample-desk-corner.jpg"
          alt="Before: the sample living-room photo, with a small translucent corner mark in the top-left corner"
          width={1600}
          height={1068}
          loading="lazy"
        />
        <picture>
          {(after?.sources ?? []).map((source) => (
            <source
              key={source.type}
              type={source.type}
              srcSet={source.srcSet}
              sizes="(min-width: 1180px) 280px, calc(100vw - 48px)"
            />
          ))}
          <img
            src="/images/made-clean-desk-corner.jpg"
            alt="After: the same top-left corner after the tool's fill rebuilt the pixels: the caption mark is gone"
            width={1600}
            height={1068}
            loading="lazy"
          />
        </picture>
      </div>
      <figcaption>
        A demo caption mark added to this licensed sample photo (left), and the same corner after the tool on this page rebuilt those pixels (right).
      </figcaption>
    </figure>
  );
}

/** The privacy section's anchor: the whole job drawn inside one browser tab,
 * with the one connection it never makes crossed out. Drawn in code because
 * the point is the boundary, not the pixels. */
export default function HomePage() {
  const toolRef = useRef<WatermarkToolHandle | null>(null);
  const samples: ToolSample[] = (
    ((samplesManifest as unknown as { samples?: SampleEntry[] }).samples) ?? []
  ).map((entry) => ({
    id: entry.id,
    src: entry.src,
    w: entry.width,
    h: entry.height,
    label: s[entry.labelKey] ?? "",
    title: s[entry.titleKey] ?? "",
    alt: s[entry.altKey] ?? "",
    credit: entry.credit,
    sourceUrl: entry.sourceUrl,
  }));

  const faqSection = sections.find((sec) => sec.id === "faq");
  const faqTitle = faqSection?.title ?? s.faqHeading;
  const faqBody = faqSection?.body;
  const faqItems = faqSection?.items ?? faq;

  // The lead's first sentence sits under the headline, directly above the
  // tool; the rest of the lead waits below it with the actions.
  const leadSentences = home.heroText.split(/(?<=\.)\s+/);
  const heroLead = leadSentences[0] ?? home.heroText;
  const heroRest = leadSentences.slice(1).join(" ");

  return (
    <>
      <SiteHeader config={siteConfig} currentPath="/" strings={strings} />
      <main id="main" className="site-main page-left">
        <div className="bench">
          <div className="container bench-grid">
            <div className="bench-head">
              <h1 className="bench-h1">{home.h1}</h1>
              <p className="lede bench-lede">{heroLead}</p>
            </div>
            <div className="bench-tool">
              <WatermarkTool
                ref={toolRef}
                strings={strings}
                side={<SampleTileButtons samples={samples} toolRef={toolRef} />}
              />
            </div>
            <SampleTiles
              samples={samples}
              heading={s.samplesHeading}
              intro={s.samplesIntro}
            />
            <div className="bench-foot">
              {heroRest ? <p className="lede bench-lede">{heroRest}</p> : null}
              <div className="hero-ctas">
                {ctas.map((cta) => (
                  <a key={cta.href} className="quiet-link" href={cta.href}>
                    {cta.label}
                  </a>
                ))}
              </div>
            </div>
            <PlannedPhoto
              src="/images/hero-reveal-bench.png"
              alt="Hands sorting printed photographs over a light table in a dim room"
              caption="Photographs on a light table, the bench where marks are found and taken out."
              ratio="3 / 1"
              className="bench-photo"
              priority
            />
          </div>
        </div>

        {sections
          .filter((sec) => sec.id !== "faq")
          .map((sec) => {
            if (sec.id === "how-it-works") {
              return (
                <section id={sec.id} key={sec.id} className="section" aria-labelledby={`sec-${sec.id}`}>
                  <div className="container">
                    <div className="section-head">
                      <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
                      {typeof sec.body === "string" ? <p className="section-lede">{sec.body}</p> : null}
                    </div>
                    <div className="split">
                      <div>
                        <div className="steps-grid steps-stack">
                          <ol>
                            {(sec.steps ?? []).map((step) => (
                              <li className="step-card" key={step.title}>
                                                                <h3>{step.title}</h3>
                                <p>{inlineLinks(step.body)}</p>
                              </li>
                            ))}
                          </ol>
                        </div>
                      </div>
                      <div className="media-col">
                        <PlannedPhoto
                          src="/images/section-date-stamp.png"
                          alt="A compact camera and printed photographs on a desk"
                          caption="A compact camera and printed photographs on a desk."
                          ratio="3 / 2"
                          sizes="(min-width: 1180px) 453px, calc(100vw - 48px)"
                        />
                      </div>
                    </div>
                  </div>
                </section>
              );
            }
            if (sec.id === "tips") {
              return (
                <section id={sec.id} key={sec.id} className="section" aria-labelledby={`sec-${sec.id}`}>
                  <div className="container">
                    <div className="section-head">
                      <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
                      {typeof sec.body === "string" ? <p className="section-lede">{sec.body}</p> : null}
                    </div>
                    <div className="panel-grid">
                      {(sec.items ?? []).map((item) => (
                        <div className="panel" key={item.title}>
                          <h3>{item.title}</h3>
                          <p>{inlineLinks(item.body)}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              );
            }
            if (sec.id === "what-you-can-remove") {
              return (
                <section id={sec.id} key={sec.id} className="section" aria-labelledby={`sec-${sec.id}`}>
                  <div className="container">
                    <div className="section-head">
                      <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
                      {typeof sec.body === "string" ? <p className="section-lede">{sec.body}</p> : null}
                    </div>
                    <div className="remove-split">
                      <div className="remove-grid">
                        {(sec.items ?? []).map((item) => (
                          <div className="remove-item" key={item.title}>
                            <h3>{item.title}</h3>
                            <p>{inlineLinks(item.body)}</p>
                          </div>
                        ))}
                      </div>
                      <div className="media-col">
                        <PlannedPhoto
                          src="/images/section-product-shots.png"
                          alt="Product shots of handmade goods laid out on a wooden table"
                          caption="Product shots of handmade goods laid out on a wooden table."
                          ratio="16 / 9"
                          sizes="(min-width: 1180px) 560px, calc(100vw - 48px)"
                        />
                      </div>
                    </div>
                    <div className="proof-row">
                      <ProofPair />
                    </div>
                  </div>
                </section>
              );
            }
            if (sec.id === "privacy") {
              return (
                <section id={sec.id} key={sec.id} className="section section-band" aria-labelledby={`sec-${sec.id}`}>
                  <div className="container">
                    <div className="privacy-split">
                      <div className="prose">
                        <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
                        <Paragraphs text={sec.body} />
                      </div>
                      <div className="media-col">
                        <PlannedPhoto
                          src="/images/section-privacy-laptop.png"
                          alt="A person editing photos on a laptop at a home desk in daylight"
                          caption="A person editing photos on a laptop at a home desk in daylight."
                          ratio="4 / 3"
                          sizes="(min-width: 1180px) 453px, calc(100vw - 48px)"
                        />
                      </div>
                    </div>
                  </div>
                </section>
              );
            }
            return null;
          })}

        <section className="section section-tight" id="faq" aria-labelledby="faq-heading">
          <div className="container">
            <div className="section-head">
              <h2 id="faq-heading">{faqTitle}</h2>
              {typeof faqBody === "string" ? <p className="section-lede">{faqBody}</p> : null}
            </div>
            <div className="faq-list">
              {faqItems.map((item) => (
                <details key={item.question} className="faq-item">
                  <summary>{item.question}</summary>
                  <div className="faq-answer">
                    <p>{inlineLinks(item.answer)}</p>
                  </div>
                </details>
              ))}
            </div>
          </div>
        </section>

        {closing ? (
          <section className="section section-tight closing-section" aria-label="Back to the tool">
            <div className="container closing-inner">
              <p className="closing-line">{closing.text}</p>
              <a className="quiet-link" href={closing.action.href}>
                {closing.action.label}
              </a>
            </div>
          </section>
        ) : null}
      </main>
      <SiteFooter config={siteConfig} strings={strings} />
    </>
  );
}
