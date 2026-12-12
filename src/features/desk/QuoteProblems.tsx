import { Feedback } from '../../shared/ui';
import type { QuoteAnalysis } from './quote';

/**
 * Problems with the current quote, shown while the player types and before
 * anything is submitted (TASK-2.3.3): field errors (including off-tick
 * decimals), a crossed quote, not enough free cash or inventory, and the
 * position limit. Notes that do not block (a quote that will trade at once)
 * are shown separately. Messages are text, never color alone.
 */
export function QuoteProblems({ analysis, id }: { readonly analysis: QuoteAnalysis; readonly id: string }) {
  return (
    <div id={id}>
      {analysis.blocking.length > 0 ? (
        <Feedback tone="warning">
          This quote cannot be submitted yet:
          <span className="problem-list">
            {analysis.blocking.map((problem) => (
              <span key={problem} className="problem-list__item">
                {problem}
              </span>
            ))}
          </span>
        </Feedback>
      ) : (
        <Feedback tone="success">This quote passes every check and can be submitted.</Feedback>
      )}
      {analysis.notes.map((note) => (
        <Feedback key={note} tone="info">
          {note}
        </Feedback>
      ))}
    </div>
  );
}
