import test from 'node:test';
import assert from 'node:assert/strict';
import { AudioStudio } from '../src/audio/AudioStudio.js';
import { createMoveEffects } from '../src/core/MoveEffects.js';

test('áudio desktop encaminha sons e preferências ao serviço nativo', async () => {
  const calls = [];
  globalThis.document = new EventTarget();
  document.hidden = false;
  globalThis.window = { __TAURI__: { core: { async invoke(command, args) { calls.push([command, args]); } } } };
  globalThis.localStorage = { getItem() { return null; }, setItem() {} };
  const audio = new AudioStudio();
  assert.equal(await audio.play('check', true), true);
  audio.configure({ music: true, track: 'night', musicVolume: 0.5 });
  await audio.nativeQueue;
  assert.equal(calls[0][0], 'desktop_audio_play');
  assert.deepEqual(calls[1], ['desktop_audio_configure', { music: true, track: 'night', musicVolume: 0.5 }]);
  audio.configure({ sounds: false });
  assert.equal(await audio.play('move'), false);
  assert.equal(await audio.play('check', true), true);
  audio.dispose();
  await audio.nativeQueue;
  await Promise.resolve();
  assert.equal(calls.at(-1)[0], 'desktop_audio_stop');
  delete globalThis.window;
  delete globalThis.document;
  delete globalThis.localStorage;
});

test('destaque permanece visível com movimento reduzido e termina', () => {
  const effects = createMoveEffects();
  effects.start({ to: 'e4', captured: 'p' }, true);
  assert.equal(effects.group.visible, true);
  assert.equal(effects.group.children[0].position.y, 0.105);
  assert.equal(effects.group.children[1].visible, false);
  assert.equal(effects.update(performance.now() + 1000), false);
  assert.equal(effects.group.visible, false);
  effects.dispose();
});
