import { useEffect, useRef, useState } from 'react';
import { copy, type Language } from '../../shared/content';
import { photoUrl } from '../../shared/photos';
import type { Scarf } from './scarves';

export function ScarfDialog({
  scarf,
  language,
  onClose,
}: {
  scarf: Scarf;
  language: Language;
  onClose: () => void;
}) {
  const c = copy[language];
  const { pictures, product } = scarf;
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const picture = pictures[index]!;
  const count = pictures.length;
  const specs = product
    ? [
        [c.material, c[product.material]],
        [c.size, product.size],
        [c.finish, c[product.finish]],
        [c.made, c.italy],
      ]
    : [];
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const step = (delta: number) => setIndex((current) => (current + delta + count) % count);
  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      id="product-dialog"
      aria-labelledby="dialog-title"
      closedby="any"
      onKeyDown={(event) => {
        if (event.key === 'ArrowRight') {
          step(1);
        }
        if (event.key === 'ArrowLeft') {
          step(-1);
        }
      }}
    >
      <button
        type="button"
        className="dialog-close"
        aria-label={c.close}
        onClick={() => dialog.current?.close()}
      >
        ×
      </button>
      <div className="scarf-layout">
        <figure>
          <div className="scarf-photo">
            <img key={picture.photo} src={photoUrl(picture.photo)} alt={picture.title[language]} />
          </div>
          {count > 1 && (
            <figcaption className="photo-controls">
              <button type="button" aria-label={c.previousPhoto} onClick={() => step(-1)}>
                ←
              </button>
              <span aria-live="polite">
                {index + 1} / {count}
              </span>
              <button type="button" aria-label={c.nextPhoto} onClick={() => step(1)}>
                →
              </button>
            </figcaption>
          )}
        </figure>
        <div className="dialog-copy">
          <p className="eyebrow">INTRECCI / GMG SETA</p>
          <div aria-live="polite">
            <h2 id="dialog-title">{picture.title[language]}</h2>
            <p className="photo-story">{picture.text[language]}</p>
          </div>
          {product && (
            <>
              <dl>
                {specs.map(([label, value]) => (
                  <div key={label} className="spec-row">
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <a className="text-link" href={product.url} target="_blank" rel="noopener">
                <span>{c.viewOriginal}</span>
                <span aria-hidden="true">↗</span>
              </a>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
