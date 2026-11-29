import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import type { Platform } from './types.js';
import { getSkillsSource, getAgentsSource, getPackageVersion, hasCommand, removePathSync } from './utils.js';

const PLUGIN_FILE = 'plugin.json';

function getPluginDir(): string {
  return path.join(os.homedir(), '.gemini', 'config', 'plugins', 'oh-my-mermaid');
}

function getLegacySkillsTarget(): string {
  return path.join(os.homedir(), '.gemini', 'antigravity', 'skills', 'oh-my-mermaid');
}

function getInstalledVersion(): string | null {
  const manifestPath = path.join(getPluginDir(), PLUGIN_FILE);
  if (!fs.existsSync(manifestPath)) return null;

  try {
    const json = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
    return typeof json.version === 'string' ? json.version : null;
  } catch {
    return null;
  }
}

export const antigravity: Platform = {
  name: 'Antigravity',
  id: 'antigravity',

  detect(): boolean {
    return (
      hasCommand('antigravity') ||
      hasCommand('agy') ||
      fs.existsSync(path.join(os.homedir(), '.gemini', 'antigravity'))
    );
  },

  isSetup(): boolean {
    const installed = getInstalledVersion();
    if (!installed) return false;
    const current = getPackageVersion();
    if (!current) return true;
    return installed === current;
  },

  async setup(): Promise<void> {
    const skillsSource = getSkillsSource();
    if (!skillsSource) {
      process.stderr.write('  Could not locate skills directory.\n');
      return;
    }

    const pluginDir = getPluginDir();
    fs.mkdirSync(pluginDir, { recursive: true });

    // Copy skills/
    const skillsDest = path.join(pluginDir, 'skills');
    removePathSync(skillsDest);
    fs.cpSync(skillsSource, skillsDest, { recursive: true });

    // Copy agents/ if available
    const agentsSource = getAgentsSource();
    if (agentsSource) {
      const agentsDest = path.join(pluginDir, 'agents');
      removePathSync(agentsDest);
      fs.cpSync(agentsSource, agentsDest, { recursive: true });
    }

    const manifest: Record<string, unknown> = {
      name: 'oh-my-mermaid',
      displayName: 'oh-my-mermaid',
      description: 'Turn complex codebases into clear, navigable architecture diagrams',
      version: getPackageVersion() || '0.0.0',
    };

    fs.writeFileSync(
      path.join(pluginDir, PLUGIN_FILE),
      JSON.stringify(manifest, null, 2) + '\n',
    );

    // Clean up legacy symlink if migrating from older versions
    removePathSync(getLegacySkillsTarget());

    process.stderr.write(`  Created plugin in ${pluginDir}\n`);
  },

  teardown(): void {
    removePathSync(getPluginDir());
    removePathSync(getLegacySkillsTarget());
  },
};
