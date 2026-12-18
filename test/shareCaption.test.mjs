import test from 'node:test';
import assert from 'node:assert/strict';
import { shareCaption } from '../src/services/shareCaption.ts';

// Check the shared title, summary and store destination together.
test('series captions include the current episode and configured Play Store listing', () => {
  const caption = shareCaption('Last Train', 8, 'com.voxmint.mintstories', 'A ticket\n to nowhere.');
  assert.match(caption, /Last Train .* Episode 8/);
  assert.ok(caption.includes('A ticket to nowhere.'));
  assert.ok(caption.endsWith('https://play.google.com/store/apps/details?id=com.voxmint.mintstories'));
});

// Missing and lengthy summaries should leave the invitation intact.
test('series sharing keeps a bounded caption with or without a summary', () => {
  for (const synopsis of [undefined, 'A mystery '.repeat(500)]) {
    const caption = shareCaption('The Letter', 1, 'example.app', synopsis);
    assert.ok(caption.length < 550);
    assert.ok(caption.includes('Mint Stories'));
    assert.ok(caption.endsWith('id=example.app'));
  }
});
