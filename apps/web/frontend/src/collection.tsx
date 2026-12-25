import { useState } from 'react';
import { copy, type Language } from '../../shared/content';
import type { Editorial, Picture } from '../../shared/homepage';
import { photoUrl } from '../../shared/photos';
import { products } from '../../shared/products';
import { ScarfDialog } from './scarf-dialog';
import { groupScarves, type Scarf } from './scarves';

export function Collection({
  language,
  pictures,
  intro,
}: {
  language: Language;
  pictures: Picture[];
  intro?: Editorial;
}) {
  const c = copy[language];
  const [selected, setSelected] = useState<Scarf>();
  const scarves = groupScarves(pictures);
  if (!pictures.length) {
    return null;
  }
  return (
    <section className="collection section" aria-labelledby="collection-title">
      <div className="section-top">
        <p className="eyebrow">{c.collectionEyebrow}</p>
        <span className="section-index">{c.collectionIndex}</span>
      </div>
      <div className="collection-intro">
        <h2 id="collection-title">
          {intro?.title ?? (
            <>
              {c.collectionTitle[0]}
              <br /> <em>{c.collectionTitle[1]}</em>
            </>
          )}
        </h2>
        <p>
          {intro?.text ?? (
            <>
              {scarves.length === products.length ? c.collectionCopy[0] : c.galleryIntro}
              <br /> {c.collectionCopy[1]}
            </>
          )}
        </p>
      </div>
      <div className="products">
        {/* biome-ignore lint/complexity/useMaxParams: map provides the display order. */}
        {scarves.map((scarf, index) => {
          const { cover: p, product } = scarf;
          return (
            <button
              type="button"
              key={p.photo}
              className="product"
              aria-label={`${c.explore} ${p.title[language]}`}
              aria-haspopup="dialog"
              onClick={() => setSelected(scarf)}
            >
              <div className="product-picture">
                <img
                  src={photoUrl(p.photo)}
                  alt={p.title[language]}
                  loading="lazy"
                  width={product?.width}
                  height={product?.height}
                />
                <span>{c.viewScarf}</span>
                {scarf.pictures.length > 1 && (
                  <small className="photo-count">
                    {scarf.pictures.length} {c.photoCount}
                  </small>
                )}
              </div>
              <div className="product-meta">
                <h3>{p.title[language]}</h3>
                <span>{String(index + 1).padStart(2, '0')}</span>
              </div>
              {product && (
                <p>
                  {c.fabric[product.material]} · {product.size}
                </p>
              )}
              <p className="product-story">{p.text[language]}</p>
            </button>
          );
        })}
      </div>
      {selected && (
        <ScarfDialog scarf={selected} language={language} onClose={() => setSelected(undefined)} />
      )}
    </section>
  );
}
