# agent-memory-tools

CLI for managing agent memory files — daily logs, long-term memory, search, analytics.

Built for AI agents running on OpenClaw or similar frameworks that use markdown files for memory/context persistence.

## Features

- 📝 **Daily logs** — Timestamped entries for each day
- 🔍 **Search** — Full-text search with date ranges and tag filters
- 🧠 **Fuzzy search** — Relevance-scored fuzzy matching across entries
- 🏷️ **Tags** — Organize with #hashtags, filter by tag
- 📊 **Analytics** — Statistics, streaks, word counts
- 📤 **Export** — JSON or Markdown export with date filtering
- 📥 **Import** — Import from JSON or Markdown exports
- 💾 **Backup** — Compressed tar.gz backups
- 🗄️ **Archive** — Move old memories to archive files
- 🧹 **Cleanup** — Remove empty files and duplicate entries

## Install

```bash
npm install -g @cortexair/agent-memory-tools
```

Or run directly:

```bash
npx @cortexair/agent-memory-tools
```

## Quick Start

```bash
# Initialize memory directory
mem init

# Add entries (tags are auto-extracted)
mem add "Deployed feature to production #deploy #work"
mem add "Had meeting with team about Q1 goals #work #planning"

# View today's memory
mem today

# Search across all memories
mem search "deploy"
mem search --tag work
mem search meeting --from -7 --to today

# Fuzzy search with relevance scoring
mem fuzzy-search "dploy prod" --limit 10

# See recent entries
mem recent 10

# Get statistics
mem stats
```

## Commands

### Core

| Command | Description |
|---------|-------------|
| `mem init` | Initialize memory directory |
| `mem today` | Show/create today's memory file |
| `mem add <text>` | Add timestamped entry to today |
| `mem show <date>` | Show memory for specific date |

### Search & Discovery

| Command | Description |
|---------|-------------|
| `mem search <query>` | Full-text search across all memories |
| `mem fuzzy-search <query>` | Fuzzy search with relevance scores |
| `mem recent [n]` | Show n most recent entries (default: 10) |
| `mem tags` | List all tags with counts |

Search options:
- `--from <date>` — Start date
- `--to <date>` — End date
- `--tag <tag>` — Filter by tag
- `--limit <n>` — Max results
- `--fuzzy` — Enable fuzzy matching in `search`

Fuzzy search options:
- `--min-score <n>` — Minimum match score 0-1 (default: 0.3)
- `--from/--to/--tag/--limit` — Same as search

### Analytics

| Command | Description |
|---------|-------------|
| `mem summary [days]` | Summary of recent days (default: 7) |
| `mem stats` | Full statistics and analytics |
| `mem list` | List all memory files |

List options:
- `--from/--to` — Date range filter
- `--limit <n>` — Max files

### Export & Backup

| Command | Description |
|---------|-------------|
| `mem export` | Export memories to JSON |
| `mem export-md` | Export memories to Markdown |
| `mem import <file>` | Import from JSON or Markdown |
| `mem backup` | Create compressed backup |
| `mem archive` | Archive old memories |

Export (JSON) options:
- `--from/--to` — Date range filter
- `--output <file>` — Output file path
- `--full` — Include raw markdown in output

Export (Markdown) options:
- `--from/--to` — Date range filter
- `--output <file>` — Output file path
- `--title <text>` — Custom export title

Import options:
- `--overwrite` — Overwrite existing files
- `--dry-run` — Preview without writing

Archive options:
- `--older-than <days>` — Days threshold (default: 90)
- `--output <file>` — Archive output path

### Maintenance

| Command | Description |
|---------|-------------|
| `mem cleanup` | Remove empty files and duplicate entries |

Cleanup options:
- `--dry-run` — Preview without changes
- `--no-empty` — Skip removing empty files
- `--no-duplicates` — Skip deduplication

## Date Formats

The CLI supports flexible date formats:

| Format | Example | Description |
|--------|---------|-------------|
| `YYYY-MM-DD` | `2026-02-10` | Full date |
| `MM-DD` | `02-10` | Current year |
| `DD` | `10` | Current month |
| `today` | — | Today's date |
| `yesterday` | — | Yesterday |
| `-N` | `-7` | N days ago |

## Tags

Tags are automatically extracted from entries using `#hashtag` syntax:

```bash
mem add "Working on #project-x with #team"
# Tags: project-x, team

mem search --tag project-x
# Find all entries with #project-x

mem tags
# List all tags with counts
```

Tag rules:
- Start with a letter
- Can contain letters, numbers, hyphens, underscores
- Case-insensitive (normalized to lowercase)

## Fuzzy Search

Fuzzy search finds entries even when you don't remember exact wording:

```bash
mem fuzzy-search "dploy prd"
# Finds: "Deployed to production #deploy"

mem fuzzy-search "stndp mting" --min-score 0.4
# Higher min-score = stricter matching
```

Results are sorted by relevance score (0-1, where 1 = exact substring match).

## Import & Export

### JSON Export/Import (machine-readable)

```bash
# Export all memories
mem export --output memories.json

# Export with full markdown content
mem export --full --output memories.json

# Export date range
mem export --from 2026-01-01 --to 2026-01-31 --output jan.json

# Import back
mem import memories.json
mem import memories.json --overwrite    # overwrite existing
mem import memories.json --dry-run      # preview only
```

### Markdown Export/Import (human-readable)

```bash
# Export to Markdown
mem export-md --output memories.md
mem export-md --title "Q1 2026 Memory Log" --output q1.md

# Import individual date file
mem import 2026-01-15.md

# Import multi-section markdown export
mem import memories.md --overwrite
```

### Backup

```bash
mem backup
# Creates: memory-backup-2026-02-10T12-30-00.tar.gz

mem backup --output my-backup.tar.gz
```

### Archive Old Memories

```bash
# Archive memories older than 90 days (default)
mem archive

# Archive memories older than 30 days
mem archive --older-than 30

# Specify output file
mem archive --output old-memories.json
```

## Statistics

```bash
mem stats
```

Shows:
- Total files, entries, words
- Date range covered
- Average entries/day and words/entry
- Current and longest streaks
- Most active day
- Top tags

## Cleanup

```bash
# Remove empty template files and duplicate entries
mem cleanup

# Preview what would be cleaned
mem cleanup --dry-run

# Only remove empty files, skip deduplication
mem cleanup --no-duplicates

# Only deduplicate, keep empty files
mem cleanup --no-empty
```

## Programmatic Usage

```javascript
const { MemoryManager } = require('@cortexair/agent-memory-tools');

const mem = new MemoryManager('/path/to/memory');

// Add entry
mem.add('Task completed #done');

// Full-text search
const results = mem.search('task', {
  from: '2026-02-01',
  to: 'today',
  tags: ['done'],
  limit: 10
});

// Fuzzy search with relevance scores
const fuzzyResults = mem.fuzzySearch('tsk cmplted', {
  minScore: 0.3,
  limit: 5
});
// fuzzyResults[0].score === 0.87

// Compute score directly
const score = mem.fuzzyScore('deploy', 'Deployed to production');
// score === 1.0 (exact substring)

// Export to JSON
const data = mem.export({ from: '-30', to: 'today' });

// Export to Markdown
const mdResult = mem.exportMarkdown({
  from: '2026-01-01',
  to: '2026-01-31',
  title: 'January Log',
  output: 'jan.md'
});

// Import from file
const importResult = mem.import('backup.json', { overwrite: false, dryRun: false });
console.log(`Imported: ${importResult.imported}, Skipped: ${importResult.skipped}`);

// Cleanup
const report = mem.cleanup({ dryRun: false, removeEmpty: true, removeDuplicates: true });
console.log(`Removed ${report.emptyFilesRemoved} empty files, ${report.duplicateEntriesRemoved} duplicates`);

// Statistics
const stats = mem.stats();
console.log(`${stats.totalEntries} entries over ${stats.totalFiles} days`);

// Recent entries
const recent = mem.recent(10);
```

## File Format

Memory files are markdown with this structure:

```markdown
# 2026-02-10

## Timeline

- **09:00** — Morning standup #work
- **14:30** — Deployed feature X #deploy #work
- **16:00** — Code review with team #review

## Notes

Additional context and observations...
```

Files are named `YYYY-MM-DD.md` and stored in the memory directory.

## Configuration

Set `MEMORY_DIR` environment variable to override the default:

```bash
export MEMORY_DIR=~/my-agent/memory
mem today
```

Default: `~/.openclaw/workspace/memory/`

## Why?

AI agents need persistent memory across sessions. This tool provides:

- **Simple CLI** — Easy to use from shell scripts or agent tools
- **Fuzzy search** — Find past context even with typos or partial recall
- **Structured data** — Entries with timestamps and tags
- **Import/Export** — Round-trip JSON and Markdown for portability
- **Analytics** — Understand memory patterns
- **Portability** — Plain markdown, no database required
- **Backup** — Easy export and archival

## License

MIT
