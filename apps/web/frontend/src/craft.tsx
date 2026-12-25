import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { photos, photoUrl } from '../../shared/photos';
import type { Copy } from './content';

const details = [
  { id: 'hem', tab: 'tabHem', size: 2560 },
  { id: 'silk', tab: 'tabSilk', size: 2142 },
  { id: 'print', tab: 'tabPrint', size: 2560 },
] as const;
const maxZoom = 1.15;
const minZoom = 1.01;

function DetailImage({ detail, c }: { detail: (typeof details)[number]; c: Copy }) {
  const frame = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [zoomed, setZoomed] = useState(false);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) {
        return;
      }
      const { width, height } = entry.contentRect;
      const fit = Math.min(width, height) * window.devicePixelRatio;
      setScale(fit > 0 ? Math.max(1, Math.min(maxZoom, detail.size / fit)) : 1);
    });
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, [detail.size]);
  return (
    <div className="detail-view">
      <div className="detail-image" ref={frame}>
        <img
          src={photoUrl(photos[detail.id])}
          alt={c[`${detail.id}Alt`]}
          width={detail.size}
          height={detail.size}
          style={{ transform: `scale(${zoomed ? scale : 1})`, objectPosition: 'center' }}
        />
      </div>
      <div className="image-tools">
        <span>{c[`${detail.id}Caption`]}</span>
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

export function Craft({ c }: { c: Copy }) {
  const [active, setActive] = useState(0);
  const detail = details[active]!;
  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    const count = details.length;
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
            {details.map(({ id, tab }, i) => (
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
                <span>{c[tab]}</span>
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
            <h3 id="detail-title">{c[`${detail.id}Title`]}</h3>
            <p id="detail-copy">{c[`${detail.id}Copy`]}</p>
            <p className="detail-spec">{c[`${detail.id}Spec`]}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
