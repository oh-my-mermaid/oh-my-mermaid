import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import type { Platform } from './types.js';
import { getSkillsSource, hasCommand, linkDirSync, removePathSync } from './utils.js';

function getGeminiSkillsRoot(): string {
  return path.join(os.homedir(), '.gemini', 'skills');
}

function listSkillNames(skillsSource: string): string[] {
  return fs
    .readdirSync(skillsSource, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && fs.existsSync(path.join(skillsSource, entry.name, 'SKILL.md')))
    .map(entry => entry.name)
    .sort();
}

export const gemini: Platform = {
  name: 'Gemini CLI',
  id: 'gemini',

  detect(): boolean {
    return hasCommand('gemini');
  },

  isSetup(): boolean {
    const source = getSkillsSource();
    if (!source) return false;
    const skillNames = listSkillNames(source);
    if (skillNames.length === 0) return false;
    const root = getGeminiSkillsRoot();
    return skillNames.every(name => fs.existsSync(path.join(root, name, 'SKILL.md')));
  },

  async setup(): Promise<void> {
    const source = getSkillsSource();
    if (!source) {
      process.stderr.write('  Could not locate skills directory.\n');
      return;
    }

    const skillNames = listSkillNames(source);
    if (skillNames.length === 0) {
      process.stderr.write('  No skills found to install.\n');
      return;
    }

    const root = getGeminiSkillsRoot();
    fs.mkdirSync(root, { recursive: true });

    for (const name of skillNames) {
      const target = path.join(root, name);
      removePathSync(target);
      linkDirSync(path.join(source, name), target);
    }
    process.stderr.write(`  Linked ${skillNames.length} skills → ${root}\n`);
  },

  teardown(): void {
    const source = getSkillsSource();
    const root = getGeminiSkillsRoot();
    const skillNames = source ? listSkillNames(source) : ['omm-scan', 'omm-view', 'omm-push'];
    for (const name of skillNames) {
      removePathSync(path.join(root, name));
    }
  },
};
