import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import type { Platform } from './types.js';
import { getSkillsSource, hasCommand, linkDirSync, removePathSync } from './utils.js';

function getSkillsTarget(): string {
  return path.join(os.homedir(), '.agents', 'skills', 'oh-my-mermaid');
}

function getCodexHome(): string {
  return process.env.CODEX_HOME
    ? path.resolve(process.env.CODEX_HOME)
    : path.join(os.homedir(), '.codex');
}

export const codex: Platform = {
  name: 'Codex',
  id: 'codex',

  detect(): boolean {
    return hasCommand('codex') || fs.existsSync(getCodexHome());
  },

  isSetup(): boolean {
    return fs.existsSync(getSkillsTarget());
  },

  async setup(): Promise<void> {
    const source = getSkillsSource();
    if (!source) {
      process.stderr.write('  Could not locate skills directory.\n');
      return;
    }

    const target = getSkillsTarget();
    fs.mkdirSync(path.dirname(target), { recursive: true });
    removePathSync(target);
    linkDirSync(source, target);
    process.stderr.write(`  Linked skills → ${target}\n`);
  },

  teardown(): void {
    removePathSync(getSkillsTarget());
  },
};
