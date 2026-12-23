import { CONTROL_KEYS, DESK_SHORTCUTS } from './shortcuts';

/** The keyboard reference, shown in Settings and from the desk (TASK-8.3.3). */
export function ShortcutList({ enabled }: { readonly enabled: boolean }) {
  return (
    <>
      <table>
        <caption>Desk shortcuts{enabled ? '' : ' (turned off in Settings)'}</caption>
        <thead>
          <tr><th scope="col">Keys</th><th scope="col">What it does</th></tr>
        </thead>
        <tbody>
          {DESK_SHORTCUTS.map((s) => (
            <tr key={s.code}><th scope="row"><kbd>{s.keys}</kbd></th><td>{s.action}</td></tr>
          ))}
        </tbody>
      </table>
      <table>
        <caption>Keys on focused controls (always on)</caption>
        <thead>
          <tr><th scope="col">Keys</th><th scope="col">Where</th><th scope="col">What it does</th></tr>
        </thead>
        <tbody>
          {CONTROL_KEYS.map((k) => (
            <tr key={k.keys + k.where}><th scope="row"><kbd>{k.keys}</kbd></th><td>{k.where}</td><td>{k.action}</td></tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
