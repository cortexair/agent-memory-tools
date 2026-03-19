const { MemoryManager } = require('../lib/memory.js');
const fs = require('fs');
const path = require('path');
const os = require('os');

// ─────────────────────────────────────────────────────────────────────────────
// Test utilities
// ─────────────────────────────────────────────────────────────────────────────

const assert = (condition, message) => {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
};

const assertEqual = (actual, expected, message) => {
  if (actual !== expected) {
    throw new Error(`${message}: expected "${expected}", got "${actual}"`);
  }
};

const assertIncludes = (arr, item, message) => {
  if (!arr.includes(item)) {
    throw new Error(`${message}: ${JSON.stringify(arr)} does not include "${item}"`);
  }
};

const assertThrows = async (fn, message) => {
  try {
    await fn();
    throw new Error(`${message}: expected an error to be thrown`);
  } catch (e) {
    if (e.message.startsWith(message + ': expected an error')) throw e;
    // Expected
  }
};

// Test runner
let passed = 0;
let failed = 0;

const test = async (name, fn) => {
  try {
    await fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (e) {
    console.log(`  ✗ ${name}`);
    console.log(`    ${e.message}`);
    failed++;
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// Setup
// ─────────────────────────────────────────────────────────────────────────────

const testDir = path.join(os.tmpdir(), `mem-test-${Date.now()}`);

const cleanup = () => {
  if (fs.existsSync(testDir)) {
    fs.rmSync(testDir, { recursive: true });
  }
};

// Helper: create a memory file with specific content
const createFile = (mem, dateStr, entries = []) => {
  const filePath = path.join(mem.memoryDir, `${dateStr}.md`);
  let content = `# ${dateStr}\n\n## Timeline\n`;
  for (const [time, text] of entries) {
    content += `\n- **${time}** — ${text}\n`;
  }
  content += '\n## Notes\n\n';
  fs.writeFileSync(filePath, content);
  return filePath;
};

// ─────────────────────────────────────────────────────────────────────────────
// Run all tests
// ─────────────────────────────────────────────────────────────────────────────

(async () => {
  console.log('\n📊 agent-memory-tools tests\n');
  console.log(`Test directory: ${testDir}\n`);

  // ─────────────────────────────────────────────────────────────────────────────
  console.log('Date Utilities');
  // ─────────────────────────────────────────────────────────────────────────────

  await test('parseDate: today', () => {
    const mem = new MemoryManager(testDir);
    assertEqual(mem.parseDate('today'), mem.getDateString(), 'today returns current date');
  });

  await test('parseDate: yesterday', () => {
    const mem = new MemoryManager(testDir);
    const expected = new Date();
    expected.setDate(expected.getDate() - 1);
    assertEqual(mem.parseDate('yesterday'), mem.getDateString(expected), 'yesterday calculation');
  });

  await test('parseDate: -N days ago', () => {
    const mem = new MemoryManager(testDir);
    const expected = new Date();
    expected.setDate(expected.getDate() - 7);
    assertEqual(mem.parseDate('-7'), mem.getDateString(expected), '-7 days calculation');
  });

  await test('parseDate: -0 is today', () => {
    const mem = new MemoryManager(testDir);
    assertEqual(mem.parseDate('-0'), mem.getDateString(), '-0 is today');
  });

  await test('parseDate: full date passthrough', () => {
    const mem = new MemoryManager(testDir);
    assertEqual(mem.parseDate('2026-02-10'), '2026-02-10', 'full date passthrough');
  });

  await test('parseDate: partial MM-DD', () => {
    const mem = new MemoryManager(testDir);
    const year = new Date().getFullYear();
    assertEqual(mem.parseDate('02-10'), `${year}-02-10`, 'MM-DD uses current year');
  });

  await test('parseDate: single digit day', () => {
    const mem = new MemoryManager(testDir);
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    assertEqual(mem.parseDate('5'), `${year}-${month}-05`, 'DD uses current year/month');
  });

  await test('parseDate: invalid returns null', () => {
    const mem = new MemoryManager(testDir);
    assertEqual(mem.parseDate('invalid'), null, 'invalid date returns null');
    assertEqual(mem.parseDate('not-a-date'), null, 'not-a-date returns null');
  });

  await test('parseDate: null/undefined handled', () => {
    const mem = new MemoryManager(testDir);
    assertEqual(mem.parseDate(null), null, 'null returns null');
    assertEqual(mem.parseDate(undefined), null, 'undefined returns null');
  });

  await test('isDateInRange: in range', () => {
    const mem = new MemoryManager(testDir);
    assert(mem.isDateInRange('2026-02-05', '2026-02-01', '2026-02-10'), 'in range');
  });

  await test('isDateInRange: before range', () => {
    const mem = new MemoryManager(testDir);
    assert(!mem.isDateInRange('2026-01-15', '2026-02-01', '2026-02-10'), 'before range');
  });

  await test('isDateInRange: after range', () => {
    const mem = new MemoryManager(testDir);
    assert(!mem.isDateInRange('2026-02-15', '2026-02-01', '2026-02-10'), 'after range');
  });

  await test('isDateInRange: no bounds', () => {
    const mem = new MemoryManager(testDir);
    assert(mem.isDateInRange('2026-02-05', null, null), 'no bounds always true');
  });

  await test('isDateInRange: boundary dates included', () => {
    const mem = new MemoryManager(testDir);
    assert(mem.isDateInRange('2026-02-01', '2026-02-01', '2026-02-10'), 'from boundary included');
    assert(mem.isDateInRange('2026-02-10', '2026-02-01', '2026-02-10'), 'to boundary included');
  });

  // ─────────────────────────────────────────────────────────────────────────────
  console.log('\nCore Operations');
  // ─────────────────────────────────────────────────────────────────────────────

  await test('init: creates directory', () => {
    cleanup();
    const mem = new MemoryManager(testDir);
    const result = mem.init();
    assert(result.created, 'should report created');
    assert(fs.existsSync(testDir), 'directory should exist');
    assert(fs.existsSync(result.todayFile), 'today file should exist');
  });

  await test('init: idempotent (no error on second call)', () => {
    const mem = new MemoryManager(testDir);
    const result = mem.init();
    assert(!result.created, 'should report not created on second call');
  });

  await test('today: returns file with date header', () => {
    const mem = new MemoryManager(testDir);
    const result = mem.today();
    assert(result.content.includes(mem.getDateString()), 'should contain date');
    assert(result.content.includes('## Timeline'), 'should contain Timeline');
    assert(result.content.includes('## Notes'), 'should contain Notes');
  });

  await test('add: appends entry with timestamp', () => {
    const mem = new MemoryManager(testDir);
    const result = mem.add('Test entry #test #feature');
    assert(result.entry.includes('Test entry'), 'entry contains text');
    assertIncludes(result.tags, 'test', 'tag extracted: test');
    assertIncludes(result.tags, 'feature', 'tag extracted: feature');
    const content = fs.readFileSync(result.path, 'utf8');
    assert(content.includes('Test entry'), 'file contains entry');
  });

  await test('add: custom timestamp', () => {
    const mem = new MemoryManager(testDir);
    const result = mem.add('Custom time entry', { timestamp: '09:30' });
    assert(result.entry.includes('09:30'), 'custom timestamp in entry');
    assertEqual(result.timestamp, '09:30', 'timestamp returned');
  });

  await test('add: multiple entries accumulate', () => {
    const mem = new MemoryManager(testDir);
    mem.add('First entry');
    mem.add('Second entry');
    mem.add('Third entry');
    const { content } = mem.today();
    assert(content.includes('First entry'), 'first entry present');
    assert(content.includes('Second entry'), 'second entry present');
    assert(content.includes('Third entry'), 'third entry present');
  });

  // ─────────────────────────────────────────────────────────────────────────────
  console.log('\nTag Extraction');
  // ─────────────────────────────────────────────────────────────────────────────

  await test('extractTags: basic tags', () => {
    const mem = new MemoryManager(testDir);
    const tags = mem.extractTags('Working on #project with #team');
    assertIncludes(tags, 'project', 'project tag');
    assertIncludes(tags, 'team', 'team tag');
  });

  await test('extractTags: deduplication (case-insensitive)', () => {
    const mem = new MemoryManager(testDir);
    const tags = mem.extractTags('#test #Test #TEST');
    assertEqual(tags.length, 1, 'deduped to one');
    assertIncludes(tags, 'test', 'normalized lowercase');
  });

  await test('extractTags: hyphen and underscore', () => {
    const mem = new MemoryManager(testDir);
    const tags = mem.extractTags('#my-project #feature_flag #v2');
    assertIncludes(tags, 'my-project', 'hyphen allowed');
    assertIncludes(tags, 'feature_flag', 'underscore allowed');
    assertIncludes(tags, 'v2', 'alphanumeric allowed');
  });

  await test('extractTags: ignores numeric-start tags', () => {
    const mem = new MemoryManager(testDir);
    const tags = mem.extractTags('#123start #-invalid');
    assertEqual(tags.length, 0, 'no valid tags from invalid patterns');
  });

  await test('extractTags: empty string returns empty array', () => {
    const mem = new MemoryManager(testDir);
    const tags = mem.extractTags('');
    assertEqual(tags.length, 0, 'empty string has no tags');
  });

  await test('extractTags: no tags in plain text', () => {
    const mem = new MemoryManager(testDir);
    const tags = mem.extractTags('plain text without hashtags');
    assertEqual(tags.length, 0, 'no tags in plain text');
  });

  // ─────────────────────────────────────────────────────────────────────────────
  console.log('\nSearch');
  // ─────────────────────────────────────────────────────────────────────────────

  await test('search: basic query finds entries', () => {
    const mem = new MemoryManager(testDir);
    const results = mem.search('entry');
    assert(results.length > 0, 'should find entries');
  });

  await test('search: tag filter', () => {
    const mem = new MemoryManager(testDir);
    const results = mem.search(null, { tags: 'test' });
    assert(results.length > 0, 'should find tagged entries');
  });

  await test('search: limit respected', () => {
    const mem = new MemoryManager(testDir);
    const results = mem.search('entry', { limit: 2 });
    assert(results.length <= 2, 'should respect limit');
  });

  await test('search: date range filter', () => {
    const mem = new MemoryManager(testDir);
    const today = mem.getDateString();
    const results = mem.search('entry', { from: today, to: today });
    results.forEach(r => assertEqual(r.date, today, 'result should be today'));
  });

  await test('search: no results for nonsense query', () => {
    const mem = new MemoryManager(testDir);
    const results = mem.search('xyzzy_no_match_here_12345');
    assertEqual(results.length, 0, 'no results for nonsense query');
  });

  await test('search: case-insensitive', () => {
    const mem = new MemoryManager(testDir);
    const lower = mem.search('test entry');
    const upper = mem.search('TEST ENTRY');
    assertEqual(lower.length, upper.length, 'case-insensitive search');
  });

  await test('search: result has required fields', () => {
    const mem = new MemoryManager(testDir);
    const results = mem.search('entry');
    if (results.length > 0) {
      const r = results[0];
      assert(r.file, 'has file');
      assert(r.date, 'has date');
      assert(typeof r.line === 'number', 'has line number');
      assert(r.text, 'has text');
      assert(Array.isArray(r.tags), 'has tags array');
    }
  });

  // ─────────────────────────────────────────────────────────────────────────────
  console.log('\nShow & Append');
  // ─────────────────────────────────────────────────────────────────────────────

  await test('show: today', () => {
    const mem = new MemoryManager(testDir);
    const result = mem.show('today');
    assert(result.exists, 'today should exist');
    assert(result.content.length > 0, 'should have content');
  });

  await test('show: nonexistent date returns exists=false', () => {
    const mem = new MemoryManager(testDir);
    const result = mem.show('2020-01-01');
    assert(!result.exists, 'should not exist');
    assertEqual(result.content, null, 'content is null');
  });

  await test('show: invalid date throws', async () => {
    const mem = new MemoryManager(testDir);
    await assertThrows(() => mem.show('not-a-date'), 'show invalid date');
  });

  await test('append: to specific date creates file', () => {
    const mem = new MemoryManager(testDir);
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = mem.getDateString(yesterday);

    const result = mem.append('yesterday', 'Backdated entry');
    assertEqual(result.date, yesterdayStr, 'should be yesterday');
    const content = fs.readFileSync(result.path, 'utf8');
    assert(content.includes('Backdated entry'), 'should contain entry');
  });

  await test('append: invalid date throws', async () => {
    const mem = new MemoryManager(testDir);
    await assertThrows(() => mem.append('not-a-date', 'text'), 'append invalid date');
  });

  // ─────────────────────────────────────────────────────────────────────────────
  console.log('\nStatistics');
  // ─────────────────────────────────────────────────────────────────────────────

  await test('stats: returns all fields', () => {
    const mem = new MemoryManager(testDir);
    const stats = mem.stats();
    assert(stats.totalFiles > 0, 'has files');
    assert(stats.totalEntries > 0, 'has entries');
    assert(stats.totalWords > 0, 'has words');
    assert(stats.dateRange, 'has date range');
    assert(typeof stats.averageEntriesPerDay === 'number', 'has avg entries/day');
    assert(typeof stats.averageWordsPerEntry === 'number', 'has avg words/entry');
    assert(typeof stats.streakCurrent === 'number', 'has current streak');
    assert(typeof stats.streakLongest === 'number', 'has longest streak');
    assert(Array.isArray(stats.tags), 'has tags array');
  });

  await test('stats: empty dir returns zeros', () => {
    const emptyDir = path.join(os.tmpdir(), `mem-empty-${Date.now()}`);
    fs.mkdirSync(emptyDir, { recursive: true });
    const mem = new MemoryManager(emptyDir);
    const stats = mem.stats();
    assertEqual(stats.totalFiles, 0, 'no files');
    assertEqual(stats.totalEntries, 0, 'no entries');
    assertEqual(stats.dateRange, null, 'no date range');
    fs.rmSync(emptyDir, { recursive: true });
  });

  await test('getTags: returns tag counts sorted by frequency', () => {
    const mem = new MemoryManager(testDir);
    const tags = mem.getTags();
    assert(Array.isArray(tags), 'is array');
    if (tags.length > 1) {
      assert(tags[0].count >= tags[1].count, 'sorted by count desc');
    }
    if (tags.length > 0) {
      assert(tags[0].tag, 'has tag');
      assert(typeof tags[0].count === 'number', 'has count');
    }
  });

  await test('recent: returns entries with date/time/text', () => {
    const mem = new MemoryManager(testDir);
    const recent = mem.recent(5);
    assert(Array.isArray(recent), 'is array');
    if (recent.length > 0) {
      assert(recent[0].date, 'has date');
      assert(recent[0].time, 'has time');
      assert(recent[0].text, 'has text');
    }
  });

  await test('recent: count limit respected', () => {
    const mem = new MemoryManager(testDir);
    const recent = mem.recent(2);
    assert(recent.length <= 2, 'respects count limit');
  });

  await test('calculateStreaks: consecutive days', () => {
    const mem = new MemoryManager(testDir);
    const today = mem.getDateString();
    const yesterday = mem.getDateString(new Date(Date.now() - 86400000));
    const { current, longest } = mem.calculateStreaks([`${today}.md`, `${yesterday}.md`]);
    assert(current >= 2, 'current streak is at least 2');
    assert(longest >= current, 'longest >= current');
  });

  await test('calculateStreaks: single file', () => {
    const mem = new MemoryManager(testDir);
    const today = mem.getDateString();
    const { current, longest } = mem.calculateStreaks([`${today}.md`]);
    assert(current >= 1, 'at least 1 day streak');
    assert(longest >= 1, 'longest at least 1');
  });

  // ─────────────────────────────────────────────────────────────────────────────
  console.log('\nExport JSON');
  // ─────────────────────────────────────────────────────────────────────────────

  await test('export: returns valid data structure', () => {
    const mem = new MemoryManager(testDir);
    const data = mem.export();
    assert(data.exportedAt, 'has exportedAt');
    assert(data.memoryDir, 'has memoryDir');
    assert(typeof data.totalFiles === 'number', 'has totalFiles');
    assert(Array.isArray(data.memories), 'has memories array');
    assert(data.memories.length > 0, 'has memories');
    assert(Array.isArray(data.memories[0].entries), 'memories have entries');
  });

  await test('export: to file writes JSON', () => {
    const mem = new MemoryManager(testDir);
    const output = path.join(testDir, 'export.json');
    const result = mem.export({ output });
    assertEqual(result.written, output, 'written to correct path');
    assert(fs.existsSync(output), 'file exists');
    const content = JSON.parse(fs.readFileSync(output, 'utf8'));
    assert(content.memories.length > 0, 'has memories');
  });

  await test('export: date range filter', () => {
    const mem = new MemoryManager(testDir);
    const today = mem.getDateString();
    const data = mem.export({ from: today, to: today });
    data.memories.forEach(m => assertEqual(m.date, today, 'only today'));
  });

  await test('export: full format includes raw', () => {
    const mem = new MemoryManager(testDir);
    const data = mem.export({ format: 'full' });
    if (data.memories.length > 0) {
      assert(data.memories[0].raw !== undefined, 'full format includes raw');
    }
  });

  // ─────────────────────────────────────────────────────────────────────────────
  console.log('\nExport Markdown');
  // ─────────────────────────────────────────────────────────────────────────────

  await test('exportMarkdown: returns content string', () => {
    const mem = new MemoryManager(testDir);
    const result = mem.exportMarkdown();
    assert(result.content, 'has content');
    assert(typeof result.files === 'number', 'has files count');
    assert(result.content.includes('# Memory Export'), 'has default title');
    assert(result.content.includes('Exported:'), 'has export timestamp');
  });

  await test('exportMarkdown: custom title', () => {
    const mem = new MemoryManager(testDir);
    const result = mem.exportMarkdown({ title: 'My Custom Title' });
    assert(result.content.includes('# My Custom Title'), 'has custom title');
  });

  await test('exportMarkdown: to file', () => {
    const mem = new MemoryManager(testDir);
    const output = path.join(testDir, 'export.md');
    const result = mem.exportMarkdown({ output });
    assertEqual(result.written, output, 'written to correct path');
    assert(fs.existsSync(output), 'file exists');
    const content = fs.readFileSync(output, 'utf8');
    assert(content.includes('# Memory Export'), 'file has title');
  });

  await test('exportMarkdown: date range filter', () => {
    const mem = new MemoryManager(testDir);
    const today = mem.getDateString();
    const result = mem.exportMarkdown({ from: today, to: today });
    assert(result.content.includes(today), 'includes today section');
  });

  await test('exportMarkdown: contains memory content', () => {
    const mem = new MemoryManager(testDir);
    const result = mem.exportMarkdown();
    // Should include the date headers from memory files
    assert(result.content.includes('## Timeline'), 'includes Timeline sections');
  });

  // ─────────────────────────────────────────────────────────────────────────────
  console.log('\nImport');
  // ─────────────────────────────────────────────────────────────────────────────

  await test('import: JSON format', () => {
    const importDir = path.join(os.tmpdir(), `mem-import-${Date.now()}`);
    fs.mkdirSync(importDir, { recursive: true });
    const srcMem = new MemoryManager(testDir);

    // Export to a temp file
    const exportFile = path.join(importDir, 'export.json');
    srcMem.export({ output: exportFile, format: 'full' });

    // Import into a fresh dir
    const destMem = new MemoryManager(importDir);
    const result = destMem.import(exportFile);
    assert(result.imported > 0, 'imported files');
    assertEqual(result.errors.length, 0, 'no errors');

    fs.rmSync(importDir, { recursive: true });
  });

  await test('import: skip existing without overwrite', () => {
    const importDir = path.join(os.tmpdir(), `mem-import2-${Date.now()}`);
    fs.mkdirSync(importDir, { recursive: true });
    const srcMem = new MemoryManager(testDir);

    const exportFile = path.join(importDir, 'export.json');
    srcMem.export({ output: exportFile, format: 'full' });

    const destMem = new MemoryManager(importDir);
    destMem.import(exportFile); // first import
    const result2 = destMem.import(exportFile); // second import, no overwrite
    assert(result2.skipped > 0, 'skipped existing files');

    fs.rmSync(importDir, { recursive: true });
  });

  await test('import: overwrite existing', () => {
    const importDir = path.join(os.tmpdir(), `mem-import3-${Date.now()}`);
    fs.mkdirSync(importDir, { recursive: true });
    const srcMem = new MemoryManager(testDir);

    const exportFile = path.join(importDir, 'export.json');
    srcMem.export({ output: exportFile, format: 'full' });

    const destMem = new MemoryManager(importDir);
    destMem.import(exportFile);
    const result2 = destMem.import(exportFile, { overwrite: true });
    assert(result2.imported > 0, 'overwrote existing files');
    assertEqual(result2.skipped, 0, 'none skipped');

    fs.rmSync(importDir, { recursive: true });
  });

  await test('import: single markdown file', () => {
    const importDir = path.join(os.tmpdir(), `mem-import4-${Date.now()}`);
    const srcDir = path.join(os.tmpdir(), `mem-import4-src-${Date.now()}`);
    fs.mkdirSync(importDir, { recursive: true });
    fs.mkdirSync(srcDir, { recursive: true });

    // Source file lives outside the dest dir to avoid conflict
    const mdFile = path.join(srcDir, '2026-01-15.md');
    fs.writeFileSync(mdFile, `# 2026-01-15\n\n## Timeline\n\n- **10:00** — Test entry\n\n## Notes\n\n`);

    const destMem = new MemoryManager(importDir);
    const result = destMem.import(mdFile);
    assertEqual(result.imported, 1, 'imported one file');
    assert(fs.existsSync(path.join(importDir, '2026-01-15.md')), 'file created in dest dir');

    fs.rmSync(importDir, { recursive: true });
    fs.rmSync(srcDir, { recursive: true });
  });

  await test('import: dry-run does not write files', () => {
    const importDir = path.join(os.tmpdir(), `mem-import5-${Date.now()}`);
    fs.mkdirSync(importDir, { recursive: true });
    const srcMem = new MemoryManager(testDir);

    const exportFile = path.join(importDir, 'export.json');
    srcMem.export({ output: exportFile, format: 'full' });

    const destMem = new MemoryManager(importDir);
    const result = destMem.import(exportFile, { dryRun: true });
    assert(result.imported > 0, 'dry-run reports what would be imported');

    // Verify no actual files were written (only the export.json we created exists)
    const mdFiles = fs.readdirSync(importDir).filter(f => f.match(/^\d{4}-\d{2}-\d{2}\.md$/));
    assertEqual(mdFiles.length, 0, 'no md files written in dry-run');

    fs.rmSync(importDir, { recursive: true });
  });

  await test('import: nonexistent file throws', async () => {
    const mem = new MemoryManager(testDir);
    await assertThrows(() => mem.import('/no/such/file.json'), 'import nonexistent file');
  });

  await test('import: invalid JSON throws', async () => {
    const mem = new MemoryManager(testDir);
    const badFile = path.join(testDir, 'bad.json');
    fs.writeFileSync(badFile, '{ invalid json }');
    await assertThrows(() => mem.import(badFile), 'import invalid JSON');
  });

  // ─────────────────────────────────────────────────────────────────────────────
  console.log('\nFuzzy Search');
  // ─────────────────────────────────────────────────────────────────────────────

  await test('fuzzyScore: exact substring scores 1.0', () => {
    const mem = new MemoryManager(testDir);
    assertEqual(mem.fuzzyScore('deploy', 'Deployed feature to production'), 1.0, 'exact substring = 1.0');
  });

  await test('fuzzyScore: no match scores 0', () => {
    const mem = new MemoryManager(testDir);
    assertEqual(mem.fuzzyScore('xyz', 'ab'), 0, 'no match = 0');
  });

  await test('fuzzyScore: subsequence match scores >0 <1', () => {
    const mem = new MemoryManager(testDir);
    const score = mem.fuzzyScore('dply', 'deploy feature');
    assert(score > 0 && score < 1, 'subsequence match between 0 and 1');
  });

  await test('fuzzyScore: empty query scores 0', () => {
    const mem = new MemoryManager(testDir);
    assertEqual(mem.fuzzyScore('', 'some text'), 0, 'empty query = 0');
  });

  await test('fuzzyScore: empty text scores 0', () => {
    const mem = new MemoryManager(testDir);
    assertEqual(mem.fuzzyScore('query', ''), 0, 'empty text = 0');
  });

  await test('fuzzySearch: finds exact matches', () => {
    const mem = new MemoryManager(testDir);
    // Add a known entry
    mem.add('fuzzy-search-target-entry #fuzzytag', { timestamp: '12:00' });
    const results = mem.fuzzySearch('fuzzy-search-target-entry');
    assert(results.length > 0, 'finds exact match');
    assert(results[0].score === 1.0, 'exact match scores 1.0');
  });

  await test('fuzzySearch: returns results sorted by score', () => {
    const mem = new MemoryManager(testDir);
    const results = mem.fuzzySearch('entry');
    if (results.length > 1) {
      assert(results[0].score >= results[1].score, 'sorted by score descending');
    }
  });

  await test('fuzzySearch: empty query returns empty', () => {
    const mem = new MemoryManager(testDir);
    const results = mem.fuzzySearch('');
    assertEqual(results.length, 0, 'empty query returns empty');
  });

  await test('fuzzySearch: limit respected', () => {
    const mem = new MemoryManager(testDir);
    const results = mem.fuzzySearch('entry', { limit: 2 });
    assert(results.length <= 2, 'limit respected');
  });

  await test('fuzzySearch: result has score field', () => {
    const mem = new MemoryManager(testDir);
    const results = mem.fuzzySearch('entry');
    if (results.length > 0) {
      assert(typeof results[0].score === 'number', 'has score field');
      assert(results[0].score >= 0 && results[0].score <= 1, 'score in [0,1]');
    }
  });

  // ─────────────────────────────────────────────────────────────────────────────
  console.log('\nCleanup');
  // ─────────────────────────────────────────────────────────────────────────────

  await test('cleanup: removes empty files', () => {
    const cleanDir = path.join(os.tmpdir(), `mem-clean-${Date.now()}`);
    fs.mkdirSync(cleanDir, { recursive: true });
    const mem = new MemoryManager(cleanDir);

    // Create empty template file (no entries)
    fs.writeFileSync(
      path.join(cleanDir, '2026-01-10.md'),
      '# 2026-01-10\n\n## Timeline\n\n## Notes\n\n'
    );
    // Create file with content
    fs.writeFileSync(
      path.join(cleanDir, '2026-01-11.md'),
      '# 2026-01-11\n\n## Timeline\n\n- **09:00** — Real entry\n\n## Notes\n\n'
    );

    const report = mem.cleanup({ removeEmpty: true, removeDuplicates: false });
    assertEqual(report.emptyFilesRemoved, 1, 'removed 1 empty file');
    assert(!fs.existsSync(path.join(cleanDir, '2026-01-10.md')), 'empty file removed');
    assert(fs.existsSync(path.join(cleanDir, '2026-01-11.md')), 'non-empty file kept');

    fs.rmSync(cleanDir, { recursive: true });
  });

  await test('cleanup: removes duplicate entries', () => {
    const cleanDir = path.join(os.tmpdir(), `mem-clean2-${Date.now()}`);
    fs.mkdirSync(cleanDir, { recursive: true });
    const mem = new MemoryManager(cleanDir);

    // Write file with duplicate entry
    fs.writeFileSync(
      path.join(cleanDir, '2026-01-12.md'),
      '# 2026-01-12\n\n## Timeline\n\n- **09:00** — Duplicate entry\n\n- **09:00** — Duplicate entry\n\n## Notes\n\n'
    );

    const report = mem.cleanup({ removeEmpty: false, removeDuplicates: true });
    assertEqual(report.duplicateEntriesRemoved, 1, 'removed 1 duplicate');

    // Verify file now has only one entry
    const content = fs.readFileSync(path.join(cleanDir, '2026-01-12.md'), 'utf8');
    const entries = mem.parseEntries(content);
    assertEqual(entries.length, 1, 'one entry remains');

    fs.rmSync(cleanDir, { recursive: true });
  });

  await test('cleanup: dry-run does not delete files', () => {
    const cleanDir = path.join(os.tmpdir(), `mem-clean3-${Date.now()}`);
    fs.mkdirSync(cleanDir, { recursive: true });
    const mem = new MemoryManager(cleanDir);

    fs.writeFileSync(
      path.join(cleanDir, '2026-01-10.md'),
      '# 2026-01-10\n\n## Timeline\n\n## Notes\n\n'
    );

    const report = mem.cleanup({ dryRun: true, removeEmpty: true });
    assertEqual(report.emptyFilesRemoved, 1, 'reports 1 empty file in dry-run');
    assert(fs.existsSync(path.join(cleanDir, '2026-01-10.md')), 'file not actually deleted');

    fs.rmSync(cleanDir, { recursive: true });
  });

  await test('cleanup: filesProcessed count correct', () => {
    const cleanDir = path.join(os.tmpdir(), `mem-clean4-${Date.now()}`);
    fs.mkdirSync(cleanDir, { recursive: true });
    const mem = new MemoryManager(cleanDir);

    createFile(mem, '2026-01-01', [['10:00', 'Entry one']]);
    createFile(mem, '2026-01-02', [['11:00', 'Entry two']]);
    createFile(mem, '2026-01-03', [['12:00', 'Entry three']]);

    const report = mem.cleanup({ removeEmpty: false, removeDuplicates: false });
    assertEqual(report.filesProcessed, 3, '3 files processed');

    fs.rmSync(cleanDir, { recursive: true });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  console.log('\nList & Summary');
  // ─────────────────────────────────────────────────────────────────────────────

  await test('list: returns md files', () => {
    const mem = new MemoryManager(testDir);
    const files = mem.list();
    assert(files.length > 0, 'has files');
    assert(files[0].endsWith('.md'), 'files are markdown');
  });

  await test('list: respects limit', () => {
    const mem = new MemoryManager(testDir);
    const files = mem.list({ limit: 1 });
    assertEqual(files.length, 1, 'limit 1');
  });

  await test('list: date range filter', () => {
    const mem = new MemoryManager(testDir);
    const today = mem.getDateString();
    const files = mem.list({ from: today, to: today });
    files.forEach(f => {
      const date = f.replace('.md', '');
      assert(date >= today && date <= today, 'in date range');
    });
  });

  await test('list: newest first', () => {
    const mem = new MemoryManager(testDir);
    const files = mem.list();
    if (files.length > 1) {
      assert(files[0] >= files[1], 'sorted newest first');
    }
  });

  await test('summary: returns summaries', () => {
    const mem = new MemoryManager(testDir);
    const summaries = mem.summary(7);
    assert(summaries.length > 0, 'has summaries');
    assert(typeof summaries[0].entries === 'number', 'has entries count');
    assert(typeof summaries[0].words === 'number', 'has words count');
    assert(Array.isArray(summaries[0].tags), 'has tags');
    assert(Array.isArray(summaries[0].sections), 'has sections');
  });

  await test('summary: respects days limit', () => {
    const mem = new MemoryManager(testDir);
    const summaries = mem.summary(1);
    assert(summaries.length <= 1, 'max 1 day summary');
  });

  // ─────────────────────────────────────────────────────────────────────────────
  console.log('\nEntry Parsing');
  // ─────────────────────────────────────────────────────────────────────────────

  await test('parseEntries: extracts entries from content', () => {
    const mem = new MemoryManager(testDir);
    const content = `# 2026-02-10\n\n## Timeline\n\n- **09:00** — Morning standup #work\n- **14:30** — Deployed feature #deploy #work\n\n## Notes\n`;
    const entries = mem.parseEntries(content);
    assertEqual(entries.length, 2, 'two entries');
    assertEqual(entries[0].time, '09:00', 'first time');
    assertEqual(entries[0].text, 'Morning standup #work', 'first text');
    assertIncludes(entries[0].tags, 'work', 'first tags');
    assertEqual(entries[1].time, '14:30', 'second time');
    assertIncludes(entries[1].tags, 'deploy', 'second tags');
  });

  await test('parseEntries: empty content returns empty array', () => {
    const mem = new MemoryManager(testDir);
    const entries = mem.parseEntries('# 2026-01-01\n\n## Timeline\n\n## Notes\n');
    assertEqual(entries.length, 0, 'no entries in empty file');
  });

  await test('parseEntries: entry tags are extracted', () => {
    const mem = new MemoryManager(testDir);
    const content = `# 2026-01-01\n\n- **10:00** — Task done #work #done\n`;
    const entries = mem.parseEntries(content);
    assertEqual(entries.length, 1, 'one entry');
    assertIncludes(entries[0].tags, 'work', 'work tag');
    assertIncludes(entries[0].tags, 'done', 'done tag');
  });

  // ─────────────────────────────────────────────────────────────────────────────
  console.log('\nUtilities');
  // ─────────────────────────────────────────────────────────────────────────────

  await test('formatBytes: formats bytes correctly', () => {
    const mem = new MemoryManager(testDir);
    assertEqual(mem.formatBytes(0), '0 B', '0 bytes');
    assertEqual(mem.formatBytes(1024), '1 KB', '1 KB');
    assertEqual(mem.formatBytes(1024 * 1024), '1 MB', '1 MB');
  });

  await test('ensureDir: creates missing directory', () => {
    const newDir = path.join(os.tmpdir(), `mem-newdir-${Date.now()}`);
    const mem = new MemoryManager(newDir);
    assert(!fs.existsSync(newDir), 'dir does not exist yet');
    mem.ensureDir();
    assert(fs.existsSync(newDir), 'dir created');
    fs.rmSync(newDir, { recursive: true });
  });

  await test('ensureDir: returns false when dir already exists', () => {
    const mem = new MemoryManager(testDir);
    const result = mem.ensureDir();
    assert(!result, 'returns false when dir exists');
  });

  await test('getTimestamp: returns HH:MM format', () => {
    const mem = new MemoryManager(testDir);
    const ts = mem.getTimestamp();
    assert(/^\d{2}:\d{2}$/.test(ts), 'HH:MM format');
  });

  await test('getDateString: returns YYYY-MM-DD format', () => {
    const mem = new MemoryManager(testDir);
    const ds = mem.getDateString();
    assert(/^\d{4}-\d{2}-\d{2}$/.test(ds), 'YYYY-MM-DD format');
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // Cleanup
  // ─────────────────────────────────────────────────────────────────────────────

  cleanup();

  // Summary
  const total = passed + failed;
  console.log(`\n${'─'.repeat(50)}`);
  console.log(`  ${passed} passed, ${failed} failed (${total} total)`);
  console.log(`${'─'.repeat(50)}\n`);

  process.exit(failed > 0 ? 1 : 0);
})();
