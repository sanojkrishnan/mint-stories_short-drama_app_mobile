import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveCoverUrl } from '../src/services/coverUrl.ts';

const apiBase = 'http://192.168.1.2:3000/api/v1';

// Resolve server paths against the phone's configured backend.
test('uploaded covers use the API host without duplicating its prefix', () => {
  const path = '/api/v1/covers/94d316c7-3861-4560-bdb4-ebc3eb880ffd.jpg';
  assert.equal(resolveCoverUrl(path, apiBase), 'http://192.168.1.2:3000' + path);
  assert.equal(resolveCoverUrl(path, 'https://api.example.org/api/v1/'), 'https://api.example.org' + path);
});

// Preserve existing fully qualified addresses and query strings.
test('external image URLs remain intact', () => {
  const url = 'https://images.example.org/story.png?v=4';
  assert.equal(resolveCoverUrl(url, apiBase), url);
});

// Missing and unsupported artwork must leave the illustrated title in place.
test('blank, seeded, malformed and unsupported covers use the fallback', () => {
  for (const value of [undefined, '', '  ', '/placeholders/covers/sample.jpg', 'http://[', 'file:///cover.jpg']) {
    assert.equal(resolveCoverUrl(value, apiBase), undefined);
  }
});

// Keep credential-bearing URLs and insecure production covers out of image requests.
test('secure artwork policy preserves local development', () => {
  assert.equal(resolveCoverUrl('https://user:pass@example.org/img.png', apiBase), undefined);
  assert.equal(resolveCoverUrl('http://example.org/img.png', 'https://api.example.org'), undefined);
  assert.equal(resolveCoverUrl('/cover.jpg', apiBase), 'http://192.168.1.2:3000/cover.jpg');
});
