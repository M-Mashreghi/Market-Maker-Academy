import { useEffect, useRef, useState } from 'react';
import type { PublicRunView, ScenarioDefinition } from '../../core/types';
import { riskAlerts } from './account';

/**
 * Announces a risk warning once, when it first appears (TASK-8.3.2). The
 * account panel lists all current warnings; this hidden polite region only
 * speaks for new ones and when all clear, so a running clock never floods a
 * screen reader with repeats.
 */
export function RiskAnnouncer({ view, scenario }: { readonly view: PublicRunView; readonly scenario: ScenarioDefinition }) {
  const alerts = riskAlerts(view, scenario);
  const key = alerts.map((a) => a.id).join(' ');
  const seen = useRef<ReadonlySet<string>>(new Set());
  const [message, setMessage] = useState('');
  useEffect(() => {
    const current = riskAlerts(view, scenario);
    const fresh = current.filter((a) => !seen.current.has(a.id));
    if (fresh.length > 0) setMessage(`Risk warning: ${fresh.map((a) => a.text).join(' ')}`);
    else if (current.length === 0 && seen.current.size > 0) setMessage('Risk warnings cleared.');
    seen.current = new Set(current.map((a) => a.id));
    // Only a change in which warnings exist matters, not every new view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return (
    <div className="visually-hidden" role="status" aria-live="polite">
      {message}
    </div>
  );
}
