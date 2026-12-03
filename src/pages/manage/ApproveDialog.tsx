import { useState } from 'react';
import { api, ApiError } from '../../api';
import { Field, Modal, Notice } from '../../components/ui';
import type { Applicant } from '../../types';

/* A note kept with a final verification (optional), or the reason for taking one back (required). */
export const VERIFICATION_REASON_MIN = 3;
export const VERIFICATION_REASON_MAX = 500;

/* What is verified: one form (its row's Final verify) or the ticked rows (Final verify selected). */
export type ApproveTarget = { kind: 'one'; applicant: Applicant } | { kind: 'selected'; applicants: Applicant[] };

/*
 * The confirmation before the final verification — POST /manage/applicants/:id/final-verify or
 * /manage/applicants/final-verify-selected on Yes, with an optional note (one for all the selected forms). A final verified
 * form waits for a batch; there is no approval after it.
 */
export default function ApproveDialog({
  target,
  onClose,
  onDone,
}: {
  target: ApproveTarget;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const typed = reason.trim();

  const confirm = async () => {
    if (typed && [...typed].length < VERIFICATION_REASON_MIN) {
      setReasonError(`A note needs at least ${VERIFICATION_REASON_MIN} characters (or leave it empty).`);
      return;
    }
    if (typed.length > VERIFICATION_REASON_MAX) {
      setReasonError(`The note can have at most ${VERIFICATION_REASON_MAX} characters.`);
      return;
    }
    setBusy(true);
    setError('');
    setReasonError('');
    try {
      if (target.kind === 'one') {
        await api<{ verified: number }>(`/manage/applicants/${target.applicant.id}/final-verify`, {
          method: 'POST',
          realm: 'manage',
          body: typed ? { reason: typed } : {},
        });
        onDone(`${target.applicant.name}'s form is final verified. Put it into a batch from the list.`);
        return;
      }
      const res = await api<{ verified: number; skipped: number }>('/manage/applicants/final-verify-selected', {
        method: 'POST',
        realm: 'manage',
        body: { ids: target.applicants.map((a) => a.id), ...(typed ? { reason: typed } : {}) },
      });
      const { verified, skipped } = res.data;
      onDone(
        (verified
          ? `${verified} form${verified === 1 ? '' : 's'} final verified. Put ${verified === 1 ? 'it' : 'them'} into a batch from the list.`
          : 'None of the selected forms was waiting for verification.') +
          (skipped
            ? ` ${skipped} selected form${skipped === 1 ? ' was' : 's were'} skipped (already verified, a document still to verify, or not submitted).`
            : ''),
      );
    } catch (e) {
      const onReason = e instanceof ApiError ? e.fields().reason : undefined;
      if (onReason) setReasonError(onReason);
      else setError(e instanceof ApiError || e instanceof Error ? e.message : 'Could not verify');
      setBusy(false);
    }
  };

  const n = target.kind === 'selected' ? target.applicants.length : 1;
  return (
    <Modal
      alert
      title={
        target.kind === 'one'
          ? `Are you sure you want to give ${target.applicant.name}'s form its final verification?`
          : `Are you sure you want to final verify ${n} selected form${n === 1 ? '' : 's'}?`
      }
      onClose={() => !busy && onClose()}
    >
      {error ? <Notice tone="error">{error}</Notice> : null}
      <p>
        {target.kind === 'one'
          ? `The submitted form${target.applicant.registration_id ? ` (${target.applicant.registration_id})` : ''} will be final verified and wait for a batch. It can no longer be edited, and its documents can no longer be checked, unless the final verification is taken back (possible while the student is in no batch).`
          : `Each selected form whose documents are all verified will be final verified and wait for a batch; any other is skipped.`}
      </p>
      {target.kind === 'selected' ? (
        <ul className="approve-list">
          {target.applicants.map((a) => (
            <li key={a.id}>
              {a.name}
              {a.registration_id ? <span className="hint"> · {a.registration_id}</span> : null}
            </li>
          ))}
        </ul>
      ) : null}
      <Field
        id="approve-reason"
        label="Note (optional)"
        error={reasonError}
        hint={`Kept in the verification history${n > 1 ? ' of each form' : ''}. ${typed.length}/${VERIFICATION_REASON_MAX}`}
      >
        <textarea
          id="approve-reason"
          className="inp"
          rows={3}
          maxLength={VERIFICATION_REASON_MAX + 20}
          value={reason}
          disabled={busy}
          aria-invalid={reasonError ? true : undefined}
          onChange={(e) => {
            setReason(e.target.value);
            setReasonError('');
          }}
          placeholder="e.g. All documents checked against the originals"
        />
      </Field>
      <div className="actions">
        <button className="btn ghost" onClick={onClose} disabled={busy} data-autofocus>
          Cancel
        </button>
        <button className="btn" onClick={() => void confirm()} disabled={busy}>
          {busy ? 'Verifying…' : target.kind === 'selected' ? 'Yes, final verify selected' : 'Yes, final verify'}
        </button>
      </div>
    </Modal>
  );
}

/*
 * Taking a final verification back (POST /manage/applicants/:id/final-verify/undo), with the reason; only while the student
 * is in no batch. The form is with the panel again: it can be corrected, its documents checked and verified again.
 */
export function UndoVerifyDialog({
  applicant,
  onClose,
  onDone,
}: {
  applicant: { id: string; name: string };
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const typed = reason.trim();

  const confirm = async () => {
    if ([...typed].length < VERIFICATION_REASON_MIN) {
      setReasonError(`Enter a reason of at least ${VERIFICATION_REASON_MIN} characters.`);
      return;
    }
    if (typed.length > VERIFICATION_REASON_MAX) {
      setReasonError(`The reason can have at most ${VERIFICATION_REASON_MAX} characters.`);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api(`/manage/applicants/${applicant.id}/final-verify/undo`, { method: 'POST', realm: 'manage', body: { reason: typed } });
      onDone(`${applicant.name}'s final verification was taken back. The form is with the panel again.`);
    } catch (e) {
      const onReason = e instanceof ApiError ? e.fields().reason : undefined;
      if (onReason) setReasonError(onReason);
      else setError(e instanceof ApiError || e instanceof Error ? e.message : 'Could not take the final verification back');
      setBusy(false);
    }
  };

  return (
    <Modal alert title={`Take back ${applicant.name}'s final verification?`} onClose={() => !busy && onClose()}>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <p>The form goes back to "awaiting verification": it can be corrected and its documents checked again.</p>
      <Field
        id="undo-reason"
        label="Reason"
        required
        error={reasonError}
        hint={`Kept in the verification history. ${typed.length}/${VERIFICATION_REASON_MAX}`}
      >
        <textarea
          id="undo-reason"
          className="inp"
          rows={3}
          maxLength={VERIFICATION_REASON_MAX + 20}
          value={reason}
          disabled={busy}
          aria-invalid={reasonError ? true : undefined}
          onChange={(e) => {
            setReason(e.target.value);
            setReasonError('');
          }}
          data-autofocus
        />
      </Field>
      <div className="actions">
        <button className="btn ghost" onClick={onClose} disabled={busy}>
          Cancel
        </button>
        <button className="btn danger" onClick={() => void confirm()} disabled={busy || !typed}>
          {busy ? 'Taking back…' : 'Yes, take it back'}
        </button>
      </div>
    </Modal>
  );
}
