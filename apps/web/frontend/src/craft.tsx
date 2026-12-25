import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { copy, type Language } from '../../shared/content';
import type { Picture } from '../../shared/homepage';
import { details, photoUrl } from '../../shared/photos';

function craftPicture({ picture, language }: { picture: Picture; language: Language }) {
  const c = copy[language];
  const original = details.find((item) => item.photo === picture.photo);
  const title = picture.title[language];
  return {
    id: picture.photo,
    photo: picture.photo,
    title,
    text: picture.text[language],
    tab: original ? c[original.tab] : title,
    alt: original ? c[`${original.id}Alt`] : title,
    caption: original ? c[`${original.id}Caption`] : title,
    spec: original ? c[`${original.id}Spec`] : undefined,
    size: original?.size,
  };
}

const maxZoom = 1.15;
const minZoom = 1.01;

function DetailImage({
  detail,
  c,
}: {
  detail: ReturnType<typeof craftPicture>;
  c: (typeof copy)[Language];
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<number>(detail.size ?? 0);
  const [scale, setScale] = useState(1);
  const [zoomed, setZoomed] = useState(false);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) {
        return;
      }
      const { width, height } = entry.contentRect;
      const fit = Math.min(width, height) * window.devicePixelRatio;
      setScale(fit > 0 ? Math.max(1, Math.min(maxZoom, size / fit)) : 1);
    });
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, [size]);
  return (
    <div className="detail-view">
      <div className="detail-image" ref={frame}>
        <img
          src={photoUrl(detail.photo)}
          alt={detail.alt}
          onLoad={(event) => {
            if (!detail.size) {
              setSize(
                Math.min(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight),
              );
            }
          }}
          width={detail.size}
          height={detail.size}
          style={{ transform: `scale(${zoomed ? scale : 1})`, objectPosition: 'center' }}
        />
      </div>
      <div className="image-tools">
        <span>{detail.caption}</span>
        <button
          type="button"
          hidden={scale <= minZoom}
          aria-pressed={zoomed}
          onClick={() => setZoomed(!zoomed)}
        >
          <span aria-hidden="true">{zoomed ? '−' : '+'}</span>{' '}
          <span>{zoomed ? c.zoomOut : c.zoomIn}</span>
        </button>
      </div>
    </div>
  );
}

export function Craft({ language, pictures }: { language: Language; pictures: Picture[] }) {
  const c = copy[language];
  const tabs = pictures.map((picture) => craftPicture({ picture, language }));
  const [active, setActive] = useState(0);
  const detail = tabs[active];
  if (!detail) {
    return null;
  }
  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    const count = tabs.length;
    const next = (active + 1) % count;
    const previous = (active + count - 1) % count;
    const keys: Record<string, number> = {
      ArrowRight: next,
      ArrowDown: next,
      ArrowLeft: previous,
      ArrowUp: previous,
      Home: 0,
      End: count - 1,
    };
    const index = keys[event.key];
    if (index === undefined) {
      return;
    }
    event.preventDefault();
    setActive(index);
    event.currentTarget.querySelectorAll('button')[index]?.focus();
  }
  return (
    <section className="craft section" id="dettagli" aria-labelledby="craft-title">
      <div className="section-top">
        <p className="eyebrow">{c.craftEyebrow}</p>
        <span className="section-index">{c.craftIndex}</span>
      </div>
      <div className="craft-layout">
        <DetailImage key={detail.id} detail={detail} c={c} />
        <div className="craft-content">
          <h2 id="craft-title">
            {c.craftTitle[0]}
            <br /> <em>{c.craftTitle[1]}</em>
          </h2>
          <div className="craft-tabs" role="tablist" aria-label={c.craftTabs} onKeyDown={navigate}>
            {/* biome-ignore lint/complexity/useMaxParams: map provides the display order. */}
            {tabs.map(({ id, tab }, i) => (
              <button
                type="button"
                key={id}
                role="tab"
                id={`tab-${id}`}
                aria-controls="craft-panel"
                aria-selected={i === active}
                tabIndex={i === active ? 0 : -1}
                onClick={() => setActive(i)}
              >
                <span>0{i + 1}</span>
                <span>{tab}</span>
                <span aria-hidden="true">↗</span>
              </button>
            ))}
          </div>
          <div
            id="craft-panel"
            role="tabpanel"
            aria-labelledby={`tab-${detail.id}`}
            aria-live="polite"
          >
            <h3 id="detail-title">{detail.title}</h3>
            <p id="detail-copy">{detail.text}</p>
            {detail.spec && <p className="detail-spec">{detail.spec}</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
