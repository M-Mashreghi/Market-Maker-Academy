import type { ReactNode } from 'react';

export type FeedbackTone = 'info' | 'success' | 'warning' | 'error';

const LABELS: Record<FeedbackTone, string> = {
  info: 'Note',
  success: 'Done',
  warning: 'Warning',
  error: 'Error',
};

export interface FeedbackProps {
  readonly tone: FeedbackTone;
  readonly children: ReactNode;
}

/**
 * Feedback message. The tone is always spelled out as a text label, never
 * conveyed by color alone. Errors use `role="alert"` (assertive); other tones
 * use `role="status"` (polite) so routine updates do not flood screen readers.
 */
export function Feedback({ tone, children }: FeedbackProps) {
  return (
    <div className={`ui-feedback ui-feedback--${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <p>
        <span className="ui-feedback__label">{LABELS[tone]}: </span>
        {children}
      </p>
    </div>
  );
}
