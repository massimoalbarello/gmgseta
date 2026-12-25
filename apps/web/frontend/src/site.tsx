import { useEffect, useState } from 'react';
import { copy, type Language } from '../../shared/content';
import type { Homepage } from '../../shared/homepage';
import { heroPhoto, photoUrl } from '../../shared/photos';
import { Collection } from './collection';
import { Craft } from './craft';
import { Boutique, Projects, Studio } from './editorial';

const email = 'stylist@gmgseta.com';

function Header({
  homepage,
  language,
  onChange,
}: {
  homepage: Homepage;
  language: Language;
  onChange: (language: Language) => void;
}) {
  const c = copy[language];
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const close = () => setOpen(false);
    window.addEventListener('hashchange', close);
    return () => window.removeEventListener('hashchange', close);
  }, []);
  return (
    <header id="top" className="site-header">
      <nav id="navigation" className={open ? 'nav-left open' : 'nav-left'} aria-label={c.mainNav}>
        <a href="#dettagli">{c.navCraft}</a>
        {homepage.gallery.length > 0 && <a href="#creazioni">{c.navCollection}</a>}
        <a className="mobile-bespoke" href="#su-misura">
          {c.navBespoke}
        </a>
      </nav>
      <a className="brand" href="#top" aria-label="GMG Seta home">
        GMG SETA<span>COMO · ITALIA</span>
      </a>
      <div className="nav-right">
        <a href="#su-misura">{c.navBespoke}</a>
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
        <button
          type="button"
          className="menu-toggle"
          aria-controls="navigation"
          aria-expanded={open}
          aria-label={open ? c.menuClose : c.menuOpen}
          onClick={() => setOpen(!open)}
        >
          Menu {open ? '−' : '+'}
        </button>
      </div>
    </header>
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
  }, [language, c.title]);
  return (
    <>
      <Header homepage={homepage} language={language} onChange={onChange} />
      <main>
        <section className="hero" aria-labelledby="hero-title">
          {homepage.hero && (
            <figure className="hero-visual">
              <img
                src={photoUrl(homepage.hero.photo)}
                alt={homepage.hero.photo === heroPhoto ? c.heroAlt : homepage.hero.title[language]}
                fetchPriority="high"
                width="1772"
                height="1772"
              />
              <figcaption>
                <span>{homepage.hero.title[language]}</span>
                <span>{homepage.hero.text[language]}</span>
              </figcaption>
            </figure>
          )}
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
                <span aria-hidden="true">↘</span>
              </a>
              {homepage.gallery.length > 0 && (
                <a className="text-link" href="#creazioni">
                  <span>{c.collectionCta}</span>
                  <span aria-hidden="true">↘</span>
                </a>
              )}
            </div>
          </div>
        </section>
        <section className="atelier" id="dettagli" aria-labelledby="atelier-title">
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
          <Craft language={language} pictures={homepage.craft.filter((p) => p.role !== 'studio')} />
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
        {homepage.gallery.length > 0 && (
          <div id="creazioni">
            <Collection
              language={language}
              pictures={scarves}
              intro={homepage.introductions.gallery?.[language]}
            />
            <Boutique language={language} pictures={boutique} />
          </div>
        )}
      </main>
      <footer>
        <div className="footer-top">
          <a className="footer-brand" href="#top">
            GMG SETA
          </a>
          <p>{c.footerPhrase}</p>
          <a href={`mailto:${email}`}>{email} ↗</a>
        </div>
        <div className="footer-bottom">
          <span>Via della Chiesa 38 · Cassina Rizzardi · Como</span>
          <a href="tel:+39031921270">+39 031 921270</a>
          <span>{c.footerConcept}</span>
        </div>
      </footer>
    </>
  );
}
