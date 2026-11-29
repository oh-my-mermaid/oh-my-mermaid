import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { readViewerCss } from '../server/index.js';
import { handleApi } from '../server/api.js';

let tmpDir: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'omm-server-test-'));
  fs.mkdirSync(path.join(tmpDir, '.omm'));
});

afterEach(() => {
  vi.restoreAllMocks();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('readViewerCss', () => {
  it('returns null when .omm/viewer.css is absent', () => {
    expect(readViewerCss(tmpDir)).toBeNull();
  });

  it('reads .omm/viewer.css', () => {
    fs.writeFileSync(path.join(tmpDir, '.omm', 'viewer.css'), '.node-path { opacity: 1; }');

    expect(readViewerCss(tmpDir)).toBe('.node-path { opacity: 1; }');
  });

  it('warns and returns null when .omm/viewer.css cannot be read', () => {
    fs.mkdirSync(path.join(tmpDir, '.omm', 'viewer.css'));
    const stderr = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);

    expect(readViewerCss(tmpDir)).toBeNull();
    expect(stderr).toHaveBeenCalledWith(expect.stringContaining('warning: could not read .omm/viewer.css'));
  });
});

describe('handleApi safety', () => {
  function runApi(reqUrl: string): { handled: boolean; status: number; body: unknown } {
    let status = 200;
    let raw = '';
    const req = { url: reqUrl, headers: {} } as IncomingMessage;
    const res = {
      writeHead: (code: number) => {
        status = code;
        return res;
      },
      end: (chunk?: string) => {
        raw = chunk ?? '';
      },
    } as unknown as ServerResponse;

    const handled = handleApi(req, res);
    return { handled, status, body: raw ? JSON.parse(raw) : null };
  }

  it('rejects encoded path traversal segments', () => {
    // WHATWG URL normalizes /api/class/%2e%2e to /api (unhandled -> 404)
    const normalized = runApi('/api/class/%2e%2e');
    expect(normalized.handled).toBe(false);

    // Encoded slash or null byte inside a segment hits safeDecodeSegment -> 400
    const encodedSlash = runApi('/api/class/..%2fsecret');
    expect(encodedSlash.handled).toBe(true);
    expect(encodedSlash.status).toBe(400);
    expect(encodedSlash.body).toEqual({ error: 'invalid element path' });

    const nested = runApi('/api/class/arch/node/..%2fsecret');
    expect(nested.handled).toBe(true);
    expect(nested.status).toBe(400);
  });

  it('handles missing Host header cleanly', () => {
    const cwdSpy = vi.spyOn(process, 'cwd').mockReturnValue(tmpDir);
    const res = runApi('/api/classes');
    expect(res.handled).toBe(true);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
    cwdSpy.mockRestore();
  });
});
