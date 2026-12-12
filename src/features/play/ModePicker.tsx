import { DIFFICULTY_LABEL, GAME_MODES, type GameMode, type GameModeId } from './modes';

export interface ModePickerProps {
  readonly selected: GameModeId;
  readonly onSelect: (id: GameModeId) => void;
}

/**
 * Mode cards (TASK-2.2.2): a native radio group, so arrow keys move between
 * modes and the choice is announced, styled as cards. Each card shows the
 * mode's name, one-line summary, difficulty and estimated play length.
 */
export function ModePicker({ selected, onSelect }: ModePickerProps) {
  return (
    <fieldset className="mode-picker">
      <legend>Choose a game mode</legend>
      {GAME_MODES.map((mode: GameMode) => (
        <label key={mode.id} className="mode-card" data-selected={mode.id === selected}>
          <input
            type="radio"
            name="game-mode"
            value={mode.id}
            checked={mode.id === selected}
            onChange={() => onSelect(mode.id)}
          />
          <span className="mode-card__title">{mode.title}</span>
          <span className="mode-card__summary">
            {mode.summary} <span className="mode-card__meta">{DIFFICULTY_LABEL[mode.difficulty]} · about {mode.estimatedMinutes} minutes</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
