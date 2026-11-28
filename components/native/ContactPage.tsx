import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import siteConfig from "@/lib/site-config.json";
import contentJson from "@/content/contact.json";
import { renderInline } from "@/lib/inline";
import ContactForm from "./contact/ContactForm";

const strings = uiStringsFor(siteConfig.language ?? "en");

type ContactSection = { id: string; title: string; body: string };
type ContactContent = { h1?: string; heroText?: string; sections?: ContactSection[] };

// The contact page: the form is the protagonist and sits where the eye lands,
// with each kind of message's guidance beside it in the copy's own order.
export default function ContactPage({ content }: { content?: unknown }) {
  const c = (content ?? contentJson) as ContactContent;
  const sections = c.sections ?? [];
  const intro = sections[0];
  const guidance = sections.slice(1);
  return (
    <>
      <SiteHeader config={siteConfig} strings={strings} />
      <main id="main" className="site-main">
        <div className="page-hero">
          <div className="container">
            <h1>{c.h1 ?? "Contact"}</h1>
            {c.heroText ? <p className="lede">{c.heroText}</p> : null}
          </div>
        </div>
        <section className="section-tight">
          <div className="container">
            {intro ? (
              <div className="section-head">
                <h2>{intro.title}</h2>
                <p className="section-lede">{renderInline(intro.body)}</p>
              </div>
            ) : null}
            <div className="contact-split">
              <ContactForm strings={strings} />
              <aside className="contact-aside">
                {guidance.map((section) => (
                  <div className="panel" key={section.id}>
                    <h3>{section.title}</h3>
                    <p>{renderInline(section.body)}</p>
                  </div>
                ))}
              </aside>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter config={siteConfig} strings={strings} />
    </>
  );
}
