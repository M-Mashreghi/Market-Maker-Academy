/**
 * Renders lesson markup (TASK-3.1.2) into React elements. It never produces
 * HTML strings and never uses dangerouslySetInnerHTML: every piece of text is
 * a React text node, so content cannot inject markup or script.
 *
 * Supported: paragraphs (blank line), "- " list items, **bold**, *emphasis*,
 * `code`, [[term]] and [[term|label]]. Anything else is shown as literal text.
 */
import { Fragment, type ReactNode } from 'react';

export type TermRenderer = (termId: string, label: string, key: string) => ReactNode;

const INLINE = /\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`|\[\[([a-z][a-z0-9-]*)(?:\|([^\][|]+))?\]\]/g;

export function renderInline(text: string, renderTerm: TermRenderer, keyPrefix = 'i'): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    const at = m.index;
    if (at > last) out.push(text.slice(last, at));
    const key = `${keyPrefix}-${at}`;
    if (m[1] !== undefined) out.push(<strong key={key}>{m[1]}</strong>);
    else if (m[2] !== undefined) out.push(<em key={key}>{m[2]}</em>);
    else if (m[3] !== undefined) out.push(<code key={key}>{m[3]}</code>);
    else if (m[4] !== undefined) out.push(<Fragment key={key}>{renderTerm(m[4], m[5] ?? m[4], key)}</Fragment>);
    last = at + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Paragraphs and lists. Consecutive "- " lines form one list. */
export function Markup({ text, renderTerm }: { readonly text: string; readonly renderTerm: TermRenderer }) {
  const blocks = text.split(/\n\s*\n/).map((b) => b.trim()).filter((b) => b.length > 0);
  return (
    <>
      {blocks.map((block, bi) => {
        const lines = block.split('\n').map((l) => l.trim());
        if (lines.every((l) => l.startsWith('- '))) {
          return (
            <ul key={bi}>
              {lines.map((l, li) => (
                <li key={li}>{renderInline(l.slice(2), renderTerm, `${bi}-${li}`)}</li>
              ))}
            </ul>
          );
        }
        return <p key={bi}>{renderInline(lines.join(' '), renderTerm, `${bi}`)}</p>;
      })}
    </>
  );
}
