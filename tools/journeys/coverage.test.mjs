import { strict as assert } from 'node:assert';
import { it } from 'node:test';
import { check } from './coverage.mjs';

/**
 * @param {string} repo
 * @param {string} state
 */
const native = (repo, state = 'pending') => ({
  state,
  repo,
  flow: 'sign-in.yaml',
  screen: 'SignInScreen',
  exception: /** @type {string | undefined} */ (`https://gitea.scottkey.me/${repo}/issues/1`),
});
const entry = status => ({
  status,
  web: { state: 'spec', journey: 'ui/packages/app/e2e/journey-sign-in.spec.ts' },
  ios: native('argyle-labs/orca-ios', 'scaffolded'),
  android: native('argyle-labs/orca-android'),
  macos: { state: 'pending', screen: 'SignInScreen' },
});
const input = status => ({
  coverage: { 'accounts/sign-in': entry(status) },
  steps: { 'accounts/sign-in': { steps: ['empty'], content: { empty: { must: ['Sign in'] } } } },
  stories: ['accounts/sign-in'],
  exists: () => true,
});

it('accepts an in-progress story with pending native paths', () => {
  assert.deepEqual(check(input('in-progress')), []);
});

it('fails a done story that still has a pending path', () => {
  const done = input('done');
  done.coverage['accounts/sign-in'].ios.state = 'pending';
  assert.deepEqual(check(done), [
    'accounts/sign-in: marked done but the ios path is pending',
    'accounts/sign-in: marked done but the android path is pending',
    'accounts/sign-in: marked done but the macos path is pending',
  ]);
});

it('fails a story with no coverage entry', () => {
  const missing = { ...input('in-progress'), stories: ['accounts/sign-in', 'systems/see-systems'] };
  assert.deepEqual(check(missing), ['systems/see-systems: no entry in coverage.json']);
});

it('fails a step that declares no required content', () => {
  const bare = { ...input('in-progress'), steps: { 'accounts/sign-in': { steps: ['empty'] } } };
  assert.deepEqual(check(bare), ['accounts/sign-in: step empty declares no required content']);
});

it('fails a malformed macos path', () => {
  const malformed = input('in-progress');
  malformed.coverage['accounts/sign-in'].macos = { state: 'built' };
  assert.deepEqual(check(malformed), ['accounts/sign-in: macos state must be spec or pending']);
  malformed.coverage['accounts/sign-in'].macos = { state: 'pending' };
  assert.deepEqual(check(malformed), ['accounts/sign-in: macos needs a screen']);
});

it('fails a done story with macos at spec before a macOS repo or flow exists', () => {
  const done = input('done');
  for (const platform of ['ios', 'android']) done.coverage['accounts/sign-in'][platform].state = 'spec';
  done.coverage['accounts/sign-in'].macos = { state: 'spec', screen: 'SignInScreen' };
  assert.deepEqual(check(done), [
    'accounts/sign-in: macos must be pending until a macOS repo or flow exists',
  ]);
});

void it('fails a web screen whose native path is not built and has no tracked exception', () => {
  for (const platform of /** @type {const} */ (['ios', 'android'])) {
    for (const state of ['pending', 'scaffolded']) {
      const drifted = input('in-progress');
      const path = drifted.coverage['accounts/sign-in'][platform];
      path.state = state;
      path.exception = undefined;
      assert.deepEqual(check(drifted), [
        `accounts/sign-in: web screen exists but ${platform} is ${state}; build it or set ${platform}.exception to its tracking issue`,
      ]);
    }
  }
});

void it('fails an exception that is not a gitea.scottkey.me issue URL, wherever it is', () => {
  for (const url of ['later', 'https://gitea.example.com/argyle-labs/orca-ios/issues/7']) {
    const bad = input('in-progress');
    bad.coverage['accounts/sign-in'].ios.state = 'done';
    bad.coverage['accounts/sign-in'].ios.exception = url;
    assert.equal(check(bad).length, 1);
    assert.match(check(bad)[0] ?? '', /ios\.exception must be a/);
  }
});

void it('fails a done story with a scaffolded path', () => {
  const done = input('done');
  done.coverage['accounts/sign-in'].android.state = 'done';
  done.coverage['accounts/sign-in'].macos.state = 'spec';
  assert.deepEqual(check(done), [
    'accounts/sign-in: marked done but the ios path is scaffolded',
    'accounts/sign-in: macos must be pending until a macOS repo or flow exists',
  ]);
});

void it('accepts a done ios path but no scaffolded macos', () => {
  const built = input('in-progress');
  built.coverage['accounts/sign-in'].ios.state = 'done';
  assert.deepEqual(check(built), []);
  built.coverage['accounts/sign-in'].macos.state = 'scaffolded';
  assert.deepEqual(check(built), ['accounts/sign-in: macos state must be spec or pending']);
});
