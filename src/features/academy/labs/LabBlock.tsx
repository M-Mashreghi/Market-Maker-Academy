import type { LabKind, LabParams } from '../../../content/schema';

/** Interactive examples arrive in TASK-3.1.4; until then the block says which one it is. */
export function LabBlock({ lab }: { readonly lab: LabKind; readonly params: LabParams }) {
  return <p className="muted">Interactive example: {lab.replace('_', ' ')}.</p>;
}
