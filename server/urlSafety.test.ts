import test from 'node:test';
import assert from 'node:assert/strict';
import { isBlockedHostnameOrIp, isFacebookHost, validatePublicFetchUrl } from './urlSafety';

test('blocks loopback, private, and cloud metadata endpoints', () => {
  assert.equal(isBlockedHostnameOrIp('localhost'), true);
  assert.equal(isBlockedHostnameOrIp('127.0.0.1'), true);
  assert.equal(isBlockedHostnameOrIp('169.254.169.254'), true);
  assert.equal(isBlockedHostnameOrIp('10.0.0.5'), true);
  assert.equal(isBlockedHostnameOrIp('172.16.10.1'), true);
  assert.equal(isBlockedHostnameOrIp('192.168.1.1'), true);
  assert.equal(isBlockedHostnameOrIp('::1'), true);
  assert.equal(isBlockedHostnameOrIp('metadata.google.internal'), true);
  assert.equal(isBlockedHostnameOrIp('www.facebook.com'), false);
  assert.equal(isBlockedHostnameOrIp('tutorboard.example.org'), false);
});

test('validatePublicFetchUrl enforces http/https and public hosts', () => {
  assert.equal(validatePublicFetchUrl('http://127.0.0.1:3000/api').allowed, false);
  assert.equal(validatePublicFetchUrl('file:///etc/passwd').allowed, false);
  assert.equal(validatePublicFetchUrl('https://example.org/rss.xml').allowed, true);
});

test('isFacebookHost accurately detects Facebook domains', () => {
  assert.equal(isFacebookHost('www.facebook.com'), true);
  assert.equal(isFacebookHost('m.facebook.com'), true);
  assert.equal(isFacebookHost('fb.com'), true);
  assert.equal(isFacebookHost('notfacebook.com'), false);
});
