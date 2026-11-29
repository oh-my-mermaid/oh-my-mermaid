import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { writeField, writeNodeField } from '../lib/store.js';
import { exportMermaid } from '../commands/export.js';

let tmpDir: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'omm-export-test-'));
});

afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('exportMermaid', () => {
  it('exports a single element as raw .mmd by default', () => {
    writeField('architecture', 'diagram', 'graph LR\n  A -->|calls| B\n', tmpDir);

    const out = exportMermaid({ targetPath: 'architecture', cwd: tmpDir });
    expect(out).toBe('graph LR\n  A -->|calls| B\n');
  });

  it('exports a perspective and nested nodes as markdown with headings and descriptions', () => {
    writeField('architecture', 'description', 'Top-level overview', tmpDir);
    writeField('architecture', 'diagram', 'graph LR\n  A -->|calls| B', tmpDir);
    writeNodeField('architecture', ['backend'], 'description', 'Backend layer', tmpDir);
    writeNodeField('architecture', ['backend'], 'diagram', 'graph TD\n  API -->|queries| DB', tmpDir);

    const out = exportMermaid({ targetPath: 'architecture', format: 'md', cwd: tmpDir });
    expect(out).toContain('## architecture');
    expect(out).toContain('Top-level overview');
    expect(out).toContain('### architecture/backend');
    expect(out).toContain('Backend layer');
    expect(out).toContain('```mermaid\ngraph TD\n  API -->|queries| DB\n```');
  });

  it('exports all perspectives as markdown by default when targetPath is omitted', () => {
    writeField('alpha', 'diagram', 'graph LR\n  A -->|x| B', tmpDir);
    writeField('beta', 'diagram', 'graph TD\n  C -->|y| D', tmpDir);

    const out = exportMermaid({ cwd: tmpDir });
    expect(out).toContain('## alpha');
    expect(out).toContain('## beta');
  });

  it('exports all perspectives as annotated .mmd when format is mmd', () => {
    writeField('alpha', 'diagram', 'graph LR\n  A -->|x| B', tmpDir);

    const out = exportMermaid({ format: 'mmd', cwd: tmpDir });
    expect(out).toBe('%% alpha\ngraph LR\n  A -->|x| B\n');
  });

  it('throws when target element does not exist', () => {
    writeField('alpha', 'diagram', 'graph LR\n  A -->|x| B', tmpDir);
    expect(() => exportMermaid({ targetPath: 'missing', cwd: tmpDir })).toThrow("element 'missing' not found");
  });
});
