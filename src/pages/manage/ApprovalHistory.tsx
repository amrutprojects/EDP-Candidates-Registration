import { fmtDate } from '../../components/ui';
import type { VerificationEvent } from '../../types';
import { verificationText } from './ApprovalStageCell';

/* A student's verification history, newest first: every final verification and every one taken back, who, when and why. */
export default function ApprovalHistory({ events }: { events: VerificationEvent[] }) {
  if (!events.length) return <p className="muted">No final verification yet.</p>;
  return (
    <div className="fu-history approval-history">
      <ol>
        {events.map((e, i) => (
          <li key={`${e.at}-${i}`}>
            <div className="row">
              <span className={`badge do-${e.action === 'UNVERIFY' ? 'REJECTED' : 'APPROVED'}`}>{verificationText(e)}</span>
              <span className="hint">
                {fmtDate(e.at)}
                {e.by ? ` · ${e.by}` : ''}
              </span>
            </div>
            {e.reason ? (
              <p className="fu-note-full">
                {e.action === 'UNVERIFY' ? 'Reason' : 'Note'}: {e.reason}
              </p>
            ) : null}
          </li>
        ))}
      </ol>
    </div>
  );
}
