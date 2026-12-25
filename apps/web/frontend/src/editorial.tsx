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
          <div className="portrait" data-photo={p.photo}>
            <img loading="lazy" src={photoUrl(p.photo)} alt={p.title[language]} />
          </div>
          <figcaption>
            <h3>{p.title[language]}</h3>
            <p>{p.text[language]}</p>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

function ProjectStory({ pictures, language }: Props) {
  const [index, setIndex] = useState(0);
  const selected = pictures[index]!;
  return (
    <article className="project-story" aria-label={pictures[0]!.title[language]}>
      <div className="project-caption">
        <p className="eyebrow">{copy[language].projectSteps}</p>
        <div aria-live="polite">
          <h3>{selected.title[language]}</h3>
          <p>{selected.text[language]}</p>
        </div>
      </div>
      <div className="project-steps">
        {/* biome-ignore lint/complexity/useMaxParams: map supplies the display index. */}
        {pictures.map((p, i) => (
          <button
            type="button"
            key={p.photo}
            aria-pressed={i === index}
            aria-label={p.title[language]}
            onClick={() => setIndex(i)}
          >
            <span className="project-image" data-photo={p.photo}>
              <img loading="lazy" src={photoUrl(p.photo)} alt={p.title[language]} />
            </span>
            <span>{String(i + 1).padStart(2, '0')}</span>
          </button>
        ))}
      </div>
    </article>
  );
}

export function Projects({ pictures, language }: Props) {
  return groupPictures(pictures).map(({ cover, pictures: steps }) =>
    steps.length > 1 ? (
      <ProjectStory key={cover.photo} pictures={steps} language={language} />
    ) : (
      <figure className="project" key={cover.photo}>
        <div className="project-image">
          <img loading="lazy" src={photoUrl(cover.photo)} alt={cover.title[language]} />
        </div>
        <figcaption className="project-caption">
          <h3>{cover.title[language]}</h3>
          <p>{cover.text[language]}</p>
        </figcaption>
      </figure>
    ),
  );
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
          <div className="portrait" data-photo={p.photo}>
            <img loading="lazy" src={photoUrl(p.photo)} alt={p.title[language]} />
          </div>
          <figcaption>
            <p className="eyebrow">INTRECCI</p>
            <h2>{p.title[language]}</h2>
            <p>{p.text[language]}</p>
            <p>
              <a className="shop-link" href="https://www.gmgseta.com/negozio/">
                {c.onlineShop}
              </a>
            </p>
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
