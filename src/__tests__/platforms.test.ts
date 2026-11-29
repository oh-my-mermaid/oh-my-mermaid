import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const hasCommand = vi.fn();

vi.mock('../lib/platforms/utils.js', async () => {
  const actual = await vi.importActual<typeof import('../lib/platforms/utils.js')>('../lib/platforms/utils.js');
  return {
    ...actual,
    hasCommand,
  };
});

let tmpDir: string;

vi.mock('node:os', async () => {
  const actual = await vi.importActual<typeof import('node:os')>('node:os');
  return {
    ...actual,
    homedir: () => tmpDir,
    default: {
      ...actual,
      homedir: () => tmpDir,
    },
  };
});

describe('platform detection and setup', () => {
  let originalCodexHome: string | undefined;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'omm-platforms-'));
    originalCodexHome = process.env.CODEX_HOME;
    delete process.env.CODEX_HOME;
    hasCommand.mockReset();
    hasCommand.mockReturnValue(false);
  });

  afterEach(() => {
    if (originalCodexHome === undefined) delete process.env.CODEX_HOME;
    else process.env.CODEX_HOME = originalCodexHome;
    vi.restoreAllMocks();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('detects Codex via CODEX_HOME or ~/.codex even without CLI on PATH', async () => {
    const { codex } = await import('../lib/platforms/codex.js');
    expect(codex.detect()).toBe(false);

    const customHome = path.join(tmpDir, 'custom-codex');
    fs.mkdirSync(customHome, { recursive: true });
    process.env.CODEX_HOME = customHome;
    expect(codex.detect()).toBe(true);
  });

  it('links and tears down Codex skills cleanly, including dangling symlinks', async () => {
    const { codex } = await import('../lib/platforms/codex.js');
    const stderr = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);

    const target = path.join(tmpDir, '.agents', 'skills', 'oh-my-mermaid');
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.symlinkSync(path.join(tmpDir, 'does-not-exist'), target);

    await codex.setup();
    expect(codex.isSetup()).toBe(true);

    codex.teardown();
    expect(codex.isSetup()).toBe(false);
    stderr.mockRestore();
  });

  it('detects, sets up, and tears down Gemini CLI skills', async () => {
    const { gemini } = await import('../lib/platforms/gemini.js');
    const stderr = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);

    expect(gemini.detect()).toBe(false);
    hasCommand.mockImplementation((bin: string) => bin === 'gemini');
    expect(gemini.detect()).toBe(true);
    expect(gemini.isSetup()).toBe(false);

    await gemini.setup();
    expect(gemini.isSetup()).toBe(true);
    expect(fs.existsSync(path.join(tmpDir, '.gemini', 'skills', 'omm-scan', 'SKILL.md'))).toBe(true);

    gemini.teardown();
    expect(gemini.isSetup()).toBe(false);
    stderr.mockRestore();
  });

  it('detects OpenClaw via ~/.openclaw directory', async () => {
    const { openclaw } = await import('../lib/platforms/openclaw.js');
    expect(openclaw.detect()).toBe(false);
    fs.mkdirSync(path.join(tmpDir, '.openclaw'), { recursive: true });
    expect(openclaw.detect()).toBe(true);
  });
});
