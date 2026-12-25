import { useEffect, useState } from 'react';
import { heroPhoto, photoUrl } from '../../shared/photos';
import { Collection } from './collection';
import { copy, type Language } from './content';
import { Craft } from './craft';

const email = 'stylist@gmgseta.com';

function Header({
  language,
  onChange,
}: {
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
        <a href="#creazioni">{c.navCollection}</a>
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
  language,
  onChange,
}: {
  language: Language;
  onChange: (language: Language) => void;
}) {
  const c = copy[language];
  useEffect(() => {
    document.documentElement.lang = language;
    document.title = c.title;
  }, [language, c.title]);
  return (
    <>
      <Header language={language} onChange={onChange} />
      <main>
        <section className="hero" aria-labelledby="hero-title">
          <figure className="hero-visual">
            <img
              src={photoUrl(heroPhoto)}
              alt={c.heroAlt}
              fetchPriority="high"
              width="1772"
              height="1772"
            />
            <figcaption>
              <span>VINTAGE LAKE COMO</span>
              <span>{c.heroImageLabel}</span>
            </figcaption>
          </figure>
          <div className="hero-content">
            <p className="eyebrow">{c.heroEyebrow}</p>
            <h1 id="hero-title">
              {c.heroTitle[0]}
              <br /> <em>{c.heroTitle[1]}</em>
            </h1>
            <p className="hero-description">
              {c.heroDescription[0]}
              <br /> {c.heroDescription[1]}
            </p>
            <a className="text-link" href="#dettagli">
              <span>{c.heroCta}</span>
              <span aria-hidden="true">↘</span>
            </a>
          </div>
        </section>
        <section className="manifesto">
          <p className="eyebrow">{c.manifestoEyebrow}</p>
          <h2>
            {c.manifestoTitle[0]}
            <br /> <em>{c.manifestoTitle[1]}</em>
          </h2>
          <p className="manifesto-copy">
            {c.manifestoCopy[0]}
            <br /> {c.manifestoCopy[1]}
          </p>
          <a className="down-mark" href="#dettagli" aria-label={c.exploreDetails}>
            ↓
          </a>
        </section>
        <Craft c={c} />
        <Collection language={language} />
        <section className="bespoke" id="su-misura" aria-labelledby="bespoke-title">
          <div className="bespoke-copy">
            <div className="bespoke-heading">
              <p className="eyebrow">{c.bespokeEyebrow}</p>
              <h2 id="bespoke-title">
                {c.bespokeTitle[0]}
                <br /> <em>{c.bespokeTitle[1]}</em>
              </h2>
            </div>
            <div className="bespoke-message">
              <p>{c.bespokeCopy}</p>
              <a className="text-link" href={`mailto:${email}`}>
                <span>{c.bespokeCta}</span>
                <span aria-hidden="true">↗</span>
              </a>
              <span className="bespoke-signature">GMG SETA / COMO</span>
            </div>
          </div>
        </section>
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
