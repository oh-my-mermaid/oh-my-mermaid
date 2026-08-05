import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const getPackageVersion = vi.fn();

vi.mock('../lib/platforms/utils.js', async () => {
  const actual = await vi.importActual<typeof import('../lib/platforms/utils.js')>('../lib/platforms/utils.js');
  return {
    ...actual,
    getPackageVersion,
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

describe('antigravity platform version-aware setup detection', () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'omm-antigravity-'));

  beforeEach(() => {
    // Clear contents of tmpDir instead of recreating it
    if (fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
      fs.mkdirSync(tmpDir, { recursive: true });
    }
    getPackageVersion.mockReset();
    getPackageVersion.mockReturnValue('0.1.5');
  });

  afterEach(() => {
    vi.resetModules();
  });

  it('returns false when the antigravity plugin manifest is missing', async () => {
    const { antigravity } = await import('../lib/platforms/antigravity.js');
    expect(antigravity.isSetup()).toBe(false);
  });

  it('returns false when the installed antigravity plugin manifest version is stale', async () => {
    const pluginDir = path.join(tmpDir, '.gemini', 'config', 'plugins', 'oh-my-mermaid');
    fs.mkdirSync(pluginDir, { recursive: true });
    fs.writeFileSync(
      path.join(pluginDir, 'plugin.json'),
      JSON.stringify({ name: 'oh-my-mermaid', version: '0.1.4' }, null, 2) + '\n',
    );

    const { antigravity } = await import('../lib/platforms/antigravity.js');
    expect(antigravity.isSetup()).toBe(false);
  });

  it('returns true when the installed antigravity plugin manifest matches the current package version', async () => {
    const pluginDir = path.join(tmpDir, '.gemini', 'config', 'plugins', 'oh-my-mermaid');
    fs.mkdirSync(pluginDir, { recursive: true });
    fs.writeFileSync(
      path.join(pluginDir, 'plugin.json'),
      JSON.stringify({ name: 'oh-my-mermaid', version: '0.1.5' }, null, 2) + '\n',
    );

    const { antigravity } = await import('../lib/platforms/antigravity.js');
    expect(antigravity.isSetup()).toBe(true);
  });
});
