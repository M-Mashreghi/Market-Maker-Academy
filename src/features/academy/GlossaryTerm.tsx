import { useId, useState } from 'react';
import type { GlossaryTerm as Term } from '../../content/schema';

/**
 * An inline glossary link (TASK-3.1.3): a button that shows the definition
 * right after it. No hover-only tooltip, so it works by keyboard and touch.
 */
export function GlossaryTerm({ term, label }: { readonly term: Term; readonly label: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <>
      <button type="button" className="term-link" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        {label}
      </button>
      <span id={id} className="term-definition" hidden={!open}>
        {' '}
        ({term.term}: {term.definition.replace(/\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, (_m, t: string, l?: string) => l ?? t)})
      </span>
    </>
  );
}
