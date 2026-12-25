import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { copy, type Language } from '../../shared/content';
import type { Picture } from '../../shared/homepage';
import { photoUrl } from '../../shared/photos';
import { ArrowUpRight } from './arrow-up-right';
import { PhotoDialog } from './photo-dialog';
import { groupPictures } from './scarves';

type Props = { language: Language; pictures: Picture[] };
const visibleShare = 0.3;

export function Studio({ language, pictures }: Props) {
  const track = useRef<HTMLDivElement>(null);
  const touchStart = useRef<React.Touch | undefined>(undefined);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const selected = pictures[index] ?? pictures[0];
  const count = pictures.length;
  const c = copy[language];
  useEffect(() => {
    if (!count || !track.current) {
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setVisible((entry?.intersectionRatio ?? 0) >= visibleShare),
      { threshold: visibleShare },
    );
    observer.observe(track.current);
    return () => observer.disconnect();
  }, [count]);

  if (!selected) {
    return null;
  }

  function step(direction: number) {
    const strip = track.current;
    if (!strip) {
      return;
    }
    const next = (index + direction + count) % count;
    strip.scrollTo({
      left: next * strip.clientWidth,
      behavior: Math.abs(next - index) > 1 ? 'instant' : 'auto',
    });
  }

  function browse(direction: number) {
    setPaused(true);
    step(direction);
  }

  function navigate(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      browse(event.key === 'ArrowLeft' ? -1 : 1);
    }
  }

  return (
    <figure className="studio" aria-label={c.navCraft}>
      <div
        className="studio-track"
        ref={track}
        onTouchStart={(event) => {
          touchStart.current = event.touches[0];
        }}
        onTouchMove={(event) => {
          const start = touchStart.current;
          const touch = event.touches[0];
          if (
            start &&
            touch &&
            Math.abs(touch.clientX - start.clientX) > Math.abs(touch.clientY - start.clientY)
          ) {
            setPaused(true);
          }
        }}
        onWheel={(event) => {
          if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
            setPaused(true);
          }
        }}
        onScroll={({ currentTarget }) => {
          const { scrollLeft, clientWidth } = currentTarget;
          if (clientWidth) {
            setIndex(Math.max(0, Math.min(count - 1, Math.round(scrollLeft / clientWidth))));
          }
        }}
      >
        {pictures.map((p) => (
          <img
            key={p.photo}
            data-photo={p.photo}
            loading="lazy"
            src={photoUrl(p.photo)}
            alt={p.text[language]}
            aria-hidden={selected !== p}
          />
        ))}
      </div>
      {count > 1 && visible && !paused && (
        <div
          key={selected.photo}
          className="studio-progress"
          aria-hidden="true"
          onAnimationEnd={() => step(1)}
        />
      )}
      <figcaption>
        {count > 1 && (
          <div className="studio-controls">
            <button
              type="button"
              className="studio-play"
              aria-label={paused ? c.playGallery : c.pauseGallery}
              onClick={() => setPaused(!paused)}
            >
              <span aria-hidden="true">{paused ? '▶' : 'Ⅱ'}</span>
            </button>
            <button
              type="button"
              aria-label={c.previousPhoto}
              onClick={() => browse(-1)}
              onFocus={() => setPaused(true)}
              onKeyDown={navigate}
            >
              ←
            </button>
            <span>
              {index + 1} / {count}
            </span>
            <button
              type="button"
              aria-label={c.nextPhoto}
              onClick={() => browse(1)}
              onFocus={() => setPaused(true)}
              onKeyDown={navigate}
            >
              →
            </button>
          </div>
        )}
        <div aria-live={paused ? 'polite' : 'off'} aria-atomic="true">
          <h3 key={selected.photo} className="studio-caption">
            {selected.title[language]}
          </h3>
        </div>
      </figcaption>
    </figure>
  );
}

function ProjectStory({ pictures, language }: Props) {
  const [selected, setSelected] = useState<number>();
  const title = copy[language].projectSteps;
  return (
    <article className="project-story" aria-label={pictures[0]!.title[language]}>
      <p className="eyebrow">{title}</p>
      <div className="project-steps">
        {/* biome-ignore lint/complexity/useMaxParams: map supplies the starting photo index. */}
        {pictures.map((p, index) => (
          <button
            type="button"
            key={p.photo}
            aria-haspopup="dialog"
            onClick={() => setSelected(index)}
          >
            <span className="project-image" data-photo={p.photo}>
              <img loading="lazy" src={photoUrl(p.photo)} alt="" />
            </span>
            <span className="project-title">
              {p.title[language]} <ArrowUpRight />
            </span>
          </button>
        ))}
      </div>
      {selected !== undefined && (
        <PhotoDialog
          pictures={pictures}
          initialIndex={selected}
          eyebrow={title}
          language={language}
          onClose={() => setSelected(undefined)}
        />
      )}
    </article>
  );
}

export function Projects({ pictures, language }: Props) {
  return groupPictures(pictures).map(({ cover, pictures: steps }) =>
    steps.length > 1 ? (
      <ProjectStory key={cover.photo} pictures={steps} language={language} />
    ) : (
      <figure className="project" key={cover.photo}>
        <img loading="lazy" src={photoUrl(cover.photo)} alt={cover.text[language]} />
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
            <a
              className="text-link"
              href="https://goo.gl/maps/CcgByyv2oq1sbfkw7"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>{c.directions}</span>
              <ArrowUpRight />
            </a>
          </figcaption>
        </figure>
      ))}
    </section>
  );
}
