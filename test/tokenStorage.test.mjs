import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

// Run the storage adapter against a controlled keychain without a native device.
function loadStorage(secureStore) {
  const source = readFileSync(new URL('../src/services/tokenStorage.ts', import.meta.url), 'utf8');
  const script = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  const api = {};
  new Function('exports', 'require', script)(api, name => name === 'expo-secure-store' ? secureStore : {});
  return api;
}

const pair = { accessToken: 'temporary', refreshToken: 'rotated', expiresAt: Date.now() + 60000 };

// Check device-only persistence and legacy migration after the next successful refresh.
test('mobile access tokens are never persisted by rotation', async () => {
  let stored = JSON.stringify({ ...pair, refreshToken: 'old' });
  const native = {
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 9,
    getItemAsync: async () => stored,
    setItemAsync: async (_key, value, options) => {
      assert.equal(options.keychainAccessible, 9);
      stored = value;
    },
  };
  const vault = loadStorage(native);
  assert.equal(await vault.readRefreshToken(), 'old');
  await vault.saveTokens(pair);
  assert.deepEqual(JSON.parse(stored), { refreshToken: 'rotated' });
  assert.equal((await vault.readTokens()).accessToken, 'temporary');
  assert.equal(await loadStorage(native).readTokens(), null);
});

// Pause a native write and ensure sign-out wins even after that write completes.
test('a delayed credential write cannot restore a signed-out account', async () => {
  const gate = Promise.withResolvers();
  let stored;
  const vault = loadStorage({
    setItemAsync: async (_key, value) => { await gate.promise; stored = value; },
    deleteItemAsync: async () => { stored = null; },
  });
  const delayed = vault.saveTokens(pair);
  await Promise.resolve();
  const logout = vault.clearTokens();
  gate.resolve();
  await assert.rejects(delayed, /Session changed/);
  await logout;
  assert.equal(await vault.readTokens(), null);
  assert.equal(stored, null);
});
