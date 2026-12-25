import { useEffect, useRef, useState } from 'react';
import { copy, type Language } from '../../shared/content';
import type { Homepage, Picture } from '../../shared/homepage';
import { heroPhoto, photoUrl } from '../../shared/photos';
import { Collection } from './collection';
import { Craft } from './craft';
import { Boutique, Projects, Studio } from './editorial';

const email = 'stylist@gmgseta.com';

function Header({
  hasCollection,
  hasBoutique,
  language,
  onChange,
}: {
  hasCollection: boolean;
  hasBoutique: boolean;
  language: Language;
  onChange: (language: Language) => void;
}) {
  const c = copy[language];
  return (
    <header id="top" className="site-header">
      <a className="brand" href="#top" aria-label="GMG Seta home">
        GMG SETA<span>COMO · ITALIA</span>
      </a>
      <nav className="section-links" aria-label={c.mainNav}>
        <div>
          <a href="#su-misura">{c.navBespoke}</a>
          <a href="#dettagli">{c.navCraft}</a>
          {hasCollection && <a href="#creazioni">{c.navCollection}</a>}
        </div>
        <div>
          {hasBoutique && <a href="#boutique">{c.navBoutique}</a>}
          <a href="#contatti">{c.navContact}</a>
        </div>
      </nav>
      <fieldset className="languages" aria-label="Lingua / Language">
        <button
          type="button"
          lang="it"
          aria-pressed={language === 'it'}
          onClick={() => onChange('it')}
        >
          IT
        </button>
        <span>/</span>
        <button
          type="button"
          lang="en"
          aria-pressed={language === 'en'}
          onClick={() => onChange('en')}
        >
          EN
        </button>
      </fieldset>
    </header>
  );
}

// Curves share two crossing points to suggest the warp of a folded textile.
const threads = Array.from(
  { length: 19 },
  // biome-ignore lint/complexity/useMaxParams: Array.from provides the strand index.
  (_, i) =>
    // biome-ignore lint/style/noMagicNumbers: SVG control points in the thread illustration.
    `M-8 ${30 + i * 4} C 166 ${206 - i * 7}, 258 ${-38 + i * 5}, 411 91 S 690 ${173 - i * 6}, 851 ${136 + i * 2}`,
);

function Threads() {
  return (
    <svg
      className="threads"
      aria-hidden="true"
      viewBox="0 0 840 190"
      fill="none"
      stroke="currentColor"
      strokeWidth="0.6"
    >
      {threads.map((d) => (
        <path d={d} key={d} />
      ))}
    </svg>
  );
}

function Cover({ picture, language }: { picture: Picture; language: Language }) {
  const c = copy[language];
  const src = photoUrl(picture.photo);
  const title = picture.title[language];
  const alt = picture.photo === heroPhoto ? c.heroAlt : title;
  const dialog = useRef<HTMLDialogElement>(null);
  const [expanded, setExpanded] = useState(false);
  return (
    <>
      <figure className="hero-visual">
        <img src={src} alt={alt} fetchPriority="high" width="1772" height="1772" />
        <button
          type="button"
          className="expand-cover"
          aria-label={c.expandCover}
          aria-haspopup="dialog"
          onClick={() => {
            setExpanded(true);
            dialog.current?.showModal();
          }}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
          >
            <path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6" />
          </svg>
        </button>
        <figcaption>
          <span>{title}</span>
          <span>{picture.text[language]}</span>
        </figcaption>
      </figure>
      <dialog
        ref={dialog}
        className="cover-view"
        aria-label={title}
        onClose={() => setExpanded(false)}
        closedby="any"
      >
        {expanded && <img src={src} alt={alt} />}
        <button
          type="button"
          className="dialog-close"
          aria-label={c.close}
          onClick={() => dialog.current?.close()}
        >
          ×
        </button>
      </dialog>
    </>
  );
}

export function Site({
  homepage,
  language,
  onChange,
}: {
  homepage: Homepage;
  language: Language;
  onChange: (language: Language) => void;
}) {
  const c = copy[language];
  const hero = homepage.introductions.hero?.[language];
  const studio = homepage.introductions.craft?.[language];
  const bespoke = homepage.introductions.bespoke?.[language];
  const scarves = homepage.gallery.filter((p) => p.role !== 'boutique');
  const boutique = homepage.gallery.filter((p) => p.role === 'boutique');
  useEffect(() => {
    document.documentElement.lang = language;
    document.title = c.title;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute('content', hero?.text ?? c.heroDescription);
  }, [language, c.title, c.heroDescription, hero?.text]);
  return (
    <>
      <Header
        hasCollection={scarves.length > 0}
        hasBoutique={boutique.length > 0}
        language={language}
        onChange={onChange}
      />
      <main>
        <section className="hero" aria-labelledby="hero-title">
          {homepage.hero && <Cover picture={homepage.hero} language={language} />}
          <div className="hero-content">
            <p className="eyebrow">{c.heroEyebrow}</p>
            <h1 id="hero-title">
              {hero?.title ?? (
                <>
                  {c.heroTitle[0]}
                  <br /> <em>{c.heroTitle[1]}</em>
                </>
              )}
            </h1>
            <p className="hero-description">{hero?.text ?? c.heroDescription}</p>
            <div className="hero-actions">
              <a className="text-link" href="#su-misura">
                <span>{c.heroCta}</span>
                <span aria-hidden="true">→</span>
              </a>
              {scarves.length > 0 && (
                <a className="text-link" href="#creazioni">
                  <span>{c.collectionCta}</span>
                  <span aria-hidden="true">→</span>
                </a>
              )}
            </div>
          </div>
        </section>
        <section className="bespoke" id="su-misura" aria-labelledby="bespoke-title">
          <div className="bespoke-copy">
            <div className="bespoke-heading">
              <p className="eyebrow">{c.bespokeEyebrow}</p>
              <h2 id="bespoke-title">
                {bespoke?.title ?? (
                  <>
                    {c.bespokeTitle[0]}
                    <br /> <em>{c.bespokeTitle[1]}</em>
                  </>
                )}
              </h2>
            </div>
            <div className="bespoke-message">
              <p>{bespoke?.text ?? c.bespokeCopy}</p>
              <a className="text-link" href={`mailto:${email}`}>
                <span>{c.bespokeCta}</span>
                <span aria-hidden="true">↗</span>
              </a>
            </div>
          </div>
          <Projects language={language} pictures={homepage.bespoke} />
        </section>
        <section className="atelier" id="dettagli" aria-labelledby="atelier-title">
          <div className="atelier-story">
            <div className="manifesto">
              <p className="eyebrow">{c.manifestoEyebrow}</p>
              <h2 id="atelier-title">
                {studio?.title ?? (
                  <>
                    {c.manifestoTitle[0]} <em>{c.manifestoTitle[1]}</em>
                  </>
                )}
              </h2>
              <p className="manifesto-copy">{studio?.text ?? c.manifestoCopy}</p>
            </div>
            <Studio
              language={language}
              pictures={homepage.craft.filter((p) => p.role === 'studio')}
            />
          </div>
          <Craft language={language} pictures={homepage.craft.filter((p) => p.role !== 'studio')} />
        </section>

        <Collection
          language={language}
          pictures={scarves}
          intro={homepage.introductions.gallery?.[language]}
        />
        <Boutique language={language} pictures={boutique} />
      </main>
      <footer id="contatti">
        <Threads />
        <div className="footer-top">
          <a className="brand" href="#top" aria-label={c.backTop}>
            GMG SETA<span>COMO · ITALIA</span>
          </a>
          <address>
            <p className="eyebrow">{c.navContact}</p>
            <a href={`mailto:${email}`}>{email}</a>
            <a href="tel:+39031921270">+39 031 921270</a>
          </address>
          <address>
            <p className="eyebrow">{c.boutique}</p>
            Via della Chiesa 38
            <br />
            22070 Cassina Rizzardi · Como
          </address>
          <a className="back-top" href="#top" aria-label={c.backTop}>
            ↑
          </a>
        </div>
        <div className="footer-bottom">
          <span>{c.footerConcept}</span>
          <p>{c.footerPhrase}</p>
        </div>
      </footer>
    </>
  );
}
