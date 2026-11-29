import type { IncomingMessage, ServerResponse } from 'node:http';
import { listClasses, showClass, readMeta, readField, listNodes, showNode } from '../lib/store.js';
import { diffMermaid } from '../lib/diff.js';
import { getIncomingRefs, getOutgoingRefs } from '../lib/refs.js';

function json(res: ServerResponse, data: unknown, status = 200): void {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
  res.end(JSON.stringify(data));
}

function safeDecodeSegment(raw: string): string | null {
  try {
    const decoded = decodeURIComponent(raw);
    if (!decoded || decoded === '.' || decoded === '..' || decoded.includes('/') || decoded.includes('\\') || decoded.includes('\0')) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function handleApi(req: IncomingMessage, res: ServerResponse): boolean {
  const host = req.headers.host || '127.0.0.1';
  const url = new URL(req.url || '/', `http://${host}`);
  const pathname = url.pathname;

  // GET /api/classes
  if (pathname === '/api/classes') {
    json(res, listClasses());
    return true;
  }

  // GET /api/class/:name
  const classMatch = pathname.match(/^\/api\/class\/([^/]+)$/);
  if (classMatch) {
    const className = safeDecodeSegment(classMatch[1]);
    if (!className) {
      json(res, { error: 'invalid element path' }, 400);
      return true;
    }
    const data = showClass(className);
    if (!data) {
      json(res, { error: 'element not found' }, 404);
    } else {
      json(res, data);
    }
    return true;
  }

  // GET /api/class/:name/diff
  const diffMatch = pathname.match(/^\/api\/class\/([^/]+)\/diff$/);
  if (diffMatch) {
    const className = safeDecodeSegment(diffMatch[1]);
    if (!className) {
      json(res, { error: 'invalid element path' }, 400);
      return true;
    }
    const current = readField(className, 'diagram');
    const meta = readMeta(className);
    const prev = meta?.prev_diagram;
    if (!current || !prev) {
      json(res, { error: 'no diff available', has_changes: false });
    } else {
      const diff = diffMermaid(prev, current);
      json(res, { ...diff, prev_diagram: prev, current_diagram: current });
    }
    return true;
  }

  // GET /api/class/:name/refs
  const refsMatch = pathname.match(/^\/api\/class\/([^/]+)\/refs$/);
  if (refsMatch) {
    const className = safeDecodeSegment(refsMatch[1]);
    if (!className) {
      json(res, { error: 'invalid element path' }, 400);
      return true;
    }
    const incoming = getIncomingRefs(className);
    const outgoing = getOutgoingRefs(className);
    json(res, { incoming, outgoing });
    return true;
  }

  // GET /api/class/:perspective/nodes
  const nodesMatch = pathname.match(/^\/api\/class\/([^/]+)\/nodes$/);
  if (nodesMatch) {
    const perspective = safeDecodeSegment(nodesMatch[1]);
    if (!perspective) {
      json(res, { error: 'invalid element path' }, 400);
      return true;
    }
    const children = listNodes(perspective);
    json(res, { perspective, children });
    return true;
  }

  // GET /api/class/:perspective/node/:path+
  const nodeMatch = pathname.match(/^\/api\/class\/([^/]+)\/node\/(.+)$/);
  if (nodeMatch) {
    const perspective = safeDecodeSegment(nodeMatch[1]);
    const rawSegments = nodeMatch[2].split('/');
    const decodedSegments = rawSegments.map(safeDecodeSegment);
    if (!perspective || decodedSegments.some(s => s === null)) {
      json(res, { error: 'invalid element path' }, 400);
      return true;
    }
    const nodePath = decodedSegments as string[];
    const lastSegment = nodePath[nodePath.length - 1];

    if (lastSegment === 'nodes') {
      const parentPath = nodePath.slice(0, -1);
      const children = listNodes(perspective, parentPath);
      json(res, { perspective, path: parentPath, children });
      return true;
    }

    const data = showNode(perspective, nodePath);
    if (!data) {
      json(res, { error: 'node not found' }, 404);
    } else {
      const children = listNodes(perspective, nodePath);
      json(res, { ...data, children });
    }
    return true;
  }

  return false;
}
