import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_CATEGORY,
  buildAppHash,
  extractHostname,
  filterApps,
  getCategories,
  parseHashRoute,
  parseInitialAppRoute,
  recordRecentApp,
  resolveRecentApps,
  sanitizeExternalUrl,
  slugifyAppId,
  validateAppDraft,
} from './hub';
import { DEFAULT_APPS } from '../config/apps';

test('DEFAULT_APPS contains all 5 original EduZone apps plus internal EduZone AI', () => {
  assert.equal(DEFAULT_APPS.length, 6);
  const externalApps = DEFAULT_APPS.filter((app) => !app.isInternal);
  assert.equal(externalApps.length, 5);
  for (const app of externalApps) {
    assert.ok(app.id.length > 0);
    assert.ok(app.name.length > 0);
    assert.ok(app.category.length > 0);
    assert.notEqual(sanitizeExternalUrl(app.url), null);
  }
  const aiApp = DEFAULT_APPS.find((app) => app.id === 'eduzone-ai');
  assert.ok(aiApp);
  assert.equal(aiApp.isInternal, true);
  assert.equal(aiApp.route, '/eduzone-ai');
  assert.equal(aiApp.category, 'AI Assistant');
  assert.equal(aiApp.icon, 'sparkles');
});

test('sanitizeExternalUrl accepts https/http and blocks unsafe protocols', () => {
  assert.equal(
    sanitizeExternalUrl('https://ez-kamus-online.vercel.app/'),
    'https://ez-kamus-online.vercel.app/',
  );
  assert.equal(
    sanitizeExternalUrl('ez-kamus-online.vercel.app'),
    'https://ez-kamus-online.vercel.app/',
  );
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('data:text/html,hi'), null);
  assert.equal(sanitizeExternalUrl('not a url'), null);
  assert.equal(sanitizeExternalUrl('   '), null);
});

test('validateAppDraft flags missing fields and invalid URLs', () => {
  const empty = validateAppDraft({
    name: '',
    description: '',
    category: '',
    url: '',
    icon: 'globe',
  });
  assert.equal(empty.valid, false);
  assert.ok(empty.errors.name);
  assert.ok(empty.errors.url);
  assert.ok(empty.errors.category);

  const badUrl = validateAppDraft({
    name: 'Catatan',
    description: 'Alat belajar',
    category: 'Edukasi',
    url: 'javascript:void(0)',
    icon: 'file-text',
  });
  assert.equal(badUrl.valid, false);
  assert.ok(badUrl.errors.url);
  assert.equal(badUrl.errors.name, undefined);

  const valid = validateAppDraft({
    name: 'EduZone Matematika',
    description: 'Latihan berhitung',
    category: 'Edukasi',
    url: 'https://math-eduzone.vercel.app',
    icon: 'calculator',
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.normalizedUrl, 'https://math-eduzone.vercel.app/');
});

test('slugifyAppId generates unique kebab-case IDs', () => {
  assert.equal(slugifyAppId('EduZone Matematika!', []), 'eduzone-matematika');
  assert.equal(
    slugifyAppId('EduZone Kamus', ['eduzone-kamus']),
    'eduzone-kamus-2',
  );
  assert.equal(
    slugifyAppId('EduZone Kamus', ['eduzone-kamus', 'eduzone-kamus-2']),
    'eduzone-kamus-3',
  );
});

test('getCategories puts Semua first and deduplicates categories', () => {
  const categories = getCategories(DEFAULT_APPS);
  assert.deepEqual(categories, [
    ALL_CATEGORY,
    'Edukasi',
    'Permainan Edukasi',
    'Kamus Online',
    'AI Assistant',
  ]);
});

test('filterApps filters by search query across name/description and by category', () => {
  const byKamus = filterApps(DEFAULT_APPS, 'kamus', ALL_CATEGORY);
  assert.deepEqual(
    byKamus.map((a) => a.id),
    ['eduzone-linguaflow', 'eduzone-kamus'],
  );

  const byDesc = filterApps(DEFAULT_APPS, 'susun huruf', ALL_CATEGORY);
  assert.deepEqual(
    byDesc.map((a) => a.id),
    ['eduzone-komodo-word-save'],
  );

  const byCategory = filterApps(DEFAULT_APPS, '', 'Permainan Edukasi');
  assert.deepEqual(
    byCategory.map((a) => a.id),
    ['eduzone-quiz', 'eduzone-komodo-word-save'],
  );

  const combined = filterApps(DEFAULT_APPS, 'komodo', 'Permainan Edukasi');
  assert.deepEqual(
    combined.map((a) => a.id),
    ['eduzone-komodo-word-save'],
  );

  const none = filterApps(DEFAULT_APPS, 'fisika kuantum', ALL_CATEGORY);
  assert.equal(none.length, 0);
});

test('recordRecentApp deduplicates, moves latest to front, and enforces max items', () => {
  let recents = recordRecentApp([], 'a', 3);
  recents = recordRecentApp(recents, 'b', 3);
  recents = recordRecentApp(recents, 'c', 3);
  assert.deepEqual(recents, ['c', 'b', 'a']);

  recents = recordRecentApp(recents, 'a', 3);
  assert.deepEqual(recents, ['a', 'c', 'b']);

  recents = recordRecentApp(recents, 'd', 3);
  assert.deepEqual(recents, ['d', 'a', 'c']);
});

test('resolveRecentApps drops deleted app IDs gracefully', () => {
  const resolved = resolveRecentApps(
    ['eduzone-kamus', 'deleted-app-id', 'eduzone-quiz'],
    DEFAULT_APPS,
  );
  assert.deepEqual(
    resolved.map((a) => a.id),
    ['eduzone-kamus', 'eduzone-quiz'],
  );
});

test('parseHashRoute, parseInitialAppRoute, and buildAppHash round-trip cleanly', () => {
  assert.equal(parseHashRoute(''), null);
  assert.equal(parseHashRoute('#'), null);
  assert.equal(parseHashRoute('#app/eduzone-kamus'), 'eduzone-kamus');
  assert.equal(parseHashRoute('#/app/eduzone-kamus'), 'eduzone-kamus');
  assert.equal(parseHashRoute('#/eduzone-ai'), 'eduzone-ai');
  assert.equal(parseInitialAppRoute('/eduzone-ai', ''), 'eduzone-ai');
  assert.equal(parseInitialAppRoute('/', '#/eduzone-ai'), 'eduzone-ai');
  assert.equal(buildAppHash(null), '#');
  assert.equal(buildAppHash('eduzone-kamus'), '#app/eduzone-kamus');
  assert.equal(buildAppHash('eduzone-ai'), '#/eduzone-ai');
});

test('extractHostname removes www prefix and returns clean host', () => {
  assert.equal(
    extractHostname('https://www.ez-kamus-online.vercel.app/belajar'),
    'ez-kamus-online.vercel.app',
  );
});

test('validateAppDraft returns localized English errors when locale is en', () => {
  const result = validateAppDraft(
    {
      name: '',
      description: '',
      category: '',
      url: 'invalid-url',
      icon: 'globe',
    },
    'en',
  );
  assert.equal(result.valid, false);
  assert.equal(result.errors.name, 'App name is required.');
  assert.equal(result.errors.category, 'Category is required.');
  assert.match(result.errors.url ?? '', /valid URL/i);
});

