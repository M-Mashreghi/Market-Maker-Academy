/**
 * Static purity scanner for `src/core` (CLAUDE.md "Absolute architecture rules").
 * Test-only helper: it is not part of the shipped core.
 */
export interface BoundaryViolation {
  readonly line: number;
  readonly rule: string;
  readonly text: string;
}

const FORBIDDEN_IMPORTS: ReadonlyArray<{ rule: string; pattern: RegExp }> = [
  { rule: 'no-react-in-core', pattern: /from\s+['"](react|react-dom)(\/[^'"]*)?['"]/ },
  { rule: 'no-ui-layer-import', pattern: /from\s+['"](\.\.\/)+(app|features|shared|styles|content)(\/|['"])/ },
  { rule: 'no-node-builtins', pattern: /from\s+['"](node:[^'"]+|fs|path|crypto|os|child_process)['"]/ },
];

const FORBIDDEN_CALLS: ReadonlyArray<{ rule: string; pattern: RegExp }> = [
  { rule: 'no-math-random', pattern: /\bMath\.random\s*\(/ },
  { rule: 'no-wall-clock', pattern: /\b(Date\.now|performance\.now)\s*\(|\bnew\s+Date\s*\(/ },
  { rule: 'no-timers', pattern: /\b(setTimeout|setInterval|requestAnimationFrame|queueMicrotask)\s*\(/ },
  { rule: 'no-browser-globals', pattern: /\b(window|document|navigator|localStorage|sessionStorage|indexedDB)\s*\./ },
  { rule: 'no-network', pattern: /\b(fetch|XMLHttpRequest|WebSocket|EventSource)\s*\(|\bnew\s+(XMLHttpRequest|WebSocket|EventSource)\b/ },
  { rule: 'no-dynamic-code', pattern: /\beval\s*\(|\bnew\s+Function\s*\(|\bFunction\s*\(/ },
];

/** Strip line and block comments so documentation may mention banned APIs. */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

export function scanCoreSource(source: string): BoundaryViolation[] {
  const violations: BoundaryViolation[] = [];
  const lines = stripComments(source).split('\n');
  lines.forEach((text, index) => {
    for (const { rule, pattern } of [...FORBIDDEN_IMPORTS, ...FORBIDDEN_CALLS]) {
      if (pattern.test(text)) violations.push({ line: index + 1, rule, text: text.trim() });
    }
  });
  return violations;
}
