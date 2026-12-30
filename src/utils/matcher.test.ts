import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeProfileCompleteness,
  deriveVerdict,
  detectSourcePlatform,
  extractSourceNameFromUrl,
  filterAndSortJobs,
  isSafeHttpUrl,
  parseCsvList,
  splitRawPosts,
  validateSourceUrl,
} from './matcher';
import { INITIAL_MATCHES, INITIAL_PROFILE } from '../data/seedData';

test('isSafeHttpUrl allows http/https and rejects javascript/data', () => {
  assert.equal(isSafeHttpUrl('https://www.facebook.com/groups/dhakatuitionhub'), true);
  assert.equal(isSafeHttpUrl('http://example.com/feed.xml'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeHttpUrl(''), false);
});

test('validateSourceUrl normalizes bare domains and rejects invalid URLs', () => {
  const bare = validateSourceUrl('facebook.com/groups/mytutors');
  assert.equal(bare.valid, true);
  assert.equal(bare.normalized, 'https://facebook.com/groups/mytutors');

  const empty = validateSourceUrl('   ');
  assert.equal(empty.valid, false);

  const jsScheme = validateSourceUrl('javascript:void(0)');
  assert.equal(jsScheme.valid, false);
});

test('detectSourcePlatform recognizes Facebook groups, pages, WhatsApp, Telegram, and web feeds', () => {
  assert.equal(detectSourcePlatform('https://www.facebook.com/groups/dhakatuition'), 'facebook_group');
  assert.equal(detectSourcePlatform('https://m.facebook.com/groups/123456'), 'facebook_group');
  assert.equal(detectSourcePlatform('https://www.facebook.com/olevelbd'), 'facebook_page');
  assert.equal(detectSourcePlatform('https://chat.whatsapp.com/abc123'), 'whatsapp');
  assert.equal(detectSourcePlatform('https://t.me/stemtuition'), 'telegram');
  assert.equal(detectSourcePlatform('https://tutorboard.org/rss.xml'), 'web_feed');
});

test('extractSourceNameFromUrl creates readable names', () => {
  assert.equal(
    extractSourceNameFromUrl('https://www.facebook.com/groups/dhaka-tuition_hub'),
    'Dhaka Tuition Hub',
  );
  assert.equal(
    extractSourceNameFromUrl('https://www.facebook.com/groups/9876543210'),
    'Facebook Group 3210',
  );
});

test('splitRawPosts handles separator lines and blank-line paragraphs', () => {
  const byDash = splitRawPosts(
    'Post one: need Math tutor in Dhanmondi.\n---\nPost two: need Physics tutor in Banani.',
  );
  assert.equal(byDash.length, 2);

  const byBlank = splitRawPosts(
    'Post alpha: urgent HSC Chemistry tutor needed in Gulshan.\n\nPost beta: online SAT Math tutor needed via Zoom.',
  );
  assert.equal(byBlank.length, 2);

  assert.equal(splitRawPosts('').length, 0);
});

test('deriveVerdict maps numeric scores to expected tiers', () => {
  assert.equal(deriveVerdict(95), 'strong');
  assert.equal(deriveVerdict(82), 'strong');
  assert.equal(deriveVerdict(70), 'good');
  assert.equal(deriveVerdict(50), 'partial');
  assert.equal(deriveVerdict(20), 'skip');
});

test('filterAndSortJobs filters by verdict, status, query, and sorts by salary', () => {
  const strongOnly = filterAndSortJobs(INITIAL_MATCHES, {
    query: '',
    filter: 'strong',
    sourceId: 'all',
    sortBy: 'score',
  });
  assert.ok(strongOnly.length >= 2);
  assert.ok(strongOnly.every((j) => j.verdict === 'strong'));

  const bySalary = filterAndSortJobs(INITIAL_MATCHES, {
    query: 'Banani',
    filter: 'all',
    sourceId: 'all',
    sortBy: 'salary',
  });
  assert.equal(bySalary.length, 1);
  assert.equal(bySalary[0].id, 'job-102');

  const savedOnly = filterAndSortJobs(INITIAL_MATCHES, {
    query: '',
    filter: 'saved',
    sourceId: 'all',
    sortBy: 'score',
  });
  assert.equal(savedOnly.every((j) => j.status === 'saved'), true);
});

test('computeProfileCompleteness and parseCsvList behave accurately', () => {
  assert.equal(computeProfileCompleteness(INITIAL_PROFILE), 100);
  assert.deepEqual(parseCsvList('Dhanmondi, Banani, Dhanmondi\nGulshan;'), [
    'Dhanmondi',
    'Banani',
    'Gulshan',
  ]);
});
