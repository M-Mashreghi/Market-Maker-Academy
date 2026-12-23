import { useSyncExternalStore } from 'react';
import { Button } from '../shared/ui';
import { appOffline, offlineMessage, type OfflineStore } from './offline';

/** Offline and update messages (TASK-8.4.3), in one polite status region in the footer, so a new message never shifts the controls above it. */
export function OfflineNotice({ store = appOffline() }: { readonly store?: OfflineStore }) {
  const state = useSyncExternalStore(store.subscribe, store.get);
  const message = offlineMessage(state);
  return (
    <div role="status" className={message === null ? 'offline-notice offline-notice--empty' : 'offline-notice'}>
      {message !== null && (
        <p>
          {message}
          {state.support === 'update' && (
            <>
              {' '}
              Reloading ends a session that is still running; finished runs and your progress are kept.{' '}
              <Button variant="secondary" onClick={() => store.updateNow()}>
                Reload to update
              </Button>
            </>
          )}
        </p>
      )}
    </div>
  );
}
