import { expect, test } from 'bun:test';
import { copy } from '../../shared/content';
import { originals } from '../../shared/homepage';
import { products } from '../../shared/products';
import { groupScarves } from '../src/scarves';

test('the catalogue has distinct original links, distinct photo references and both translations', () => {
  expect(new Set(products.map((product) => product.url)).size).toBe(products.length);
  expect(new Set(products.map((product) => product.photo)).size).toBe(products.length);
  expect(Object.keys(copy.it).sort()).toEqual(Object.keys(copy.en).sort());
  for (const product of products) {
    expect(product.url).toStartWith('https://www.gmgseta.com/prodotto/');
    expect(product.photo).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    for (const language of ['it', 'en'] as const) {
      expect(product.story[language].trim()).not.toBe('');
    }
  }
});

test('one card per scarf preserves picture order even when other scarves appear in between', () => {
  const first = originals.gallery[0]!;
  const second = originals.gallery[1]!;
  const detail = { ...first, photo: 'hem' };
  const single = { ...second, photo: 'standalone', groupId: undefined };
  const cards = groupScarves([detail, second, first, single]);
  expect(cards.map((card) => card.cover.photo)).toEqual(['hem', second.photo, 'standalone']);
  expect(cards[0]?.pictures).toEqual([detail, first]);
  expect(cards[0]?.product?.url).toBe(products[0].url);
  expect(cards[2]?.product).toBeUndefined();
});
