import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import type { Platform } from './types.js';
import { getSkillsSource, getAgentsSource, getPackageVersion, hasCommand } from './utils.js';

const PLUGIN_DIR = path.join(os.homedir(), '.gemini', 'config', 'plugins', 'oh-my-mermaid');
const PLUGIN_FILE = 'plugin.json';

function getInstalledVersion(): string | null {
  const manifestPath = path.join(PLUGIN_DIR, PLUGIN_FILE);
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
    return hasCommand('antigravity');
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

    fs.mkdirSync(PLUGIN_DIR, { recursive: true });

    // Copy skills/
    const skillsDest = path.join(PLUGIN_DIR, 'skills');
    if (fs.existsSync(skillsDest)) {
      fs.rmSync(skillsDest, { recursive: true });
    }
    fs.cpSync(skillsSource, skillsDest, { recursive: true });

    // Copy agents/ if available
    const agentsSource = getAgentsSource();
    const manifest: Record<string, unknown> = {
      name: 'oh-my-mermaid',
      displayName: 'oh-my-mermaid',
      description: 'Turn complex codebases into clear, navigable architecture diagrams',
      version: getPackageVersion() || '0.0.0',
    };

    if (agentsSource) {
      const agentsDest = path.join(PLUGIN_DIR, 'agents');
      if (fs.existsSync(agentsDest)) {
        fs.rmSync(agentsDest, { recursive: true });
      }
      fs.cpSync(agentsSource, agentsDest, { recursive: true });
    }

    fs.writeFileSync(
      path.join(PLUGIN_DIR, PLUGIN_FILE),
      JSON.stringify(manifest, null, 2) + '\n',
    );
    process.stderr.write(`  Created plugin in ${PLUGIN_DIR}\n`);
  },

  teardown(): void {
    if (fs.existsSync(PLUGIN_DIR)) {
      fs.rmSync(PLUGIN_DIR, { recursive: true });
    }
  },
};
