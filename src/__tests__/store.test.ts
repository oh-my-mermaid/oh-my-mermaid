import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {
  ensureOmmForWrite,
  ensureOmmForRead,
  writeField,
  writeNodeField,
  deleteClass,
  readMeta,
  readNodeMeta,
  resolveOmmPath,
  initOmm,
} from '../lib/store.js';

let tmpDir: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'omm-test-'));
});

afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('ensureOmmForWrite', () => {
  it('creates .omm/ and config.yaml when missing', () => {
    ensureOmmForWrite(tmpDir);
    expect(fs.existsSync(path.join(tmpDir, '.omm'))).toBe(true);
    expect(fs.existsSync(path.join(tmpDir, '.omm', 'config.yaml'))).toBe(true);
  });

  it('is a no-op when .omm/ already exists', () => {
    initOmm(tmpDir);
    const configBefore = fs.readFileSync(path.join(tmpDir, '.omm', 'config.yaml'), 'utf-8');
    ensureOmmForWrite(tmpDir);
    const configAfter = fs.readFileSync(path.join(tmpDir, '.omm', 'config.yaml'), 'utf-8');
    expect(configAfter).toBe(configBefore);
  });
});

describe('ensureOmmForRead', () => {
  it('returns false when .omm/ is missing (no auto-create)', () => {
    const result = ensureOmmForRead(tmpDir);
    expect(result).toBe(false);
    expect(fs.existsSync(path.join(tmpDir, '.omm'))).toBe(false);
  });

  it('returns true when .omm/ exists', () => {
    initOmm(tmpDir);
    const result = ensureOmmForRead(tmpDir);
    expect(result).toBe(true);
  });
});

describe('writeField with lazy-init', () => {
  it('creates .omm/ + config.yaml + field file when .omm/ missing', () => {
    writeField('test-class', 'description', 'hello world', tmpDir);
    expect(fs.existsSync(path.join(tmpDir, '.omm'))).toBe(true);
    expect(fs.existsSync(path.join(tmpDir, '.omm', 'config.yaml'))).toBe(true);
    expect(fs.existsSync(path.join(tmpDir, '.omm', 'test-class', 'description.md'))).toBe(true);
    const content = fs.readFileSync(path.join(tmpDir, '.omm', 'test-class', 'description.md'), 'utf-8');
    expect(content).toBe('hello world');
  });

  it('creates meta.yaml after writing a field', () => {
    writeField('test-class', 'diagram', 'graph LR; A-->B', tmpDir);
    expect(fs.existsSync(path.join(tmpDir, '.omm', 'test-class', 'meta.yaml'))).toBe(true);
  });

  it('works normally when .omm/ already exists', () => {
    initOmm(tmpDir);
    writeField('existing-class', 'constraint', 'no direct DB access', tmpDir);
    const content = fs.readFileSync(path.join(tmpDir, '.omm', 'existing-class', 'constraint.md'), 'utf-8');
    expect(content).toBe('no direct DB access');
  });
});

describe('store safety and nested cleanup', () => {
  it('rejects path traversal and empty segments in resolveOmmPath', () => {
    expect(() => resolveOmmPath(['../outside'], tmpDir)).toThrow(/Unsafe element path/);
    expect(() => resolveOmmPath(['a/../../outside'], tmpDir)).toThrow(/Unsafe element path/);
    expect(() => resolveOmmPath([''], tmpDir)).toThrow(/Unsafe element path/);
    expect(() => resolveOmmPath(['foo\0bar'], tmpDir)).toThrow(/Unsafe element path/);
  });

  it('prunes parent meta.children when deleting a nested element', () => {
    writeField('arch', 'description', 'root', tmpDir);
    writeNodeField('arch', ['child-a'], 'description', 'A', tmpDir);
    writeNodeField('arch', ['child-b'], 'description', 'B', tmpDir);

    expect(readNodeMeta('arch', [], tmpDir)?.children).toEqual(['child-a', 'child-b']);

    expect(deleteClass('arch/child-a', tmpDir)).toBe(true);
    expect(readNodeMeta('arch', [], tmpDir)?.children).toEqual(['child-b']);
  });

  it('returns null instead of throwing when meta.yaml is malformed', () => {
    writeField('broken', 'description', 'ok', tmpDir);
    fs.writeFileSync(path.join(tmpDir, '.omm', 'broken', 'meta.yaml'), ': invalid: [yaml', 'utf-8');
    expect(readMeta('broken', tmpDir)).toBeNull();
  });
});
