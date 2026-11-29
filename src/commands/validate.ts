import { ensureOmmForRead, listClasses, listNodes, readField, classExists } from '../lib/store.js';
import { validateDiagram } from '../lib/validate.js';

function collectElementPaths(perspective: string, nodePath: string[] = []): string[] {
  const current = nodePath.length === 0 ? perspective : `${perspective}/${nodePath.join('/')}`;
  const paths = [current];
  for (const child of listNodes(perspective, nodePath)) {
    paths.push(...collectElementPaths(perspective, [...nodePath, child]));
  }
  return paths;
}

function validateElement(elementPath: string, allClasses: string[]): { errors: number; warnings: number } {
  const diagram = readField(elementPath, 'diagram');
  if (!diagram) {
    process.stdout.write(`${elementPath}:\n  (no diagram)\n\n`);
    return { errors: 0, warnings: 0 };
  }

  const result = validateDiagram(diagram, { className: elementPath, allClasses });
  const errors = result.issues.filter(i => i.level === 'error').length;
  const warnings = result.issues.filter(i => i.level === 'warning').length;

  const status = result.valid
    ? `✓ valid${warnings > 0 ? ` (${warnings} warning${warnings > 1 ? 's' : ''})` : ''}`
    : `✗ invalid (${errors} error${errors > 1 ? 's' : ''}${warnings > 0 ? `, ${warnings} warning${warnings > 1 ? 's' : ''}` : ''})`;

  process.stdout.write(`${elementPath}:\n  ${status}\n`);
  for (const issue of result.issues) {
    const loc = issue.line ? ` line ${issue.line}:` : '';
    process.stdout.write(`  ${issue.level} [${issue.rule}]${loc} ${issue.message}\n`);
  }
  process.stdout.write('\n');

  return { errors, warnings };
}

export function commandValidate(elementPath?: string): void {
  if (!ensureOmmForRead()) return;

  const topLevel = listClasses();
  const allElementPaths = topLevel.flatMap(p => collectElementPaths(p));
  const validTargets = Array.from(new Set([...topLevel, ...allElementPaths]));

  if (elementPath) {
    if (!classExists(elementPath)) {
      process.stderr.write(`error: element '${elementPath}' not found\n`);
      process.exit(1);
    }
    const { errors } = validateElement(elementPath, validTargets);
    if (errors > 0) process.exit(1);
    return;
  }

  // Validate all perspectives and nested elements
  let totalErrors = 0;
  for (const target of allElementPaths) {
    const { errors } = validateElement(target, validTargets);
    totalErrors += errors;
  }

  if (totalErrors > 0) process.exit(1);
}
