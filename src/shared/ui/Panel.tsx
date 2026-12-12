import { useId, type ReactNode } from 'react';

export interface PanelProps {
  readonly title: string;
  /** Heading level inside the page outline; panels never render an h1. */
  readonly level?: 2 | 3;
  readonly children: ReactNode;
}

/** A labelled region: the heading names the section for assistive technology. */
export function Panel({ title, level = 2, children }: PanelProps) {
  const headingId = useId();
  const Heading = level === 2 ? 'h2' : 'h3';
  return (
    <section className="ui-panel" aria-labelledby={headingId}>
      <Heading id={headingId} className="ui-panel__title">
        {title}
      </Heading>
      {children}
    </section>
  );
}
