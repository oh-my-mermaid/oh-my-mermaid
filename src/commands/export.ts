import fs from 'node:fs';
import path from 'node:path';
import { ensureOmmForRead, listClasses, listNodes, readField, classExists } from '../lib/store.js';

export type ExportFormat = 'md' | 'mmd';

export interface ExportOptions {
  targetPath?: string;
  format?: ExportFormat;
  output?: string;
  cwd?: string;
}

function collectElementPaths(perspective: string, nodePath: string[] = [], cwd?: string): string[] {
  const current = nodePath.length === 0 ? perspective : `${perspective}/${nodePath.join('/')}`;
  const paths = [current];
  for (const child of listNodes(perspective, nodePath, cwd)) {
    paths.push(...collectElementPaths(perspective, [...nodePath, child], cwd));
  }
  return paths;
}

function formatMarkdownSection(elementPath: string, diagram: string, description: string | null): string {
  const depth = Math.min(6, elementPath.split('/').length + 1);
  const heading = '#'.repeat(depth);
  const parts = [`${heading} ${elementPath}`];
  if (description?.trim()) {
    parts.push('', description.trim());
  }
  parts.push('', '```mermaid', diagram.trim(), '```');
  return parts.join('\n');
}

export function exportMermaid(options: ExportOptions = {}): string {
  const { targetPath, cwd } = options;
  const format: ExportFormat = options.format ?? (targetPath ? 'mmd' : 'md');

  if (targetPath) {
    if (!classExists(targetPath, cwd)) {
      throw new Error(`element '${targetPath}' not found`);
    }

    if (format === 'mmd') {
      const diagram = readField(targetPath, 'diagram', cwd);
      if (!diagram?.trim()) {
        throw new Error(`${targetPath}/diagram.mmd is empty`);
      }
      return diagram.trim() + '\n';
    }

    const parts = targetPath.split('/').filter(Boolean);
    const paths = collectElementPaths(parts[0], parts.slice(1), cwd);
    const sections: string[] = [];
    for (const p of paths) {
      const diagram = readField(p, 'diagram', cwd);
      if (!diagram?.trim()) continue;
      const description = readField(p, 'description', cwd);
      sections.push(formatMarkdownSection(p, diagram, description));
    }
    if (sections.length === 0) {
      throw new Error(`no diagrams found under '${targetPath}'`);
    }
    return sections.join('\n\n') + '\n';
  }

  const perspectives = listClasses(cwd);
  const allPaths = perspectives.flatMap(p => collectElementPaths(p, [], cwd));
  const sections: string[] = [];

  for (const p of allPaths) {
    const diagram = readField(p, 'diagram', cwd);
    if (!diagram?.trim()) continue;
    if (format === 'mmd') {
      sections.push(`%% ${p}\n${diagram.trim()}`);
    } else {
      const description = readField(p, 'description', cwd);
      sections.push(formatMarkdownSection(p, diagram, description));
    }
  }

  if (sections.length === 0) {
    throw new Error('no diagrams found in .omm/');
  }

  return sections.join('\n\n') + '\n';
}

export function commandExport(args: string[]): void {
  if (!ensureOmmForRead()) return;

  let targetPath: string | undefined;
  let format: ExportFormat | undefined;
  let output: string | undefined;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--format' || arg === '-f') {
      const next = args[++i];
      if (next !== 'md' && next !== 'mmd') {
        process.stderr.write("error: --format must be 'md' or 'mmd'\n");
        process.exit(1);
      }
      format = next;
    } else if (arg.startsWith('--format=')) {
      const val = arg.slice('--format='.length);
      if (val !== 'md' && val !== 'mmd') {
        process.stderr.write("error: --format must be 'md' or 'mmd'\n");
        process.exit(1);
      }
      format = val;
    } else if (arg === '--output' || arg === '-o') {
      output = args[++i];
      if (!output) {
        process.stderr.write('error: --output requires a file path\n');
        process.exit(1);
      }
    } else if (arg.startsWith('--output=')) {
      output = arg.slice('--output='.length);
    } else if (!arg.startsWith('-') && !targetPath) {
      targetPath = arg;
    } else {
      process.stderr.write(`error: unknown option '${arg}'\n`);
      process.exit(1);
    }
  }

  // Infer format from output extension when --format is omitted
  if (!format && output) {
    if (output.endsWith('.mmd')) format = 'mmd';
    else if (output.endsWith('.md')) format = 'md';
  }

  try {
    const content = exportMermaid({ targetPath, format, output });
    if (output) {
      fs.mkdirSync(path.dirname(path.resolve(output)), { recursive: true });
      fs.writeFileSync(output, content, 'utf-8');
      process.stderr.write(`exported to ${output}\n`);
    } else {
      process.stdout.write(content);
    }
  } catch (err) {
    process.stderr.write(`error: ${(err as Error).message}\n`);
    process.exit(1);
  }
}
