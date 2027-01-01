import assert from 'node:assert/strict';
import test from 'node:test';
import { StackRouter, CommonActions } from '@react-navigation/routers';
import { opensPlayer, seriesHandoff } from '../src/player/playerRoute.ts';
import { settledPage, targetIndex } from '../src/player/pageTarget.ts';

// Exercise the same parameter update used by the player against React Navigation's stack.
test('several series in a row keep the player focused and preserve the original Back destination', () => {
  for (const [origin, pickerSlide] of [['Catalogue'], ['Saved'], ['Browse', false], ['Browse', true]]) {
    const router = StackRouter({});
    const options = { routeNames: [origin, 'Player'], routeParamList: {}, routeGetIdList: {} };
    let state = router.getInitialState(options);
    state = router.getStateForAction(state,
      CommonActions.navigate('Player', { dramaId: 'first', episodeNumber: 30, pickerSlide }), options);
    const key = state.routes[1].key;
    let updates = 0;
    let hidden = 0;
    const navigation = {
      isFocused: () => state.routes[state.index].key === key,
      // A stack replacement would change this key and temporarily expose the catalogue.
      setParams(params) {
        state = router.getStateForAction(state, CommonActions.setParams(params), options);
        updates++;
      },
    };
    for (const dramaId of ['second', 'third', 'first']) {
      const next = { dramaId, continued: true, episodeNumber: 1, positionSeconds: 0 };
      const start = seriesHandoff(navigation, next, new AbortController().signal, () => hidden++);
      start();
      start();
      assert.equal(navigation.isFocused(), true);
      assert.equal(state.routes.length, 2);
      assert.equal(opensPlayer(state.routes[1].params), pickerSlide === undefined);
      assert.deepEqual(state.routes[1].params, { ...next, pickerSlide });
    }
    assert.equal(updates, 3);
    assert.equal(hidden, 3);
    state = router.getStateForAction(state, CommonActions.goBack(), options);
    assert.equal(state.routes[state.index].name, origin);
  }
});

// Late recommendations never reopen a dismissed player or replace an explicit replay.
test('leaving playback or cancelling the previous episode invalidates its handoff', () => {
  const controller = new AbortController();
  const navigation = { isFocused: () => false, setParams: assert.fail };
  const start = seriesHandoff(navigation, {}, controller.signal, assert.fail);
  start();
  controller.abort();
  navigation.isFocused = () => true;
  start();
});

// The footer is a single native page, even in a series with missing episode numbers.
test('autoplay and manual swipes settle once at the same footer, including one-episode series', () => {
  for (const numbers of [[1], [1, 3, 4, 30]]) {
    const last = numbers.at(-1);
    const footer = targetIndex('series', numbers);
    assert.equal(footer, numbers.length);
    assert.equal(settledPage(footer, numbers, 'series', null, last, last, true), 'series');
    assert.equal(settledPage(footer, numbers, null, last, last, last, true), 'series');
    assert.equal(settledPage(footer, numbers, null, null, last, last, true), null);
    assert.equal(settledPage(footer, numbers, 'series', null, last, last, false), null);
    assert.equal(settledPage(footer - 1, numbers, 'series', null, last, last, true), null);
    assert.equal(settledPage(footer - 1, numbers, null, last, last, last, true), last);
  }
});

// A slow earlier snap cannot select the wrong decoder during a later autoplay.
test('adjacent autoplay ignores stale offsets and a manual swipe can go back', () => {
  const numbers = [1, 2, 3];
  assert.equal(settledPage(0, numbers, 2, null, 1, 3, false), null);
  assert.equal(settledPage(1, numbers, 2, null, 1, 3, false), 2);
  assert.equal(settledPage(1, numbers, null, 3, 3, 3, true), 2);
});
