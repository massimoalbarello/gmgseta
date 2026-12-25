import { expect, test } from 'bun:test';
import { products } from '../../shared/products';
import { copy } from '../src/content';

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
