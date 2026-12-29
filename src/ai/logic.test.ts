import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBackupPayload,
  deriveConversationTitle,
  filterConversations,
  filterCreations,
  formatBytes,
  formatConversationAsMarkdown,
  parseAndValidateBackup,
  sanitizeDownloadFilename,
  stripDataUrlPrefix,
} from './logic.ts';
import type { Conversation, CreationItem } from './types.ts';

const SAMPLE_CONV: Conversation = {
  id: 'conv-1',
  title: 'Photosynthesis Guide',
  model: 'gemini-helium',
  createdAt: 1000,
  updatedAt: 2000,
  messages: [
    { id: 'm1', role: 'user', content: 'Explain photosynthesis briefly.', createdAt: 1000 },
    { id: 'm2', role: 'assistant', content: 'Plants convert sunlight into energy.', createdAt: 2000, model: 'gemini-helium' },
  ],
};

const SAMPLE_CREATIONS: CreationItem[] = [
  {
    id: 'cr-1',
    category: 'image',
    title: 'Solar System Poster',
    prompt: 'Colorful educational poster of planets',
    model: 'gemini-3.1-flash-lite-image',
    createdAt: 1000,
    updatedAt: 3000,
  },
  {
    id: 'cr-2',
    category: 'document',
    title: 'Biology Summary',
    textContent: 'Key terms from chapter 2',
    createdAt: 1000,
    updatedAt: 2500,
  },
  {
    id: 'cr-3',
    category: 'audio',
    title: 'English Listening Clip',
    prompt: 'Welcome to EduZone AI',
    createdAt: 1000,
    updatedAt: 1500,
  },
];

test('deriveConversationTitle trims whitespace and truncates cleanly', () => {
  assert.equal(deriveConversationTitle('   '), 'New Conversation');
  assert.equal(deriveConversationTitle('Hello   world\nfrom AI'), 'Hello world from AI');
  const longTitle = deriveConversationTitle('a'.repeat(80), 20);
  assert.equal(longTitle.length, 20);
  assert.ok(longTitle.endsWith('…'));
});

test('formatConversationAsMarkdown includes title, model, and message turns', () => {
  const md = formatConversationAsMarkdown(SAMPLE_CONV);
  assert.match(md, /# Photosynthesis Guide/);
  assert.match(md, /gemini-helium/);
  assert.match(md, /Explain photosynthesis briefly\./);
  assert.match(md, /Plants convert sunlight into energy\./);
});

test('backup payload round-trips and rejects malformed JSON or wrong schema', () => {
  const payload = buildBackupPayload([SAMPLE_CONV], SAMPLE_CREATIONS);
  const serialized = JSON.stringify(payload);
  const parsed = parseAndValidateBackup(serialized);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.payload.conversations.length, 1);
    assert.equal(parsed.payload.creations.length, 3);
  }

  assert.equal(parseAndValidateBackup('{broken').ok, false);
  assert.equal(parseAndValidateBackup(JSON.stringify({ app: 'other', version: 1 })).ok, false);
  assert.equal(parseAndValidateBackup(JSON.stringify({ app: 'eduzone-ai', version: 1 })).ok, false);
});

test('filterConversations searches titles and message bodies sorted by recency', () => {
  const older: Conversation = {
    ...SAMPLE_CONV,
    id: 'conv-old',
    title: 'Math Algebra',
    updatedAt: 500,
    messages: [{ id: 'm3', role: 'user', content: 'Quadratic formula', createdAt: 500 }],
  };
  const all = filterConversations([older, SAMPLE_CONV], '');
  assert.deepEqual(all.map((c) => c.id), ['conv-1', 'conv-old']);
  assert.deepEqual(filterConversations([older, SAMPLE_CONV], 'quadratic').map((c) => c.id), ['conv-old']);
  assert.deepEqual(filterConversations([older, SAMPLE_CONV], 'sunlight').map((c) => c.id), ['conv-1']);
});

test('filterCreations filters by category and keyword', () => {
  assert.equal(filterCreations(SAMPLE_CREATIONS, '', 'all').length, 3);
  assert.deepEqual(filterCreations(SAMPLE_CREATIONS, '', 'image').map((c) => c.id), ['cr-1']);
  assert.deepEqual(filterCreations(SAMPLE_CREATIONS, 'chapter 2', 'all').map((c) => c.id), ['cr-2']);
  assert.equal(filterCreations(SAMPLE_CREATIONS, 'chapter 2', 'audio').length, 0);
});

test('formatBytes, sanitizeDownloadFilename, and stripDataUrlPrefix work reliably', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatBytes(2 * 1024 * 1024), '2.00 MB');

  assert.equal(sanitizeDownloadFilename('My Poster (Final)!'), 'my-poster-final');
  assert.equal(sanitizeDownloadFilename('   ', 'fallback'), 'fallback');

  assert.equal(stripDataUrlPrefix('data:image/png;base64,abc123'), 'abc123');
  assert.equal(stripDataUrlPrefix('plainbase64'), 'plainbase64');
});
