import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import type { Platform } from './types.js';
import { getSkillsSource, hasCommand, linkDirSync, removePathSync } from './utils.js';

function getOpenClawHome(): string {
  return path.join(os.homedir(), '.openclaw');
}

function getSkillsTarget(): string {
  return path.join(getOpenClawHome(), 'skills', 'oh-my-mermaid');
}

export const openclaw: Platform = {
  name: 'OpenClaw',
  id: 'openclaw',

  detect(): boolean {
    return hasCommand('openclaw') || fs.existsSync(getOpenClawHome());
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
