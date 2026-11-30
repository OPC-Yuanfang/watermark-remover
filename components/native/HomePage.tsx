"use client";

import { useRef, type ReactNode } from "react";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import WatermarkTool, { type ToolSample, type WatermarkToolHandle } from "./WatermarkTool";
import SampleTiles from "./SampleTiles";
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
};

const strings = uiStringsFor(siteConfig.language ?? "en");
const s = strings as unknown as Record<string, string>;

const sections = ((home as unknown as { sections?: Section[] }).sections ?? []);
const faq = ((home as unknown as { faq?: FaqItem[] }).faq ?? []);
const ctas = ((home as unknown as { ctas?: { label: string; href: string; primary?: boolean }[] }).ctas ?? []);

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
function ProcessDiagram() {
  return (
    <figure className="diagram-figure">
      <svg viewBox="0 0 480 656" role="img" aria-hidden="true" focusable="false">
        <defs>
          <pattern id="mask-hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="9" stroke="#d12d5c" strokeWidth="3.4" opacity="0.4" />
          </pattern>
        </defs>
        <rect x="10" y="10" width="460" height="180" rx="12" fill="#ffffff" />
        <rect x="10" y="238" width="460" height="180" rx="12" fill="#ffffff" />
        <rect x="10" y="466" width="460" height="180" rx="12" fill="#ffffff" />
        <g>
          <rect x="30" y="38" width="420" height="124" rx="6" fill="#dfe7e3" />
          <path d="M30 118 L92 78 L138 108 L210 66 L284 104 L450 56 L450 162 L30 162 Z" fill="#a7bbb1" />
          <circle cx="392" cy="72" r="16" fill="#eef2f0" />
          <path d="M64 96 q26 28 62 12" fill="none" stroke="#d12d5c" strokeWidth="10" strokeLinecap="round" opacity="0.82" />
          <ellipse cx="98" cy="104" rx="62" ry="30" fill="none" stroke="#d12d5c" strokeWidth="2" strokeDasharray="6 6" opacity="0.85" />
          <circle cx="128" cy="108" r="6" fill="#d12d5c" />
        </g>
        <path d="M240 200 v26 m-9 -9 l9 9 l9 -9" fill="none" stroke="#8a968f" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <g>
          <rect x="30" y="266" width="420" height="124" rx="6" fill="#dfe7e3" />
          <path d="M30 346 L92 306 L138 336 L210 294 L284 332 L450 284 L450 390 L30 390 Z" fill="#a7bbb1" />
          <circle cx="392" cy="300" r="16" fill="#eef2f0" />
          <rect x="52" y="296" width="150" height="52" rx="10" fill="url(#mask-hatch)" stroke="#d12d5c" strokeWidth="2" strokeDasharray="6 6" opacity="0.95" />
        </g>
        <path d="M240 428 v26 m-9 -9 l9 9 l9 -9" fill="none" stroke="#8a968f" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        <g>
          <rect x="30" y="494" width="420" height="124" rx="6" fill="#e6ece8" />
          <path d="M30 574 L92 534 L138 564 L210 522 L284 560 L450 512 L450 618 L30 618 Z" fill="#aec2b8" />
          <circle cx="392" cy="528" r="16" fill="#f3f6f4" />
        </g>
      </svg>
      <figcaption>
        Brush over a mark (top); the fill rebuilds exactly the brushed pixels from the photo around them (middle); the rest of the photo stays untouched (bottom).
      </figcaption>
    </figure>
  );
}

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
          alt="Before: the sample photo of a woman packing orders, with a translucent caption mark across the top-left corner"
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
              sizes="(min-width: 1180px) 453px, calc(100vw - 48px)"
            />
          ))}
          <img
            src="/images/made-clean-desk-corner.jpg"
            alt="After: the same top-left corner after the tool's fill rebuilt the pixels — the caption mark is gone"
            width={1600}
            height={1068}
            loading="lazy"
          />
        </picture>
      </div>
      <figcaption>
        A demo caption mark added to this licensed sample photo (top), and the same corner after the tool on this page rebuilt those pixels (bottom).
      </figcaption>
    </figure>
  );
}

/** The privacy section's anchor: the whole job drawn inside one browser tab,
 * with the one connection it never makes crossed out. Drawn in code because
 * the point is the boundary, not the pixels. */
function PrivacyFigure() {
  return (
    <figure className="diagram-figure">
      <svg viewBox="0 0 480 340" role="img" aria-hidden="true" focusable="false">
        <rect x="14" y="14" width="452" height="236" rx="14" fill="#ffffff" />
        <circle cx="40" cy="40" r="6" fill="#c9d4cf" />
        <circle cx="60" cy="40" r="6" fill="#c9d4cf" />
        <circle cx="80" cy="40" r="6" fill="#c9d4cf" />
        <rect x="104" y="30" width="240" height="20" rx="10" fill="#eef2f0" />
        <rect x="118" y="37" width="10" height="7" rx="1.5" fill="#8a968f" />
        <path d="M120 37 v-3 a3 3 0 0 1 6 0 v3" fill="none" stroke="#8a968f" strokeWidth="2" />
        <rect x="38" y="74" width="196" height="130" rx="8" fill="#dfe7e3" />
        <path d="M38 168 L92 128 L138 158 L196 122 L234 150 L234 204 L38 204 Z" fill="#a7bbb1" />
        <circle cx="196" cy="104" r="13" fill="#eef2f0" />
        <path d="M66 138 q20 22 48 10" fill="none" stroke="#d12d5c" strokeWidth="9" strokeLinecap="round" opacity="0.82" />
        <path d="M252 139 h32 m-9 -9 l9 9 l-9 9" fill="none" stroke="#8a968f" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="306" y="74" width="140" height="130" rx="8" fill="#dfe7e3" />
        <path d="M306 160 L350 128 L390 154 L446 120 L446 204 L306 204 Z" fill="#a7bbb1" />
        <circle cx="420" cy="102" r="12" fill="#f3f6f4" />
        <rect x="14" y="14" width="452" height="236" rx="14" fill="none" stroke="#212831" strokeWidth="2" strokeDasharray="7 6" opacity="0.45" />
        <path d="M330 300 a16 16 0 0 1 2 -31 a20 20 0 0 1 38 -6 a14 14 0 0 1 16 14 a12 12 0 0 1 -4 23 Z" fill="#eef2f0" stroke="#8a968f" strokeWidth="2" />
        <path d="M316 306 L398 266" stroke="#d12d5c" strokeWidth="4.5" strokeLinecap="round" />
        <rect x="60" y="284" width="120" height="30" rx="8" fill="#e6ece8" />
        <rect x="70" y="292" width="14" height="14" rx="3" fill="#8a968f" />
        <path d="M92 296 h74 M92 303 h56" stroke="#8a968f" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      <figcaption>
        The whole job stays inside one browser tab: the photo is opened, brushed and exported on your device. The crossed-out cloud is the step this free tool never takes — nothing is sent to a server.
      </figcaption>
    </figure>
  );
}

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
  }));

  const faqTitle = sections.find((sec) => sec.id === "faq")?.title ?? s.faqHeading;
  const faqItems = sections.find((sec) => sec.id === "faq")?.items ?? faq;

  return (
    <>
      <SiteHeader config={siteConfig} currentPath="/" strings={strings} />
      <main id="main" className="site-main page-left">
        <div className="bench">
          <div className="container bench-grid">
            <h1 className="bench-h1">{home.h1}</h1>
            <div className="bench-tool">
              <WatermarkTool
                ref={toolRef}
                strings={strings}
                side={
                  <SampleTiles
                    samples={samples}
                    toolRef={toolRef}
                    heading={s.samplesHeading}
                    intro={s.samplesIntro}
                    loadLabel={s.sampleLoad}
                  />
                }
              />
            </div>
            <div className="bench-foot">
              <p className="lede bench-lede">{home.heroText}</p>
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
              caption="Photographs on a light table — the bench where marks are found and taken out."
              ratio="3 / 1"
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
                        <ProcessDiagram />
                      </div>
                    </div>
                  </div>
                </section>
              );
            }
            if (sec.id === "tips") {
              return (
                <section id={sec.id} key={sec.id} className="section section-band" aria-labelledby={`sec-${sec.id}`}>
                  <div className="container">
                    <div className="section-head">
                      <h2 id={`sec-${sec.id}`}>{sec.title}</h2>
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
                    </div>
                    <div className="split">
                      <div>
                        <div className="remove-grid">
                          {(sec.items ?? []).map((item) => (
                            <div className="remove-item" key={item.title}>
                              <h3>{item.title}</h3>
                              <p>{inlineLinks(item.body)}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="media-col">
                        <PlannedPhoto
                          src="/images/section-product-shots.png"
                          alt="Product shots of handmade goods laid out on a wooden table"
                          caption="Product shots of handmade goods laid out on a wooden table."
                          ratio="4 / 5"
                          sizes="(min-width: 1180px) 453px, calc(100vw - 48px)"
                        />
                        <ProofPair />
                      </div>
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
                        <PrivacyFigure />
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
      </main>
      <SiteFooter config={siteConfig} strings={strings} />
    </>
  );
}
