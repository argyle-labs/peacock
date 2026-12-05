import { strict as assert } from 'node:assert';
import { it } from 'node:test';
import { check } from './coverage.mjs';

const native = repo => ({ state: 'pending', repo, flow: 'sign-in.yaml', screen: 'SignInScreen' });
const entry = status => ({
  status,
  web: { state: 'spec', journey: 'ui/packages/app/e2e/journey-sign-in.spec.ts' },
  ios: native('argyle-labs/orca-ios'),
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
  assert.deepEqual(check(input('done')), [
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
