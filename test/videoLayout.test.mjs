import assert from 'node:assert/strict';
import test from 'node:test';
import { pictureFrame, portraitSurface, videoFit } from '../src/player/videoLayout.ts';

const windows = [
  [280, 480], [320, 568], [360, 640], [375, 812], [390, 844], [412, 915],
  [430, 932], [360, 960], [720, 840], [844, 390], [180, 320],
];

// Check actual player bounds after the footer and bottom gesture area take space.
test('phone and foldable layouts preserve proportions and limit portrait cropping', () => {
  for (const [width, height] of windows) {
    for (const bottom of [0, 24, 48]) {
      const viewport = { width, height: height - 64 - bottom };
      for (const source of [{ width: 1080, height: 1920 }, { width: 720, height: 1280 },
        { width: 1080, height: 1080 }, { width: 1920, height: 1080 }]) {
        const mode = videoFit(viewport, source);
        assert.ok(mode === 'contain' || mode === 'cover');
        if (mode === 'contain') continue;
        const scale = Math.max(width / source.width, viewport.height / source.height);
        assert.ok(width * viewport.height / (source.width * source.height * scale ** 2) >= 0.85);
      }
    }
  }
});

// Exercise the same player before metadata, on a track change and after resizing.
test('portrait video fills normal phones while wider footage and unusual windows fit', () => {
  const phone = { width: 390, height: 746 };
  assert.equal(videoFit(phone), 'cover');
  assert.equal(videoFit(phone, { width: 0, height: 0 }), 'cover');
  assert.equal(videoFit(phone, { width: 1920, height: 1080 }), 'contain');
  assert.equal(videoFit({ width: 360, height: 890 }), 'contain');
  assert.equal(videoFit({ width: 720, height: 740 }), 'contain');
});

// Keep the portrait PiP frame centered and fully inside each new window.
test('picture in picture always fits without cropping the active track', () => {
  for (const [width, height] of windows) {
    const viewport = { width, height };
    const frame = pictureFrame(viewport);
    assert.equal(videoFit(viewport, null, true), 'contain');
    assert.ok(Math.abs(frame.width / frame.height - 9 / 16) < 1e-8);
    assert.ok(frame.left >= -1e-8 && frame.top >= -1e-8);
    assert.ok(Math.abs(frame.width + 2 * frame.left - width) < 1e-8);
    assert.ok(Math.abs(frame.height + 2 * frame.top - height) < 1e-8);
  }
});

// Source loading, phone rotation and expansion must preserve the portrait surface.
test('Android portrait surfaces stay 9:16 before PiP entry and after expansion', () => {
  for (const [width, height] of windows) {
    const viewport = { width, height };
    const frame = portraitSurface(viewport, { width: 1080, height: 1920 });
    assert.deepEqual(portraitSurface(viewport), frame);
    assert.ok(Math.abs(frame.width / frame.height - 9 / 16) < 1e-8);
    assert.ok(Math.abs(frame.width + 2 * frame.left - width) < 1e-8);
    assert.ok(Math.abs(frame.height + 2 * frame.top - height) < 1e-8);
    assert.equal(portraitSurface(viewport, { width: 1920, height: 1080 }), undefined);
  }
});
