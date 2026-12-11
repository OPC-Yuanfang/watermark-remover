import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import contactJson from "@/content/contact.json";
import siteConfig from "@/lib/site-config.json";
import ContactForm from "./contact/ContactForm";
import { inlineLinks } from "@/lib/rich-text";

type ContactItem = string | { title: string; body: string };
type ContactSection = {
  id: string;
  title?: string;
  body?: string;
  items?: ContactItem[];
};
type ContactCta = { label: string; href: string; primary?: boolean };
type ContactContent = {
  h1?: string;
  heroText?: string;
  ctas?: ContactCta[];
  sections?: ContactSection[];
};

const content = contactJson as ContactContent;
const strings = uiStringsFor("en");

export default function ContactPage() { // authored native page
  const sections = content.sections ?? [];
  const intro = sections[0];
  const guidance = sections.slice(1);

  return (
    <>
      <SiteHeader config={siteConfig} currentPath="/contact/" strings={strings} />
      <main id="main" className="site-main page-left">
        <div className="page-hero">
          <div className="container">
            <h1>{content.h1 ?? "Contact"}</h1>
            {content.heroText ? <p className="lede">{inlineLinks(content.heroText)}</p> : null}
            {content.ctas?.length ? (
              <div className="hero-ctas">
                {content.ctas.map((cta) => (
                  <a
                    key={cta.label}
                    href={cta.href}
                    className={cta.primary ? "btn btn-primary" : "btn btn-ghost"}
                  >
                    {cta.label}
                  </a>
                ))}
              </div>
            ) : null}
          </div>
        </div>
        <section className="section section-tight">
          <div className="container">
            <article>
              {intro ? (
                <section id={intro.id} className="section-head">
                  <h2>{intro.title}</h2>
                  {intro.body ? <p className="section-lede">{inlineLinks(intro.body)}</p> : null}
                  {intro.items?.length ? (
                    <ul className="contact-topics">
                      {intro.items.map((item) =>
                        typeof item === "string" ? (
                          <li key={item}>{inlineLinks(item)}</li>
                        ) : (
                          <li key={item.title}>
                            <strong>{item.title}</strong> — {inlineLinks(item.body)}
                          </li>
                        ),
                      )}
                    </ul>
                  ) : null}
                </section>
              ) : null}
              <div className="contact-split">
                <ContactForm strings={strings} />
                <aside className="contact-aside">
                  {guidance.map((section) => (
                    <section id={section.id} key={section.id} className="panel">
                      <h3>{section.title}</h3>
                      {section.body ? <p>{inlineLinks(section.body)}</p> : null}
                      {section.items?.length ? (
                        <ul>
                          {section.items.map((item) =>
                            typeof item === "string" ? (
                              <li key={item}>{inlineLinks(item)}</li>
                            ) : (
                              <li key={item.title}>
                                <strong>{item.title}</strong> {inlineLinks(item.body)}
                              </li>
                            ),
                          )}
                        </ul>
                      ) : null}
                    </section>
                  ))}
                </aside>
              </div>
            </article>
          </div>
        </section>
      </main>
      <SiteFooter config={siteConfig} strings={strings} />
    </>
  );
}
