import { describe, it, expect } from 'vitest';
import { parseMermaid, diffMermaid, formatDiff } from '../lib/diff.js';

describe('parseMermaid & diffMermaid', () => {
  it('parses piped labels, inline labels, and node shapes cleanly', () => {
    const diagram = [
      'graph LR',
      '  API["API Gateway"] -->|HTTP| Auth[Auth Service]',
      '  Auth -- verifies --> DB[(Postgres)]',
      '  Worker -. async .-> Queue{{Redis}}',
      '  Standalone((Metrics))',
    ].join('\n');

    const parsed = parseMermaid(diagram);
    expect(Array.from(parsed.nodes).sort()).toEqual(['API', 'Auth', 'DB', 'Queue', 'Standalone', 'Worker']);
    expect(Array.from(parsed.edges).sort()).toEqual([
      'API --> Auth',
      'Auth --> DB',
      'Worker -.-> Queue',
    ]);
  });

  it('computes added and removed nodes and edges', () => {
    const before = 'graph LR\n  A -->|x| B\n  B -->|y| C\n';
    const after = 'graph LR\n  A -->|x| B\n  B -- new --> D\n';

    const diff = diffMermaid(before, after);
    expect(diff.added_nodes).toEqual(['D']);
    expect(diff.removed_nodes).toEqual(['C']);
    expect(diff.added_edges).toEqual(['B --> D']);
    expect(diff.removed_edges).toEqual(['B --> C']);

    const formatted = formatDiff(diff);
    expect(formatted).toContain('Added nodes:\n  + D');
    expect(formatted).toContain('Removed nodes:\n  - C');
    expect(formatted).toContain('Added edges:\n  + B --> D');
    expect(formatted).toContain('Removed edges:\n  - B --> C');
  });
});
