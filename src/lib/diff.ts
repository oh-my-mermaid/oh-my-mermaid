import type { DiffResult } from '../types.js';

interface MermaidElement {
  nodes: Set<string>;
  edges: Set<string>;
}

const NODE_ID = String.raw`([A-Za-z0-9_@.-]+)`;
const OPT_NODE_SHAPE = String.raw`(?:\s*(?:\[\["[^"]*"\]\]|\[\("[^"]*"\)\]|\(\["[^"]*"\]\)|\(\("[^"]*"\)\)|\{\{"[^"]*"\}\}|\["[^"]*"\]|\("[^"]*"\)|\{"[^"]*"\}|>"[^"]*"\]|\[\[[^\]]*\]\]|\[\([^)]*\)\]|\(\[[^\]]*\]\)|\(\([^)]*\)\)|\{\{[^}]*\}\}|\[[^\]]*\]|\([^)]*\)|\{[^}]*\}|>[^\]]*\]))?`;

// Match piped/bare arrow: A --> B, A -->|label| B, A -->|"label"| B, A -.->|label| B, A ==> B
const PIPED_EDGE_RE = new RegExp(
  `^${NODE_ID}${OPT_NODE_SHAPE}\\s*(-->|--o|--x|---|-.->|==>|~~>)(?:\\|[^|]*\\|)?\\s*${NODE_ID}${OPT_NODE_SHAPE}(?:\\s*;)?$`,
);

// Match inline-labeled arrow: A -- text --> B, A -. text .-> B, A == text ==> B
const INLINE_LABEL_EDGE_RE = new RegExp(
  `^${NODE_ID}${OPT_NODE_SHAPE}\\s*(--\\s+[^\\n]+?\\s+-->|-\\.\\s+[^\\n]+?\\s+\\.->|==\\s+[^\\n]+?\\s+==>)\\s*${NODE_ID}${OPT_NODE_SHAPE}(?:\\s*;)?$`,
);

function normalizeArrow(rawArrow: string): string {
  if (rawArrow.startsWith('-.') && rawArrow.endsWith('.->')) return '-.->';
  if (rawArrow.startsWith('==') && rawArrow.endsWith('==>')) return '==>';
  if (rawArrow.startsWith('--') && rawArrow.endsWith('-->')) return '-->';
  return rawArrow;
}

/**
 * Lightweight mermaid parser — extracts node IDs and edges from mermaid text.
 * Handles: graph/flowchart LR/TD/TB, subgraph, labeled/unlabeled arrows, and node shapes.
 */
export function parseMermaid(text: string): MermaidElement {
  const nodes = new Set<string>();
  const edges = new Set<string>();

  const lines = text.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('%%'));

  for (const line of lines) {
    // Skip directives, classDef, click, style, etc.
    if (/^(graph|flowchart|sequenceDiagram|classDiagram|erDiagram|gantt|pie|gitGraph)/i.test(line)) continue;
    if (/^(classDef|class |click |style |linkStyle|subgraph|end$)/i.test(line)) continue;
    if (/^%%\{/.test(line)) continue;

    // 1. Standard/piped-label edge: A[Foo] -->|label| B[Bar]
    const pipedMatch = line.match(PIPED_EDGE_RE);
    if (pipedMatch) {
      const [, src, arrow, dst] = pipedMatch;
      const srcId = src.replace(/["']/g, '');
      const dstId = dst.replace(/["']/g, '');
      nodes.add(srcId);
      nodes.add(dstId);
      edges.add(`${srcId} ${arrow} ${dstId}`);
      continue;
    }

    // 2. Inline-labeled edge: A -- calls --> B, A -. async .-> B, A == sync ==> B
    const inlineMatch = line.match(INLINE_LABEL_EDGE_RE);
    if (inlineMatch) {
      const [, src, rawArrow, dst] = inlineMatch;
      const srcId = src.replace(/["']/g, '');
      const dstId = dst.replace(/["']/g, '');
      const arrow = normalizeArrow(rawArrow);
      nodes.add(srcId);
      nodes.add(dstId);
      edges.add(`${srcId} ${arrow} ${dstId}`);
      continue;
    }

    // 3. Fallback for chained or complex lines: split around arrow + optional |label|
    const fallbackMatch = line.match(
      /^([^\s[\]({]+).*?(-->|--o|--x|---|-.->|==>|~~>)(?:\|[^|]*\|)?\s+([^\s[\]({|;]+)/,
    );
    if (fallbackMatch) {
      const [, src, arrow, dst] = fallbackMatch;
      const srcId = src.replace(/["']/g, '');
      const dstId = dst.replace(/["']/g, '');
      nodes.add(srcId);
      nodes.add(dstId);
      edges.add(`${srcId} ${arrow} ${dstId}`);
      continue;
    }

    // 4. Standalone node: A[Label] or A((Label)) or A{Label}
    const nodeMatch = line.match(/^([^\s[\]({]+)[\[({]/);
    if (nodeMatch) {
      nodes.add(nodeMatch[1].replace(/["']/g, ''));
    }
  }

  return { nodes, edges };
}

export function diffMermaid(before: string, after: string): DiffResult {
  const prev = parseMermaid(before);
  const curr = parseMermaid(after);

  const added_nodes = [...curr.nodes].filter(n => !prev.nodes.has(n));
  const removed_nodes = [...prev.nodes].filter(n => !curr.nodes.has(n));
  const added_edges = [...curr.edges].filter(e => !prev.edges.has(e));
  const removed_edges = [...prev.edges].filter(e => !curr.edges.has(e));

  return {
    added_nodes,
    removed_nodes,
    added_edges,
    removed_edges,
    has_changes: added_nodes.length > 0 || removed_nodes.length > 0 || added_edges.length > 0 || removed_edges.length > 0,
  };
}

export function formatDiff(diff: DiffResult): string {
  if (!diff.has_changes) return 'No changes detected.\n';

  const lines: string[] = [];
  if (diff.added_nodes.length) {
    lines.push('Added nodes:');
    diff.added_nodes.forEach(n => lines.push(`  + ${n}`));
  }
  if (diff.removed_nodes.length) {
    lines.push('Removed nodes:');
    diff.removed_nodes.forEach(n => lines.push(`  - ${n}`));
  }
  if (diff.added_edges.length) {
    lines.push('Added edges:');
    diff.added_edges.forEach(e => lines.push(`  + ${e}`));
  }
  if (diff.removed_edges.length) {
    lines.push('Removed edges:');
    diff.removed_edges.forEach(e => lines.push(`  - ${e}`));
  }
  return lines.join('\n') + '\n';
}
