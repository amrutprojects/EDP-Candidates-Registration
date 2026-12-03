import { Link } from 'react-router-dom';
import { fmtDate } from '../../components/ui';
import type { Approval, ReviewState, VerificationEvent } from '../../types';

/* A final verification, or one taken back, in words. */
export function verificationText(e: VerificationEvent): string {
  return e.action === 'VERIFY' ? 'Final verified' : 'Final verification taken back';
}

/* The badge colour of each state. */
const TONE: Record<ReviewState, string> = {
  AWAITING: 'PENDING',
  WITH_CANDIDATE: 'REJECTED',
  FINAL_VERIFIED: 'BATCH',
  IN_BATCH: 'APPROVED',
};

/*
 * Where a submitted form is (the list, a batch, and a student's page). There is no approval by officers in this program: the
 * program team verifies each document, gives the form its final verification (it can be taken back while the student is in
 * no batch), and puts final verified students into a batch, where a form ends. `waiting` = the form is submitted and with
 * the panel; `batch` = name the student's batch (not on the batch's own page).
 */
export default function ApprovalStageCell({ approval: a, waiting, batch = true }: { approval: Approval | null; waiting: boolean; batch?: boolean }) {
  if (!a) return <span className="muted fs13">{waiting ? 'Not verified yet' : '—'}</span>;
  const ev = a.last_event;
  const undone = ev?.action === 'UNVERIFY' && !a.final_verified ? ev : null;
  return (
    <div className="do-cell">
      <span className={`badge do-${TONE[a.stage]}`}>{a.stage_label}</span>
      {undone ? (
        <div className="do-reason">
          <b>Final verification taken back:</b> {undone.reason}
        </div>
      ) : null}
      {batch && a.batch ? (
        <div className="do-batch">
          Batch: <Link to={`/manage/batches/${encodeURIComponent(a.batch.id)}`}>{a.batch.name}</Link>
        </div>
      ) : null}
      {a.final_verified && a.final_verified_at ? (
        <div className="hint">
          Final verified{a.final_verified_by ? ` by ${a.final_verified_by}` : ''} · {fmtDate(a.final_verified_at)}
        </div>
      ) : undone ? (
        <div className="hint">
          {fmtDate(undone.at)}
          {undone.by ? ` · ${undone.by}` : ''}
        </div>
      ) : null}
    </div>
  );
}
