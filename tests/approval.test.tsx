import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import ManagePage from '../src/pages/manage/ManagePage';
import { SessionProvider } from '../src/session';
import { REVIEW_STATE_LABEL, type Applicant, type Approval, type ReviewState, type VerificationEvent } from '../src/types';

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const base = (id: string, name: string, over: Partial<Applicant>): Applicant => ({
  id,
  name,
  email: `${id}@example.com`,
  mobile_number: '9000000000',
  stage: 'SUBMITTED',
  stage_label: 'Form submitted',
  account_created_at: '2026-10-24T11:30:00Z',
  otp_verified_at: '2026-10-24T11:55:00Z',
  last_login_at: null,
  basic_completed_at: '2026-10-24T11:57:00Z',
  main_completed_at: '2026-10-24T12:00:00Z',
  submitted_at: '2026-10-24T12:10:00Z',
  registration_id: null,
  registration_number: null,
  district_id: 'd1111111-1111-4111-8111-111111111111',
  district: 'Pune',
  category: 'Maratha',
  centre: 'Pune Centre',
  documents: { uploaded: 10, verified: 10 },
  documents_verified: true,
  final_verified: false,
  last_activity_at: '2026-10-24T12:10:00Z',
  follow_up: null,
  can_verify: false,
  can_unverify: false,
  can_batch: false,
  approval: null,
  ...over,
});
const approval = (stage: ReviewState, over: Partial<Approval> = {}): Approval => ({
  stage,
  stage_label: REVIEW_STATE_LABEL[stage],
  final_verified: stage === 'FINAL_VERIFIED' || stage === 'IN_BATCH',
  final_verified_at: null,
  final_verified_by: null,
  last_event: null,
  batch: null,
  ...over,
});
const VERIFIED_AT = '2026-11-24T10:00:00Z';
const VERIFY: VerificationEvent = { action: 'VERIFY', reason: null, by: 'Program Admin', at: VERIFIED_AT };
/* Final verified by the program team, waiting for a batch (or, with `batch`, in one). */
const verified = (stage: 'FINAL_VERIFIED' | 'IN_BATCH' = 'FINAL_VERIFIED', over: Partial<Approval> = {}) =>
  approval(stage, { final_verified_at: VERIFIED_AT, final_verified_by: 'Program Admin', last_event: VERIFY, ...over });
const BATCH = { id: 'b1', name: 'Pune Batch 1', code: 'EDP-B-0001' };

const ID = {
  draft: '11111111-1111-4111-8111-111111111111',
  submitted: '22222222-2222-4222-8222-222222222222',
  takenBack: '44444444-4444-4444-8444-444444444444',
  withCandidate: '77777777-7777-4777-8777-777777777777',
  waiting: '66666666-6666-4666-8666-666666666666',
  inBatch: '55555555-5555-4555-8555-555555555555',
  unverified: '88888888-8888-4888-8888-888888888888',
};

/* `selected` answers POST /manage/applicants/final-verify-selected (else: every id verified). */
function mockApi(role: 'ADMIN' | 'VIEWER' = 'ADMIN', opts: { one?: () => Response | null; selected?: (ids: string[]) => Response } = {}) {
  const done = new Set<string>();
  const calls: { method: string; url: string; body?: unknown }[] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    calls.push({ method, url, body });
    if (url.endsWith('/manage/me')) return json(200, { data: { id: 'm1', name: 'Program Admin', email: 'a@example.com', role } });
    if (url.endsWith('/manage/summary'))
      return json(200, {
        data: {
          total: 7,
          counts: {},
          stages: [],
          follow_ups: { NONE: 7, PENDING: 0, CALLED: 0, SECOND_CALL: 0, FORM_FILLED: 0 },
          approvals: { AWAITING: 3, WITH_CANDIDATE: 1, FINAL_VERIFIED: 1, IN_BATCH: 1 },
        },
      });
    if (url.endsWith('/manage/filters')) return json(200, { data: { districts: [], categories: [], centres: [], stages: [] } });
    if (url.endsWith('/manage/settings/batch')) return json(200, { data: { size: 30, updated_at: null, updated_by: null } });
    if (url.includes('/manage/applicants?')) {
      /* A form with the panel: final verified once POSTed. */
      const awaiting = (id: string, over: Partial<Applicant> = {}): Partial<Applicant> =>
        done.has(id)
          ? { final_verified: true, can_unverify: true, can_batch: true, approval: verified() }
          : { can_verify: true, approval: approval('AWAITING'), ...over };
      const rows = [
        base(ID.draft, 'Draft Student', {
          stage: 'MAIN_DONE',
          stage_label: 'Step 2 filled (Main Form)',
          submitted_at: null,
          documents: { uploaded: 0, verified: 0 },
          documents_verified: false,
        }),
        /* With the panel, but not every document is verified: it cannot be final verified yet. */
        base(ID.unverified, 'Rohan Pawar', { documents: { uploaded: 10, verified: 7 }, documents_verified: false, approval: approval('AWAITING') }),
        base(ID.submitted, 'Asha Kulkarni', awaiting(ID.submitted)),
        /* Its final verification was taken back: with the panel again. */
        base(
          ID.takenBack,
          'Meera Joshi',
          awaiting(ID.takenBack, {
            approval: approval('AWAITING', {
              last_event: { action: 'UNVERIFY', reason: 'Aadhaar copy is not readable', by: 'Program Admin', at: '2026-11-24T12:00:00Z' },
            }),
          }),
        ),
        base(ID.withCandidate, 'Pooja Kale', { returned_at: '2026-11-25T09:00:00Z', approval: approval('WITH_CANDIDATE') }),
        base(ID.waiting, 'Sneha Gaikwad', { final_verified: true, can_unverify: true, can_batch: true, approval: verified() }),
        base(ID.inBatch, 'Omkar Shinde', { final_verified: true, can_delete: false, approval: verified('IN_BATCH', { batch: BATCH }) }),
      ];
      return json(200, { data: rows, meta: { page: 1, limit: 25, total: rows.length, totalPages: 1 } });
    }
    if (method === 'POST' && url.endsWith('/manage/applicants/final-verify-selected')) {
      const { ids } = body as { ids: string[] };
      if (opts.selected) return opts.selected(ids);
      ids.forEach((id) => done.add(id));
      return json(200, { data: { verified: ids.length, skipped: 0 }, message: `${ids.length} form(s) final verified` });
    }
    const one = /\/manage\/applicants\/([^/]+)\/final-verify$/.exec(url)?.[1];
    if (method === 'POST' && one) {
      const answer = opts.one?.();
      if (answer) return answer;
      done.add(one);
      return json(200, { data: { verified: 1 }, message: 'Form final verified' });
    }
    return json(404, { message: 'not mocked' });
  });
  return calls;
}

beforeEach(() => localStorage.setItem('edp.manage.token', 'manage-token'));
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const renderPage = () =>
  render(
    <MemoryRouter>
      <SessionProvider>
        <ManagePage />
      </SessionProvider>
    </MemoryRouter>,
  );
const row = (name: string) => screen.getByRole('row', { name: new RegExp(name) });
const verifyPosts = (calls: ReturnType<typeof mockApi>) => calls.filter((c) => c.method === 'POST' && c.url.includes('/final-verify'));

describe('Tracking panel: final verification', () => {
  it("shows each student's verification, batch and a final verification taken back, and checkboxes only where an action applies", async () => {
    mockApi();
    renderPage();
    expect(await screen.findByRole('columnheader', { name: 'Verification' })).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Approval stage' })).not.toBeInTheDocument();
    await screen.findByText('Asha Kulkarni');
    const verification = screen.getAllByRole('columnheader').findIndex((h) => h.textContent === 'Verification');
    expect(within(row('Draft Student')).getAllByRole('cell')[verification]).toHaveTextContent(/^—$/);
    expect(within(row('Asha Kulkarni')).getByText('Submitted: awaiting verification')).toBeInTheDocument();
    /* Taken back: the reason, and with the panel again. */
    expect(within(row('Meera Joshi')).getByText('Submitted: awaiting verification')).toBeInTheDocument();
    expect(row('Meera Joshi')).toHaveTextContent('Final verification taken back: Aadhaar copy is not readable');
    expect(row('Sneha Gaikwad')).toHaveTextContent(/Final verified by Program Admin · /);
    expect(within(row('Omkar Shinde')).getByRole('link', { name: 'Pune Batch 1' })).toHaveAttribute('href', '/manage/batches/b1');

    expect(within(row('Asha Kulkarni')).getByRole('checkbox', { name: "Select Asha Kulkarni's form for final verification" })).toBeInTheDocument();
    expect(within(row('Meera Joshi')).getByRole('checkbox', { name: "Select Meera Joshi's form for final verification" })).toBeInTheDocument();
    /* Final verified and in no batch: ticked for a batch instead. */
    expect(within(row('Sneha Gaikwad')).getByRole('checkbox', { name: 'Select Sneha Gaikwad for a batch' })).toBeInTheDocument();
    for (const name of ['Draft Student', 'Rohan Pawar', 'Pooja Kale', 'Omkar Shinde'])
      expect(within(row(name)).queryByRole('checkbox')).not.toBeInTheDocument();
    for (const name of ['Draft Student', 'Pooja Kale', 'Sneha Gaikwad', 'Omkar Shinde'])
      expect(within(row(name)).queryByRole('button', { name: /^Final verify/ })).not.toBeInTheDocument();
  });

  it('shows the four review states of a submitted form, each with its own badge', async () => {
    mockApi();
    renderPage();
    await screen.findByText('Asha Kulkarni');
    for (const [name, label, tone] of [
      ['Asha Kulkarni', 'Submitted: awaiting verification', 'do-PENDING'],
      ['Pooja Kale', 'Sent back to the candidate', 'do-REJECTED'],
      ['Sneha Gaikwad', 'Final verified: waiting for a batch', 'do-BATCH'],
      ['Omkar Shinde', 'In a batch', 'do-APPROVED'],
    ] as const)
      expect(within(row(name)).getByText(label)).toHaveClass(tone);
  });

  it("shows each student's district, category, centre and documents mark", async () => {
    mockApi();
    renderPage();
    await screen.findByText('Asha Kulkarni');
    const asha = within(row('Asha Kulkarni'));
    for (const [label, value] of [
      ['District', 'Pune'],
      ['Category', 'Maratha'],
      ['Centre', 'Pune Centre'],
      ['Documents', '10/10 verified'],
    ])
      expect(asha.getByText(label!, { selector: 'dt' }).nextElementSibling).toHaveTextContent(value!);
    expect(asha.getByText('10/10 verified')).toHaveClass('active');
    expect(within(row('Rohan Pawar')).getByText('7/10 verified')).not.toHaveClass('active');
    expect(within(row('Draft Student')).getByText('Documents', { selector: 'dt' }).nextElementSibling).toHaveTextContent('—');
  });

  it('a submitted form whose documents are not all verified says so, with a link to the student page', async () => {
    mockApi();
    renderPage();
    await screen.findByText('Rohan Pawar');
    expect(within(row('Rohan Pawar')).getByText('Submitted: awaiting verification')).toBeInTheDocument();
    const first = within(row('Rohan Pawar')).getByRole('link', { name: 'Verify the documents of Rohan Pawar first' });
    expect(first).toHaveTextContent('First verify all documents, then final verify');
    expect(first).toHaveAttribute('href', `/manage/applicants/${ID.unverified}`);
    /* Final verify is there, blurred and locked, until every document is verified. */
    const verify = within(row('Rohan Pawar')).getByRole('button', { name: "Final verify Rohan Pawar's form" });
    expect(verify).toBeDisabled();
    expect(verify).toHaveClass('locked');
    expect(verify).toHaveAccessibleDescription(/verify (all|the) documents/i);
    /* Not for a draft, one that can be final verified, one with the candidate, or one final verified. */
    expect(screen.getAllByText('First verify all documents, then final verify')).toHaveLength(1);
  });

  it('final verifies one form after confirmation; it then waits for a batch', async () => {
    const calls = mockApi();
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: "Final verify Asha Kulkarni's form" }));
    const dialog = screen.getByRole('alertdialog', { name: "Are you sure you want to give Asha Kulkarni's form its final verification?" });
    expect(dialog).toHaveTextContent(
      'The submitted form will be final verified and wait for a batch. It can no longer be edited, and its documents can no longer be checked, unless the final verification is taken back (possible while the student is in no batch).',
    );
    /* A note may be kept with it; none is needed. */
    expect(within(dialog).getByLabelText(/^Note \(optional\)/)).toHaveValue('');
    /* Cancel sends nothing. */
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(verifyPosts(calls)).toHaveLength(0);

    await userEvent.click(screen.getByRole('button', { name: "Final verify Asha Kulkarni's form" }));
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Yes, final verify' }));
    expect(await screen.findByText("Asha Kulkarni's form is final verified. Put it into a batch from the list.")).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'POST' && c.url.endsWith(`/manage/applicants/${ID.submitted}/final-verify`))?.body).toEqual({});
    await waitFor(() => expect(within(row('Asha Kulkarni')).getByText('Final verified: waiting for a batch')).toBeInTheDocument());
    /* Its checkbox is now the one for a batch. */
    expect(within(row('Asha Kulkarni')).getByRole('checkbox', { name: 'Select Asha Kulkarni for a batch' })).toBeInTheDocument();
    expect(within(row('Asha Kulkarni')).getAllByRole('checkbox')).toHaveLength(1);
    expect(row('Asha Kulkarni')).toHaveTextContent(/Final verified by Program Admin · /);
    expect(within(row('Asha Kulkarni')).queryByRole('button', { name: /^Final verify/ })).not.toBeInTheDocument();
  });

  it('keeps an optional note with the final verification: 3 to 500 characters, said at the box', async () => {
    const calls = mockApi();
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: "Final verify Meera Joshi's form" }));
    const dialog = screen.getByRole('alertdialog', { name: "Are you sure you want to give Meera Joshi's form its final verification?" });
    const box = within(dialog).getByLabelText(/^Note/);
    const yes = within(dialog).getByRole('button', { name: 'Yes, final verify' });
    expect(yes).toBeEnabled();
    await userEvent.type(box, '  ok ');
    await userEvent.click(yes);
    expect(within(dialog).getByText('A note needs at least 3 characters (or leave it empty).')).toBeInTheDocument();
    expect(box).toHaveAttribute('aria-invalid', 'true');
    await userEvent.clear(box);
    await userEvent.click(box);
    await userEvent.paste('x'.repeat(501));
    await userEvent.click(yes);
    expect(within(dialog).getByText('The note can have at most 500 characters.')).toBeInTheDocument();
    /* Nothing was sent. */
    expect(verifyPosts(calls)).toHaveLength(0);

    await userEvent.clear(box);
    await userEvent.type(box, ' Checked against the originals ');
    await userEvent.click(yes);
    expect(await screen.findByText("Meera Joshi's form is final verified. Put it into a batch from the list.")).toBeInTheDocument();
    expect(verifyPosts(calls).map((c) => c.body)).toEqual([{ reason: 'Checked against the originals' }]);
  });

  it("shows why the API refused: at the note box, or on top; the dialog stays open", async () => {
    let answer: Response | null = json(422, {
      success: false,
      message: 'Validation failed',
      error: { code: 'VALIDATION_ERROR', details: [{ field: 'body.reason', message: 'The note can have at most 500 characters' }] },
    });
    mockApi('ADMIN', { one: () => answer });
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: "Final verify Asha Kulkarni's form" }));
    const dialog = screen.getByRole('alertdialog');
    await userEvent.type(within(dialog).getByLabelText(/^Note/), 'Checked');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Yes, final verify' }));
    expect(await within(dialog).findByText('The note can have at most 500 characters')).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/^Note/)).toHaveAttribute('aria-invalid', 'true');

    answer = json(409, { message: 'The form is no longer awaiting verification.' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Yes, final verify' }));
    expect(await within(dialog).findByText('The form is no longer awaiting verification.')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Yes, final verify' })).toBeEnabled();
  });

  it('final verifies the ticked forms with "Final verify selected", and only those', async () => {
    const calls = mockApi();
    renderPage();
    await screen.findByText('Asha Kulkarni');
    expect(screen.getByRole('button', { name: 'Final verify selected (0)' })).toBeDisabled();
    await userEvent.click(screen.getByRole('checkbox', { name: "Select Asha Kulkarni's form for final verification" }));
    await userEvent.click(screen.getByRole('button', { name: 'Final verify selected (1)' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Are you sure you want to final verify 1 selected form?' });
    expect(dialog).toHaveTextContent('Each selected form whose documents are all verified will be final verified and wait for a batch; any other is skipped.');
    expect(within(dialog).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Asha Kulkarni']);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Yes, final verify selected' }));
    expect(await screen.findByText('1 form final verified. Put it into a batch from the list.')).toBeInTheDocument();
    expect(calls.find((c) => c.url.endsWith('/manage/applicants/final-verify-selected'))?.body).toEqual({ ids: [ID.submitted] });
    /* Verifying does not put anyone into the selection for a batch. */
    expect(screen.getByRole('button', { name: 'Create batch (0 of 30)' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Final verify selected (0)' })).toBeDisabled();
  });

  it('"Select every form" ticks the forms awaiting verification; the note goes with all of them, and the skipped ones are said', async () => {
    const calls = mockApi('ADMIN', { selected: () => json(200, { data: { verified: 1, skipped: 1 } }) });
    renderPage();
    await screen.findByText('Asha Kulkarni');
    const all = screen.getByRole('checkbox', { name: 'Select every form on this page that can be final verified' });
    await userEvent.click(all);
    expect(screen.getByRole('button', { name: 'Final verify selected (2)' })).toBeEnabled();
    await userEvent.click(all);
    expect(screen.getByRole('button', { name: 'Final verify selected (0)' })).toBeDisabled();
    await userEvent.click(all);
    await userEvent.click(screen.getByRole('button', { name: 'Final verify selected (2)' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Are you sure you want to final verify 2 selected forms?' });
    expect(within(dialog).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Asha Kulkarni', 'Meera Joshi']);
    expect(dialog).toHaveTextContent('Kept in the verification history of each form.');
    await userEvent.type(within(dialog).getByLabelText(/^Note/), 'Documents checked');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Yes, final verify selected' }));
    expect(
      await screen.findByText(
        '1 form final verified. Put it into a batch from the list. 1 selected form was skipped (already verified, a document still to verify, or not submitted).',
      ),
    ).toBeInTheDocument();
    expect(calls.find((c) => c.url.endsWith('/manage/applicants/final-verify-selected'))?.body).toEqual({
      ids: [ID.submitted, ID.takenBack],
      reason: 'Documents checked',
    });
  });

  it('shows no verify or batch buttons or checkboxes to a view-only account', async () => {
    mockApi('VIEWER');
    renderPage();
    await screen.findByText('Asha Kulkarni');
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /^(Final verify|Create batch|Waiting for a batch)/ })).not.toBeInTheDocument(),
    );
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    expect(screen.queryByText('First verify all documents, then final verify')).not.toBeInTheDocument();
    /* The states are still shown. */
    expect(within(row('Sneha Gaikwad')).getByText('Final verified: waiting for a batch')).toBeInTheDocument();
  });
});
