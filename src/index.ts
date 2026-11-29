// oh-my-mermaid public API
export { initOmm, ensureOmmForRead, ensureOmmForWrite, resolveOmmPath, listClasses, readField, writeField, showClass, deleteClass, classExists } from './lib/store.js';
export { listPerspectives, listNodes, readNodeField, writeNodeField, showNode, nodeDir, readNodeMeta } from './lib/store.js';
export { diffMermaid, parseMermaid, formatDiff } from './lib/diff.js';
export { extractRefs, getIncomingRefs, getOutgoingRefs, buildRefGraph } from './lib/refs.js';
export { validateDiagram, VALID_CLASSDEF_NAMES, CLASSDEF_PALETTE } from './lib/validate.js';
export { exportMermaid } from './commands/export.js';
export type { ExportFormat, ExportOptions } from './commands/export.js';
export { VALID_FIELDS, FIELD_FILES } from './types.js';
export type { Field, ClassMeta, ClassData, DiffResult, RefEntry, OmmConfig, ValidationIssue, ValidationResult, NodeKind } from './types.js';
