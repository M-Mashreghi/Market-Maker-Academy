import { useId, useState } from 'react';
import { Button } from '../../shared/ui';

export type CopyText = (text: string) => Promise<void>;

/** The browser clipboard when it is there; otherwise a refusal the field explains (TASK-7.5.5). */
export const browserCopy: CopyText = (text) =>
  typeof navigator !== 'undefined' && navigator.clipboard !== undefined ? navigator.clipboard.writeText(text) : Promise.reject(new Error('no clipboard'));

/**
 * A read-only text field with a Copy button. When copying is blocked (no
 * clipboard, permission refused, insecure page) the text is selected and the
 * reader is told to copy it themselves, so nothing is lost.
 */
export function CopyField({ label, value, copy = browserCopy, multiline = false }: { readonly label: string; readonly value: string; readonly copy?: CopyText; readonly multiline?: boolean }) {
  const id = useId();
  const [status, setStatus] = useState('');
  const select = () => {
    const field = document.getElementById(id) as HTMLInputElement | HTMLTextAreaElement | null;
    field?.focus();
    field?.select();
  };
  return (
    <div className="copy-field">
      <label htmlFor={id}>{label}</label>
      {multiline ? <textarea id={id} className="share-text" readOnly rows={5} value={value} /> : <input id={id} className="share-text" readOnly value={value} />}
      <p>
        <Button
          variant="secondary"
          onClick={() => {
            copy(value).then(
              () => setStatus('Copied.'),
              () => {
                select();
                setStatus('Copying is blocked here; the text is selected, so copy it with your keyboard or menu.');
              },
            );
          }}
        >
          Copy {label.toLowerCase()}
        </Button>{' '}
        <span role="status">{status}</span>
      </p>
    </div>
  );
}
