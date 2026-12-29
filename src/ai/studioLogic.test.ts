import assert from 'node:assert/strict';
import test from 'node:test';
import {
  detectVisualTopic,
  escapeXml,
  extractTitleAndSubtitle,
  findActiveScene,
  getImageCanvasDimensions,
  getTotalVideoDuration,
  getVideoCanvasDimensions,
  parseScriptToScenes,
  pickSupportedVideoFormat,
  recommendPaletteForTopic,
  supportsNativeMp4,
  wrapCanvasLines,
} from './studioLogic.ts';

test('detectVisualTopic classifies Indonesian and English educational prompts', () => {
  assert.equal(detectVisualTopic('Ilustrasi tata surya dan planet Mars di luar angkasa'), 'space');
  assert.equal(detectVisualTopic('Siklus fotosintesis pada tumbuhan hijau di hutan'), 'nature');
  assert.equal(detectVisualTopic('Struktur atom dan reaksi kimia di laboratorium'), 'science');
  assert.equal(detectVisualTopic('Ekosistem terumbu karang dan ikan di laut'), 'ocean');
  assert.equal(detectVisualTopic('Rumus geometri segitiga matematika'), 'math');
  assert.equal(detectVisualTopic('Cute mascot robot character'), 'character');
  assert.equal(detectVisualTopic('Belajar efektif setiap hari'), 'education');
});

test('recommendPaletteForTopic returns valid theme IDs', () => {
  assert.equal(recommendPaletteForTopic('space'), 'royal-violet');
  assert.equal(recommendPaletteForTopic('nature'), 'emerald-bio');
  assert.equal(recommendPaletteForTopic('story'), 'warm-paper');
});

test('extractTitleAndSubtitle splits multi-sentence and long prompts cleanly', () => {
  const r1 = extractTitleAndSubtitle('Fotosintesis Tumbuhan. Tumbuhan mengubah cahaya menjadi energi.', 'Fallback');
  assert.equal(r1.title, 'Fotosintesis Tumbuhan.');
  assert.match(r1.subtitle, /mengubah cahaya/);

  const r2 = extractTitleAndSubtitle('', 'Judul Default');
  assert.equal(r2.title, 'Judul Default');
  assert.equal(r2.subtitle, '');
});

test('canvas dimensions return expected aspect ratios', () => {
  assert.deepEqual(getImageCanvasDimensions('16:9'), { width: 1280, height: 720 });
  assert.deepEqual(getImageCanvasDimensions('9:16'), { width: 720, height: 1280 });
  assert.deepEqual(getImageCanvasDimensions('1:1'), { width: 1024, height: 1024 });
  assert.deepEqual(getVideoCanvasDimensions('1:1'), { width: 720, height: 720 });
});

test('parseScriptToScenes splits script paragraphs and calculates timeline correctly', () => {
  const script = `Scene 1: Mengenal Fotosintesis\nProses tumbuhan membuat makanan sendiri dengan cahaya matahari.\n\nScene 2: Reaksi Terang\nTerjadi di tilakoid dan menghasilkan oksigen.\n\nScene 3: Kesimpulan\nFotosintesis menjaga kehidupan di Bumi.`;
  const scenes = parseScriptToScenes(script, 4);
  assert.equal(scenes.length, 3);
  assert.equal(scenes[0].title, 'Mengenal Fotosintesis');
  assert.match(scenes[0].subtitle, /cahaya matahari/);
  assert.equal(getTotalVideoDuration(scenes), 12);

  const at5 = findActiveScene(scenes, 5);
  assert.equal(at5?.index, 1);
  assert.equal(at5?.localTime, 1);

  const atEnd = findActiveScene(scenes, 99);
  assert.equal(atEnd?.index, 2);
  assert.equal(atEnd?.progress, 1);
});

test('pickSupportedVideoFormat picks preferred WebM codec and reports MP4 support honestly', () => {
  const vp9Only = pickSupportedVideoFormat((m) => m === 'video/webm;codecs=vp9');
  assert.equal(vp9Only?.extension, 'webm');
  assert.equal(vp9Only?.mimeType, 'video/webm;codecs=vp9');

  const none = pickSupportedVideoFormat(() => false);
  assert.equal(none, null);
  assert.equal(supportsNativeMp4((m) => m === 'video/mp4'), true);
  assert.equal(supportsNativeMp4((m) => m.includes('webm')), false);
});

test('wrapCanvasLines and escapeXml handle edge cases safely', () => {
  const lines = wrapCanvasLines('Belajar sains dan teknologi bersama EduZone AI setiap hari', 20, 2);
  assert.equal(lines.length, 2);
  assert.ok(lines[1].endsWith('…'));
  assert.equal(escapeXml('<tag attr="x"> & \'y\''), '&lt;tag attr=&quot;x&quot;&gt; &amp; &#39;y&#39;');
});
