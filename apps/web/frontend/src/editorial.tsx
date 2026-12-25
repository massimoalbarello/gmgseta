import { useState } from 'react';
import { copy, type Language } from '../../shared/content';
import type { Picture } from '../../shared/homepage';
import { photoUrl } from '../../shared/photos';
import { groupPictures } from './scarves';

type Props = { language: Language; pictures: Picture[] };
export function Studio({ language, pictures }: Props) {
  if (!pictures.length) {
    return null;
  }
  return (
    <div className="studio">
      {pictures.map((p) => (
        <figure key={p.photo}>
          <img loading="lazy" src={photoUrl(p.photo)} alt={p.title[language]} />
          <figcaption>
            <h3>{p.title[language]}</h3>
            <p>{p.text[language]}</p>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

function Project({ pictures, language }: Props) {
  const [index, setIndex] = useState(0);
  const selected = pictures[index]!;
  return (
    <article className="project" aria-label={pictures[0]!.title[language]}>
      <div className="project-steps">
        <p className="eyebrow">{copy[language].projectSteps}</p>
        {/* biome-ignore lint/complexity/useMaxParams: map supplies the display index. */}
        {pictures.map((p, i) => (
          <div key={p.photo}>
            {pictures.length > 1 ? (
              <button type="button" aria-pressed={i === index} onClick={() => setIndex(i)}>
                <span>{String(i + 1).padStart(2, '0')}</span>
                {p.title[language]}
              </button>
            ) : (
              <h3>{p.title[language]}</h3>
            )}
            {index === i && <p className="step-copy">{p.text[language]}</p>}
          </div>
        ))}
      </div>
      <div className="project-image" aria-live="polite">
        <img
          key={selected.photo}
          loading="lazy"
          src={photoUrl(selected.photo)}
          alt={selected.title[language]}
        />
      </div>
    </article>
  );
}

export function Projects({ pictures, language }: Props) {
  return groupPictures(pictures).map((group) => (
    <Project key={group.cover.photo} pictures={group.pictures} language={language} />
  ));
}

export function Boutique({ pictures, language }: Props) {
  const c = copy[language];
  if (!pictures.length) {
    return null;
  }
  return (
    <section id="boutique" className="boutique" aria-label={c.boutique}>
      {pictures.map((p) => (
        <figure key={p.photo}>
          <img loading="lazy" src={photoUrl(p.photo)} alt={p.title[language]} />
          <figcaption>
            <p className="eyebrow">{c.boutique} · INTRECCI</p>
            <h2>{p.title[language]}</h2>
            <p>{p.text[language]}</p>
            <a
              className="text-link"
              href="https://goo.gl/maps/CcgByyv2oq1sbfkw7"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>{c.directions}</span>
              <span aria-hidden="true">↗</span>
            </a>
          </figcaption>
        </figure>
      ))}
    </section>
  );
}
