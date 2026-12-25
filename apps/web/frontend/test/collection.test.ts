import { expect, test } from 'bun:test';
import { copy } from '../src/content';
import { products } from '../src/products';

test('the catalogue has distinct original links, distinct photo references and both translations', () => {
  expect(new Set(products.map((product) => product.url)).size).toBe(products.length);
  expect(new Set(products.map((product) => product.image)).size).toBe(products.length);
  expect(Object.keys(copy.it).sort()).toEqual(Object.keys(copy.en).sort());
  for (const product of products) {
    expect(product.url).toStartWith('https://www.gmgseta.com/prodotto/');
    expect(product.image).toStartWith('/assets/collection-');
    for (const language of ['it', 'en'] as const) {
      expect(product.story[language].trim()).not.toBe('');
    }
  }
});
