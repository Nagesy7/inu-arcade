import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GAME_IDS } from '../src/core/scores.js';

const SITE = 'https://inu-arcade.vercel.app';
function img(html, key) {
  const re = key === 'og' ? /property="og:image" content="([^"]+)"/ : /name="twitter:image" content="([^"]+)"/;
  return html.match(re)?.[1] || '';
}

test('hall and every cabinet page use absolute share-card image urls', () => {
  const hall = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.equal(img(hall, 'og'), SITE + '/og/arcade.png');
  assert.equal(img(hall, 'tw'), SITE + '/og/arcade.png');
  for (const id of GAME_IDS) {
    const html = readFileSync(new URL('../' + id + '/index.html', import.meta.url), 'utf8');
    assert.equal(img(html, 'og'), `${SITE}/og/${id}.png`, id + ' og');
    assert.equal(img(html, 'tw'), `${SITE}/og/${id}.png`, id + ' twitter');
    assert.ok(!img(html, 'og').startsWith('/'), id);
  }
});
