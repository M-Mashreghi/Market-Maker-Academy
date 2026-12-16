import { useId, useState, type ReactNode } from 'react';

/**
 * A term with its plain-language explanation behind a button. Unlike a hover
 * tooltip it works by touch and keyboard, stays open until closed (Escape or
 * the button) and can be zoomed or selected.
 */
export function Term({ name, children }: { readonly name: string; readonly children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <span onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      {name}{' '}
      <button type="button" className="term__button" aria-expanded={open} aria-controls={id} aria-label={`What is ${name.toLowerCase()}?`} onClick={() => setOpen(!open)}>
        ?
      </button>
      <span id={id} className="term__text" hidden={!open}>
        {children}
      </span>
    </span>
  );
}
