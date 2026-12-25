import { useRef, useState } from 'react';
import { photoUrl } from '../../shared/photos';
import { type Product, products } from '../../shared/products';
import { copy, type Language } from './content';

export function Collection({ language }: { language: Language }) {
  const c = copy[language];
  const [selected, setSelected] = useState<Product>(products[0]);
  const dialog = useRef<HTMLDialogElement>(null);
  const specs = [
    [c.material, c[selected.material]],
    [c.size, selected.size],
    [c.finish, c[selected.finish]],
    [c.made, c.italy],
  ];
  return (
    <section className="collection section" id="creazioni" aria-labelledby="collection-title">
      <div className="section-top">
        <p className="eyebrow">{c.collectionEyebrow}</p>
        <span className="section-index">{c.collectionIndex}</span>
      </div>
      <div className="collection-intro">
        <h2 id="collection-title">
          {c.collectionTitle[0]}
          <br /> <em>{c.collectionTitle[1]}</em>
        </h2>
        <p>
          {c.collectionCopy[0]}
          <br /> {c.collectionCopy[1]}
        </p>
      </div>
      <div className="products">
        {/* biome-ignore lint/complexity/useMaxParams: map provides the display order. */}
        {products.map((p, index) => (
          <button
            type="button"
            key={p.url}
            className="product"
            aria-label={`${c.explore} ${p.title}`}
            aria-haspopup="dialog"
            onClick={() => {
              setSelected(p);
              dialog.current?.showModal();
            }}
          >
            <div className="product-picture">
              <img
                src={photoUrl(p.photo)}
                alt={`${p.title} — ${c.fullDesign}`}
                loading="lazy"
                width={p.width}
                height={p.height}
              />
              <span>{c.viewScarf}</span>
            </div>
            <div className="product-meta">
              <h3>{p.title}</h3>
              <span>{String(index + 1).padStart(2, '0')}</span>
            </div>
            <p>
              {c.fabric[p.material]} · {p.size}
            </p>
            <p className="product-story">{p.story[language]}</p>
          </button>
        ))}
      </div>
      <dialog id="product-dialog" ref={dialog} aria-labelledby="dialog-title" closedby="any">
        <button
          type="button"
          className="dialog-close"
          aria-label={c.close}
          onClick={() => dialog.current?.close()}
        >
          ×
        </button>
        <div className="dialog-copy">
          <p className="eyebrow">INTRECCI / GMG SETA</p>
          <h2 id="dialog-title">{selected.title}</h2>
          <p>{selected.story[language]}</p>
          <dl>
            {specs.map(([label, value]) => (
              <div key={label} className="spec-row">
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <a className="text-link" href={selected.url} target="_blank" rel="noopener">
            <span>{c.viewOriginal}</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </dialog>
    </section>
  );
}
