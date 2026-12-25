import type { Photo } from '../../../../shared/photos';

// Only these approved originals are absent from the legacy Nibrun volume.
// Pin their bytes so replacing a WordPress file cannot change the site.
const sources = [
  {
    name: 'atelier-disegno',
    url: 'https://www.gmgseta.com/wp-content/uploads/2026/12/53DEAD2C-E027-4980-BDB7-3891F57ED955-1.jpg',
    sha256: '4966ba733eabaf9a12c24429afb1f9db043cb7623a1c13804f9e28280a628cec',
    size: 430553,
  },
  {
    name: 'atelier-archivio',
    url: 'https://www.gmgseta.com/wp-content/uploads/2026/12/12-scaled.jpg',
    sha256: '0de9c8facbcb72558cec6861dee9bd4307ecf87f624945c1fc7fd87db33faeeb',
    size: 1025323,
  },
  {
    name: 'flora-acquerello',
    url: 'https://www.gmgseta.com/wp-content/uploads/2026/09/1.jpg',
    sha256: '8c4a4fa3db90cc17e67aa094a68e33dbf71bedac9ed4f96a8976ee677cc6317f',
    size: 180172,
  },
  {
    name: 'flora-stampa',
    url: 'https://www.gmgseta.com/wp-content/uploads/2026/09/2.jpeg',
    sha256: '9750681dcc257b6768eb30eb47d5373877be8cb4098f58c11b70aae172fbeb43',
    size: 570339,
  },
  {
    name: 'flora-foulard',
    url: 'https://www.gmgseta.com/wp-content/uploads/2026/09/3.jpeg',
    sha256: 'd0684cc51782869286c931195a14634d39f2d349694632016aca756550a41c3b',
    size: 556680,
  },
  {
    name: 'flora-confezione',
    url: 'https://www.gmgseta.com/wp-content/uploads/2026/09/4.jpg',
    sha256: '83ef68362bae15029b6643ced8ed9f5db7f3dc66dadb6bcbb104c1966b6fb564',
    size: 367265,
  },
  {
    name: 'intrecci-boutique',
    url: 'https://www.gmgseta.com/wp-content/uploads/2026/07/boutique-5.jpg',
    sha256: 'f2671a80e83dced61c5e81a2379c081319467a00c753add9a6f4fae013cd836e',
    size: 318752,
  },
] as const;
const timeoutMs = 10000;

export async function readEditorialOriginal(name: Photo) {
  const source = sources.find((item) => item.name === name);
  if (!source) {
    return null;
  }
  const response = await fetch(source.url, {
    redirect: 'error',
    signal: AbortSignal.timeout(timeoutMs),
    headers: { 'accept-encoding': 'identity' },
  });
  if (!response.ok || !response.body) {
    return null;
  }
  const data = new Uint8Array(source.size);
  let offset = 0;
  for await (const chunk of response.body) {
    if (offset + chunk.length > source.size) {
      return null;
    }
    data.set(chunk, offset);
    offset += chunk.length;
  }
  if (offset !== source.size || Bun.SHA256.hash(data, 'hex') !== source.sha256) {
    return null;
  }
  return new Blob([data], { type: 'image/jpeg' });
}
