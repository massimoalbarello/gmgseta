import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { copy, type Language } from '../../shared/content';
import type { Picture } from '../../shared/homepage';
import { photoUrl } from '../../shared/photos';

export function PhotoDialog({
  pictures,
  initialIndex = 0,
  eyebrow,
  children,
  language,
  onClose,
}: {
  pictures: Picture[];
  initialIndex?: number;
  eyebrow: string;
  children?: ReactNode;
  language: Language;
  onClose: () => void;
}) {
  const c = copy[language];
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(initialIndex);
  const picture = pictures[index]!;
  const count = pictures.length;
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const step = (delta: number) => setIndex((current) => (current + delta + count) % count);
  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      className="photo-dialog"
      aria-labelledby={titleId}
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
      <div className="photo-layout">
        <figure>
          <div className="dialog-photo">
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
          <p className="eyebrow">{eyebrow}</p>
          <div aria-live="polite">
            <h2 id={titleId}>{picture.title[language]}</h2>
            <p className="photo-story">{picture.text[language]}</p>
          </div>
          {children}
        </div>
      </div>
    </dialog>
  );
}
