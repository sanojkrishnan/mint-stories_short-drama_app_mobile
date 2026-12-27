import assert from 'node:assert/strict';
import test from 'node:test';
import { registerNoticeHost, presentError } from '../src/loading/errorNotice.ts';

// A manual reload must be single use, and older actions must expire with the strip.
test('bottom errors expire and reload only on a direct tap', context => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  let current;
  let calls = 0;
  const close = registerNoticeHost(value => { current = value; }, false);
  try {
    presentError('Failed');
    context.mock.timers.tick(4000);
    assert.equal(current, undefined);
    presentError('Read failed', () => calls++);
    const stale = current.reload;
    context.mock.timers.tick(6000);
    stale();
    assert.equal(calls, 0);
    presentError('Next read', () => calls++);
    const retry = current.reload;
    retry();
    retry();
    assert.equal(calls, 1);
    assert.equal(current, undefined);
  } finally { close(); }
});

// Modal errors belong to the active sheet and must not leak URLs or stale actions.
test('bottom errors follow the top sheet and redact private URLs', () => {
  let base, sheet;
  const close = registerNoticeHost(value => { base = value; }, false);
  const dismiss = presentError('Failed');
  const hide = registerNoticeHost(value => { sheet = value; }, true);
  presentError('https://example.invalid/private');
  dismiss();
  assert.doesNotMatch(sheet.message, /private/);
  assert.equal(base, undefined);
  hide();
  presentError('Back');
  assert.equal(base.message, 'Back');
  close();
});
