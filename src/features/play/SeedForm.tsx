import { useId, useState } from 'react';
import { hrefFor } from '../../app/routes';
import { Button } from '../../shared/ui';
import type { GameMode } from './modes';
import { runIdFor, SEED_PATTERN } from './runSetup';

/** Start the selected mode with a known seed, to play the same market again (TASK-2.7.2). */
export function SeedForm({ mode }: { readonly mode: GameMode }) {
  const [seed, setSeed] = useState('');
  const [error, setError] = useState<string | null>(null);
  const id = useId();
  return (
    <details>
      <summary>Play a market you know (use a seed)</summary>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const value = seed.trim().toLowerCase();
          if (!SEED_PATTERN.test(value)) setError('A seed is 8 to 32 letters or digits, for example 3f9a0c2b7d1e.');
          else window.location.hash = hrefFor('play-run', { runId: runIdFor(mode.id, value) });
        }}
      >
        <div className="ui-field">
          <label className="ui-field__label" htmlFor={id}>
            Seed
          </label>
          <p className="ui-field__hint" id={`${id}-hint`}>
            The same mode and seed always give the same market. You find the seed in the run record of any game.
          </p>
          <input id={id} className="ui-number-input" type="text" autoComplete="off" spellCheck={false} maxLength={40} value={seed} aria-invalid={error !== null} aria-describedby={`${id}-hint ${id}-error`} onChange={(e) => { setSeed(e.target.value); setError(null); }} />
          <p className="ui-field__error" id={`${id}-error`} role="alert">
            {error}
          </p>
        </div>
        <Button type="submit" variant="secondary">
          Start {mode.title} with this seed
        </Button>
      </form>
    </details>
  );
}
