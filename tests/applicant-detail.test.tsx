import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ApplicantDetailPage from '../src/pages/manage/ApplicantDetailPage';
import ManagePage from '../src/pages/manage/ManagePage';
import { SessionProvider } from '../src/session';
import type { Applicant, ApplicantDetail, Approval, Form, FormField, ReviewState, VerificationEvent, ViewField } from '../src/types';

const ID = '11111111-1111-4111-8111-111111111111';
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const row: Applicant = {
  id: ID,
  name: 'Kavya Jadhav',
  email: 'kavya@example.com',
  mobile_number: '9765412345',
  stage: 'SUBMITTED',
  stage_label: 'Submitted',
  account_created_at: '2026-10-24T11:30:00Z',
  otp_verified_at: '2026-10-24T11:55:00Z',
  last_login_at: '2026-10-25T09:00:00Z',
  basic_completed_at: '2026-10-24T11:57:00Z',
  main_completed_at: '2026-10-24T12:10:00Z',
  submitted_at: '2026-10-24T12:30:00Z',
  registration_id: 'EDP-000001',
  registration_number: '1028153012345678',
  district_id: 'dist1',
  district: 'Pune',
  category: 'Maratha',
  centre: 'Baramati Centre',
  documents: { uploaded: 1, verified: 0 },
  documents_verified: false,
  final_verified: false,
  last_activity_at: '2026-10-25T09:00:00Z',
  follow_up: null,
  can_verify: false,
  can_unverify: false,
  can_batch: false,
  approval: null,
};

const FORM: Form = {
  first_name: 'Kavya',
  last_name: 'Jadhav',
  father_name: 'Suresh Jadhav',
  mother_name: 'Meena Jadhav',
  email: 'kavya@example.com',
  date_of_birth: '2002-06-01',
  current_address: 'Kothrud, Pune',
  aadhaar_number: '',
  mobile_number: '9765412345',
  religion: 'Hindu',
  caste_id: 'c1',
  gender: 'Female',
  marital_status: 'Unmarried',
  permanent_address: 'Kothrud, Pune',
  landmark: '',
  district_id: 'dist1',
  taluka: 'Haveli',
  pin_code: '411038',
  alternate_mobile_number: '',
  alternate_email: '',
  disability_status: 'No',
  disability_type: '',
  disability_certificate_number: '',
  region_id: 'r1',
  centre_id: 'cen1',
  technology: 'T03',
  education_id: 'e1',
  educational_status: '',
  qualification_name: 'B.Com',
  qualification_stream: 'Accountancy',
  qualification_board: 'Savitribai Phule Pune University',
  qualification_completed_on: '2023-05-31',
  grading_type: 'PERCENTAGE',
  cgpa_scale: '',
  score: '72.50',
  qualification_class: 'First Class',
};

/* Submitted, with the panel: awaiting verification. */
const AWAITING: Approval = {
  stage: 'AWAITING',
  stage_label: 'Submitted: awaiting verification',
  final_verified: false,
  final_verified_at: null,
  final_verified_by: null,
  last_event: null,
  batch: null,
};
const LABEL: Record<ReviewState, string> = {
  AWAITING: 'Submitted: awaiting verification',
  WITH_CANDIDATE: 'Sent back to the candidate',
  FINAL_VERIFIED: 'Final verified: waiting for a batch',
  IN_BATCH: 'In a batch',
};
const VERIFIED_AT = '2026-11-25T13:00:00Z';
const VERIFY: VerificationEvent = { action: 'VERIFY', reason: null, by: 'Program Admin', at: VERIFIED_AT };
/* The form in a review state (final verified ones by Program Admin). */
const reviewed = (stage: ReviewState, over: Partial<Approval> = {}): Approval => {
  const done = stage === 'FINAL_VERIFIED' || stage === 'IN_BATCH';
  return {
    ...AWAITING,
    stage,
    stage_label: LABEL[stage],
    ...(done ? { final_verified: true, final_verified_at: VERIFIED_AT, final_verified_by: 'Program Admin', last_event: VERIFY } : {}),
    ...(stage === 'IN_BATCH' ? { batch: { id: 'b1', name: 'Pune Batch 1' } } : {}),
    ...over,
  };
};

const detail = (over: Partial<ApplicantDetail> = {}, form: Partial<Record<FormField, string>> = {}): ApplicantDetail => ({
  account: {
    id: ID,
    name: 'Kavya Jadhav',
    email: 'kavya@example.com',
    mobile_number: '9765412345',
    created_at: '2026-10-24T11:30:00Z',
    email_verified_at: '2026-10-24T11:55:00Z',
    last_login_at: '2026-10-25T09:00:00Z',
  },
  status: 'SUBMITTED',
  steps: { basic_completed_at: '2026-10-24T11:57:00Z', main_completed_at: '2026-10-24T12:10:00Z', submitted_at: '2026-10-24T12:30:00Z' },
  registration: { registration_id: 'EDP-000001', registration_number: '1028153012345678' },
  aadhaar_masked: 'XXXX-XXXX-2463',
  form: { ...FORM, ...form },
  display: {
    caste: 'Maratha',
    course_centre: 'Pune',
    education: 'B.Com',
    centre: 'Baramati Centre',
    district: 'Pune',
    taluka: 'Haveli',
    religion: 'Hindu',
    technology: 'Web Design & Development',
    gender: 'Female',
    marital_status: 'Unmarried',
  },
  documents: [
    {
      code: 'PHOTO',
      name: 'Photo',
      required: true,
      file: { doc_type: 'PHOTO', name: 'Photo', original_name: 'photo.jpg', mime_type: 'image/jpeg', size_bytes: 2048, uploaded_at: '2026-10-24T12:20:00Z' },
      verified: { verified: false, at: null, by: null },
    },
    { code: 'APPLICANT_VIDEO', name: 'Applicant Video with Aadhaar', required: false, kind: 'VIDEO', file: null, verified: null },
    { code: 'PAN_CARD', name: 'PAN Card', required: true, file: null, verified: null },
  ],
  edits: [],
  can_edit: true,
  locked_fields: [],
  approval: AWAITING,
  history: [],
  ...over,
});

/*
 * `verify` answers POST …/documents/:docType/verify, from its document and body; `finalVerify` POST …/final-verify and `undo`
 * POST …/final-verify/undo, from their body.
 */
function mockApi(
  answer: () => Response,
  role: 'ADMIN' | 'VIEWER' = 'ADMIN',
  opts: {
    verify?: (code: string, body: { verified: boolean }) => Response;
    finalVerify?: (body: unknown) => Response;
    undo?: (body: unknown) => Response;
  } = {},
) {
  const calls: string[] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = String(input);
    calls.push(url);
    const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    const check = /\/documents\/([^/]+)\/verify$/.exec(url)?.[1];
    if (opts.verify && check && init?.method === 'POST') return opts.verify(check, body as { verified: boolean });
    if (opts.finalVerify && init?.method === 'POST' && url.endsWith(`/manage/applicants/${ID}/final-verify`)) return opts.finalVerify(body);
    if (opts.undo && init?.method === 'POST' && url.endsWith(`/manage/applicants/${ID}/final-verify/undo`)) return opts.undo(body);
    if (url.endsWith('/manage/filters')) return json(200, { data: { districts: [], categories: [], centres: [], stages: [] } });
    if (url.endsWith('/manage/settings/batch')) return json(200, { data: { size: 2, updated_at: null, updated_by: null } });
    if (url.endsWith('/manage/me')) return json(200, { data: { id: 'm1', name: 'Program Admin', email: 'admin@example.com', role } });
    if (url.endsWith('/manage/summary'))
      return json(200, { data: { total: 1, counts: {}, stages: [], follow_ups: { NONE: 1, PENDING: 0, CALLED: 0, SECOND_CALL: 0, FORM_FILLED: 0 } } });
    if (url.includes('/manage/applicants?')) return json(200, { data: [row], meta: { page: 1, limit: 25, total: 1, totalPages: 1 } });
    if (url.endsWith('/follow-ups')) return json(200, { data: [] });
    if (url.endsWith('/file')) return new Response(new Blob(['jpeg']), { status: 200 });
    /* A short-lived link the tab opens (src/api.ts openFile). */
    if (url.endsWith('/link')) return json(200, { data: { url: '/api/v1/edp/files/token-photo', expires_at: '2026-11-27T10:02:00Z' } });
    if (url.endsWith('/file?download=1'))
      return new Response(new Blob(['jpeg']), {
        status: 200,
        headers: { 'Content-Disposition': `attachment; filename="EDP-000007_Kavya_Jadhav_Photo.jpg"; filename*=UTF-8''EDP-000007_Kavya_Jadhav_Photo.jpg` },
      });
    if (url.endsWith('/documents.zip'))
      return new Response(new Blob(['PK']), {
        status: 200,
        headers: { 'Content-Type': 'application/zip', 'Content-Disposition': 'attachment; filename="EDP-000007_Kavya_Jadhav.zip"' },
      });
    if (url.endsWith(`/manage/applicants/${ID}`)) return answer();
    return json(404, { message: 'not mocked' });
  });
  return calls;
}

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <SessionProvider>
        <Routes>
          <Route path="/manage" element={<ManagePage />} />
          <Route path="/manage/applicants/:id" element={<ApplicantDetailPage />} />
        </Routes>
      </SessionProvider>
    </MemoryRouter>,
  );
/* The value next to a label in a card. */
const valueOf = (card: HTMLElement, label: string) => within(card).getByText(label, { selector: 'dt' }).nextElementSibling;

beforeEach(() => localStorage.setItem('edp.manage.token', 'manage-token'));
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('Tracking panel: one student', () => {
  it('View on a row opens the student page, and Back returns to the list', async () => {
    mockApi(() => json(200, { data: detail() }));
    renderAt('/manage');
    const view = await screen.findByRole('link', { name: 'View Kavya Jadhav' });
    expect(view).toHaveAttribute('href', `/manage/applicants/${ID}`);
    await userEvent.click(view);
    expect(await screen.findByRole('heading', { name: 'Kavya Jadhav', level: 2 })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: '← Back to Applicants' }));
    expect(await screen.findByRole('heading', { name: 'Student tracking' })).toBeInTheDocument();
  });

  it('shows the whole form with names, the masked Aadhaar, and — for empty values', async () => {
    mockApi(() => json(200, { data: detail() }));
    renderAt(`/manage/applicants/${ID}`);
    expect(await screen.findByRole('heading', { name: 'Kavya Jadhav', level: 2 })).toBeInTheDocument();
    expect(screen.getByText('EDP-000001')).toBeInTheDocument();
    expect(screen.getByText('1028153012345678')).toBeInTheDocument();

    const basic = screen.getByRole('region', { name: 'Basic Details' });
    expect(valueOf(basic, 'Aadhaar Number')).toHaveTextContent('XXXX-XXXX-2463');
    expect(valueOf(basic, 'Caste')).toHaveTextContent('Maratha');
    expect(valueOf(basic, 'Date of Birth')).toHaveTextContent('01/06/2002');
    expect(valueOf(basic, 'Alternate Mobile Number')).toHaveTextContent('—');
    expect(valueOf(basic, 'Person with Disability')).toHaveTextContent('No');
    expect(within(basic).queryByText('Type of Disability')).not.toBeInTheDocument();
    expect(within(basic).queryByText('Disability Certificate Number')).not.toBeInTheDocument();

    const address = screen.getByRole('region', { name: 'Address' });
    expect(valueOf(address, 'Landmark')).toHaveTextContent('—');
    expect(valueOf(address, 'Taluka')).toHaveTextContent('Haveli');

    const course = screen.getByRole('region', { name: 'Course & Center' });
    expect(valueOf(course, 'Course District')).toHaveTextContent('Pune');
    expect(valueOf(course, 'Center Name')).toHaveTextContent('Baramati Centre');
    expect(valueOf(course, 'Technology')).toHaveTextContent('Web Design & Development');

    const qualification = screen.getByRole('region', { name: 'Qualification' });
    expect(valueOf(qualification, 'Score')).toHaveTextContent('72.50%');
    expect(valueOf(qualification, 'Qualification Completed On')).toHaveTextContent('31/05/2023');
    expect(await within(screen.getByRole('region', { name: 'Follow-ups' })).findByText('No follow-up recorded yet.')).toBeInTheDocument();
  });

  it('shows the disability details only when the answer is Yes, and a CGPA score out of its scale', async () => {
    mockApi(() =>
      json(200, {
        data: detail({}, { disability_status: 'Yes', disability_type: 'Locomotor', disability_certificate_number: 'MH/1234', grading_type: 'CGPA', cgpa_scale: '10', score: '8.2' }),
      }),
    );
    renderAt(`/manage/applicants/${ID}`);
    const basic = await screen.findByRole('region', { name: 'Basic Details' });
    expect(valueOf(basic, 'Type of Disability')).toHaveTextContent('Locomotor');
    expect(valueOf(basic, 'Disability Certificate Number')).toHaveTextContent('MH/1234');
    expect(valueOf(screen.getByRole('region', { name: 'Qualification' }), 'Score')).toHaveTextContent('8.2 / 10');
  });

  it('lists the documents, marks the mandatory ones, and opens a file from the manage API', async () => {
    const calls = mockApi(() => json(200, { data: detail() }));
    const tab = { location: { replace: vi.fn() }, close: vi.fn(), document: document.implementation.createHTMLDocument('') };
    vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    renderAt(`/manage/applicants/${ID}`);
    const docs = await screen.findByRole('region', { name: 'Documents' });
    const photo = within(docs).getByRole('row', { name: /Photo/ });
    expect(photo).toHaveTextContent('Photo *');
    expect(photo).toHaveTextContent('photo.jpg (2 KB)');
    const video = within(docs).getByRole('row', { name: /Applicant Video/ });
    expect(video).toHaveTextContent('Not uploaded');
    expect(video).not.toHaveTextContent('*');
    expect(within(video).queryByRole('button', { name: /View/ })).not.toBeInTheDocument();
    expect(within(docs).getByRole('row', { name: /PAN Card/ })).toHaveTextContent('PAN Card *Not uploaded');

    await userEvent.click(within(docs).getByRole('button', { name: 'View Photo' }));
    /* The tab says what it waits for, then opens the document's short-lived link: the browser shows it as it arrives. */
    expect(tab.document.body.textContent).toBe('Opening document…');
    await waitFor(() => expect(calls.some((u) => u.endsWith(`/manage/applicants/${ID}/documents/PHOTO/link`))).toBe(true));
    await waitFor(() => expect(tab.location.replace).toHaveBeenCalledWith(`${window.location.origin}/document/token-photo`));
    expect(calls.some((u) => u.endsWith('/documents/PHOTO/file'))).toBe(false);
  });

  it('downloads one document under the candidate name, and all documents as one ZIP', async () => {
    const calls = mockApi(() => json(200, { data: detail() }));
    URL.createObjectURL = vi.fn(() => 'blob:file');
    URL.revokeObjectURL = vi.fn();
    const saved: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      saved.push(this.download);
    });
    renderAt(`/manage/applicants/${ID}`);
    const docs = await screen.findByRole('region', { name: 'Documents' });
    expect(within(docs).getByText(/of 11 documents uploaded|documents uploaded/)).toBeInTheDocument();
    /* Only uploaded documents can be downloaded. */
    expect(within(within(docs).getByRole('row', { name: /Applicant Video/ })).queryByRole('button', { name: /Download/ })).not.toBeInTheDocument();

    await userEvent.click(within(docs).getByRole('button', { name: 'Download Photo' }));
    await waitFor(() => expect(saved).toEqual(['EDP-000007_Kavya_Jadhav_Photo.jpg']));
    expect(calls).toContainEqual(expect.stringMatching(new RegExp(`/manage/applicants/${ID}/documents/PHOTO/file[?]download=1$`)));

    await userEvent.click(within(docs).getByRole('button', { name: 'Download all documents (ZIP)' }));
    await waitFor(() => expect(saved).toEqual(['EDP-000007_Kavya_Jadhav_Photo.jpg', 'EDP-000007_Kavya_Jadhav.zip']));
    expect(calls).toContainEqual(expect.stringMatching(new RegExp(`/manage/applicants/${ID}/documents[.]zip$`)));
    expect(within(docs).getByRole('button', { name: 'Download all documents (ZIP)' })).toBeEnabled();
  });

  it('an admin can add a follow-up; a viewer sees the follow-ups and can view and download, but cannot add one', async () => {
    mockApi(() => json(200, { data: detail() }));
    const admin = renderAt(`/manage/applicants/${ID}`);
    expect(await screen.findByRole('button', { name: 'Add follow-up' })).toBeInTheDocument();
    admin.unmount();
    vi.restoreAllMocks();

    mockApi(() => json(200, { data: detail() }), 'VIEWER');
    renderAt(`/manage/applicants/${ID}`);
    const docs = await screen.findByRole('region', { name: 'Documents' });
    await screen.findByText('View only');
    expect(within(docs).getByRole('button', { name: 'View Photo' })).toBeInTheDocument();
    expect(within(docs).getByRole('button', { name: 'Download Photo' })).toBeInTheDocument();
    expect(within(docs).getByRole('button', { name: 'Download all documents (ZIP)' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Follow-ups' })).toHaveTextContent('No follow-up recorded yet.');
    expect(screen.queryByRole('button', { name: 'Add follow-up' })).not.toBeInTheDocument();
  });

  it('says "Not submitted yet" for a draft, without a verification or a way to verify its documents', async () => {
    mockApi(() =>
      json(200, {
        data: detail({
          status: 'DRAFT',
          registration: null,
          approval: null,
          steps: { basic_completed_at: '2026-10-24T11:57:00Z', main_completed_at: null, submitted_at: null },
        }),
      }),
    );
    renderAt(`/manage/applicants/${ID}`);
    expect(await screen.findByText('Not submitted yet')).toBeInTheDocument();
    expect(screen.getByText('Step 1 filled (Basic Details)')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Verification' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Verification history' })).not.toBeInTheDocument();
    /* Signed in as an admin (Add follow-up is offered), yet nothing to mark. */
    expect(await screen.findByRole('button', { name: 'Add follow-up' })).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Verification' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^(Verify|Final verify)/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/documents verified/)).not.toBeInTheDocument();
  });

  /* Two uploaded documents, the first verified (`all`: both). */
  const twoDocuments = (all = false): ApplicantDetail['documents'] => {
    const [photo, video, pan] = detail().documents;
    return [
      { ...photo!, verified: { verified: true, at: '2026-11-25T12:00:00Z', by: 'Program Admin' } },
      video!,
      {
        ...pan!,
        file: { ...photo!.file!, doc_type: 'PAN_CARD', original_name: 'pan.pdf' },
        verified: all ? { verified: true, at: '2026-11-25T12:30:00Z', by: 'Program Admin' } : { verified: false, at: null, by: null },
      },
    ];
  };

  it('each uploaded document is verified on its own (who and when), and can be undone; the form can be final verified once all are', async () => {
    const bodies: unknown[] = [];
    let current = detail({ documents: twoDocuments() });
    const calls = mockApi(() => json(200, { data: current }), 'ADMIN', {
      verify: (code, body) => {
        bodies.push([code, body]);
        return json(200, {
          data: {
            verified: body.verified,
            at: body.verified ? '2026-11-25T12:30:00Z' : null,
            by: body.verified ? 'Program Admin' : null,
            documents: { uploaded: 2, verified: body.verified ? 2 : 1 },
          },
        });
      },
      finalVerify: (body) => {
        bodies.push(['final-verify', body]);
        current = detail({ documents: twoDocuments(true), can_edit: false, approval: reviewed('FINAL_VERIFIED'), history: [VERIFY] });
        return json(200, { data: { verified: 1 } });
      },
    });
    renderAt(`/manage/applicants/${ID}`);
    const docs = await screen.findByRole('region', { name: 'Documents' });
    expect(within(docs).getByText('1 of 2 documents verified')).toBeInTheDocument();
    expect(within(docs).getByText('2 of 3 documents uploaded')).toBeInTheDocument();
    const photo = within(docs).getByRole('row', { name: /photo\.jpg/ });
    expect(photo).toHaveTextContent(/Verified.*Program Admin · 25 Nov(ember)? 2026/);
    /* A document that is not uploaded has nothing to verify. */
    expect(within(within(docs).getByRole('row', { name: /Applicant Video/ })).queryByRole('button')).not.toBeInTheDocument();

    const verify = await screen.findByRole('button', { name: 'Final verify' });
    expect(verify).toBeDisabled();
    expect(verify).toHaveAccessibleDescription('First verify all documents, then final verify (1 of 2 verified).');

    await userEvent.click(within(docs).getByRole('button', { name: 'Verify PAN Card' }));
    expect(await within(docs).findByText('2 of 2 documents verified')).toBeInTheDocument();
    expect(verify).toBeEnabled();
    await userEvent.click(within(docs).getByRole('button', { name: 'Undo the verification of PAN Card' }));
    expect(await within(docs).findByText('1 of 2 documents verified')).toBeInTheDocument();
    expect(verify).toBeDisabled();
    await userEvent.click(within(docs).getByRole('button', { name: 'Verify PAN Card' }));
    await within(docs).findByText('2 of 2 documents verified');

    await userEvent.click(verify);
    const dialog = screen.getByRole('alertdialog', { name: "Are you sure you want to give Kavya Jadhav's form its final verification?" });
    expect(dialog).toHaveTextContent('The submitted form (EDP-000001) will be final verified and wait for a batch.');
    expect(within(dialog).getByLabelText(/^Note \(optional\)/)).toHaveValue('');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Yes, final verify' }));
    expect(await screen.findByText("Kavya Jadhav's form is final verified. Put it into a batch from the list.")).toBeInTheDocument();
    expect(bodies).toEqual([
      ['PAN_CARD', { verified: true }],
      ['PAN_CARD', { verified: false }],
      ['PAN_CARD', { verified: true }],
      ['final-verify', {}],
    ]);
    expect(calls.some((u) => u.endsWith(`/manage/applicants/${ID}/final-verify`))).toBe(true);

    /* Final verified: it waits for a batch; its documents can no longer be checked, it can only be taken back. */
    await waitFor(() => expect(screen.getByRole('group', { name: 'Verification' })).toHaveTextContent('Final verified: waiting for a batch'));
    expect(screen.queryByRole('button', { name: 'Final verify' })).not.toBeInTheDocument();
    expect(within(docs).queryByRole('button', { name: /^(Verify|Undo)/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Take back final verification' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Edit form' })).not.toBeInTheDocument();
  });

  it('shows why a document could not be verified, and leaves it as it was', async () => {
    mockApi(() => json(200, { data: detail() }), 'ADMIN', { verify: () => json(409, { message: 'The form is final verified' }) });
    renderAt(`/manage/applicants/${ID}`);
    const docs = await screen.findByRole('region', { name: 'Documents' });
    await userEvent.click(await within(docs).findByRole('button', { name: 'Verify Photo' }));
    expect(await within(docs).findByText('The form is final verified')).toBeInTheDocument();
    expect(within(docs).getByText('0 of 1 documents verified')).toBeInTheDocument();
    expect(within(docs).getByRole('button', { name: 'Verify Photo' })).toBeEnabled();
  });

  it('takes back a final verification with a reason while the student is in no batch; the form is with the panel again', async () => {
    const posted: unknown[] = [];
    const TAKEN_BACK: VerificationEvent = { action: 'UNVERIFY', reason: 'Marksheet does not match', by: 'Program Admin', at: '2026-11-26T10:00:00Z' };
    let current = detail({ documents: twoDocuments(true), can_edit: false, approval: reviewed('FINAL_VERIFIED'), history: [VERIFY] });
    mockApi(() => json(200, { data: current }), 'ADMIN', {
      undo: (body) => {
        posted.push(body);
        current = detail({ documents: twoDocuments(true), approval: { ...AWAITING, last_event: TAKEN_BACK }, history: [TAKEN_BACK, VERIFY] });
        return json(200, { data: { unverified: 1 } });
      },
    });
    renderAt(`/manage/applicants/${ID}`);
    expect(await screen.findByRole('group', { name: 'Verification' })).toHaveTextContent(/Final verified by Program Admin · /);
    expect(screen.queryByRole('button', { name: 'Final verify' })).not.toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Take back final verification' }));
    const dialog = screen.getByRole('alertdialog', { name: "Take back Kavya Jadhav's final verification?" });
    expect(dialog).toHaveTextContent('The form goes back to "awaiting verification": it can be corrected and its documents checked again.');
    const box = within(dialog).getByLabelText(/^Reason/);
    const yes = within(dialog).getByRole('button', { name: 'Yes, take it back' });
    /* The reason is required. */
    expect(yes).toBeDisabled();
    await userEvent.type(box, ' no ');
    await userEvent.click(yes);
    expect(within(dialog).getByText('Enter a reason of at least 3 characters.')).toBeInTheDocument();
    expect(box).toHaveAttribute('aria-invalid', 'true');
    expect(posted).toEqual([]);

    await userEvent.clear(box);
    await userEvent.type(box, 'Marksheet does not match');
    await userEvent.click(yes);
    expect(await screen.findByText("Kavya Jadhav's final verification was taken back. The form is with the panel again.")).toBeInTheDocument();
    expect(posted).toEqual([{ reason: 'Marksheet does not match' }]);
    await waitFor(() =>
      expect(screen.getByRole('group', { name: 'Verification' })).toHaveTextContent(
        'Submitted: awaiting verificationFinal verification taken back: Marksheet does not match',
      ),
    );
    /* It can be checked, edited and final verified again. */
    expect(screen.getByRole('button', { name: 'Final verify' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Take back final verification' })).not.toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Documents' })).getByRole('button', { name: 'Undo the verification of PAN Card' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Edit form' })).toBeInTheDocument();
    const history = within(screen.getByRole('region', { name: 'Verification history' })).getAllByRole('listitem');
    expect(history[0]).toHaveTextContent(/Final verification taken back.*Reason: Marksheet does not match/);
  });

  it('in a batch nothing can be verified or taken back, and the form cannot be edited', async () => {
    mockApi(() =>
      json(200, {
        data: detail({ documents: twoDocuments(true), can_edit: false, approval: reviewed('IN_BATCH'), history: [VERIFY] }),
      }),
    );
    renderAt(`/manage/applicants/${ID}`);
    expect(await screen.findByRole('button', { name: 'Add follow-up' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Verification' })).toHaveTextContent('In a batch');
    expect(screen.queryByRole('button', { name: /^(Verify|Undo|Final verify|Take back)/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Edit form' })).not.toBeInTheDocument();
  });

  it('a viewer sees what is verified, by whom and when, without a way to change anything', async () => {
    mockApi(() => json(200, { data: detail({ documents: twoDocuments() }) }), 'VIEWER');
    renderAt(`/manage/applicants/${ID}`);
    const docs = await screen.findByRole('region', { name: 'Documents' });
    await screen.findByText('View only');
    expect(within(docs).getByText('1 of 2 documents verified')).toBeInTheDocument();
    expect(within(docs).getByRole('row', { name: /photo\.jpg/ })).toHaveTextContent(/Verified.*Program Admin · 25 Nov(ember)? 2026/);
    expect(screen.queryByRole('button', { name: /^(Verify|Undo|Final verify|Take back)/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Edit form' })).not.toBeInTheDocument();
  });

  it('shows the form under the current names of the fields and documents, own fields in a card of their own', async () => {
    const field = (key: string, step: number, label_en: string, text: string, over: Partial<ViewField> = {}): ViewField => ({
      key,
      step,
      label_en,
      label_mr: null,
      type: 'TEXT',
      value: text,
      text,
      custom: false,
      ...over,
    });
    mockApi(() =>
      json(200, {
        data: detail({
          view_fields: [
            field('first_name', 1, 'Given Name', 'Kavya'),
            field('caste_id', 1, 'Category of the student', 'Maratha', { type: 'DROPDOWN', value: 'c1' }),
            field('district_id', 1, 'Home District', 'Pune', { type: 'DROPDOWN', value: 'dist1' }),
            field('date_of_birth', 1, 'Birth Date', '2002-06-01', { type: 'DATE' }),
            field('disability_status', 1, 'Person with Disability', 'No'),
            field('disability_type', 1, 'Type of Disability', ''),
            field('x_hobby', 1, 'Hobby', 'Reading', { custom: true }),
            field('technology', 2, 'Course Technology', 'Web Design & Development', { type: 'DROPDOWN', value: 'T03' }),
            field('qualification_board', 2, 'College Name', 'Sample College'),
            field('educational_status', 2, 'Educational Status', 'Final Year', { type: 'DROPDOWN', value: 'FINAL' }),
            field('grading_type', 2, 'Grading', 'Percentage', { type: 'DROPDOWN', value: 'PERCENTAGE' }),
            field('score', 2, 'Marks', '72.50'),
          ],
          documents: [{ ...detail().documents[0]!, name: 'Passport Photo' }],
        }),
      }),
    );
    renderAt(`/manage/applicants/${ID}`);
    const basic = await screen.findByRole('region', { name: 'Basic Details' });
    expect(valueOf(basic, 'Given Name')).toHaveTextContent('Kavya');
    expect(valueOf(basic, 'Category of the student')).toHaveTextContent('Maratha');
    expect(valueOf(basic, 'Birth Date')).toHaveTextContent('01/06/2002');
    expect(within(basic).queryByText('Type of Disability')).not.toBeInTheDocument();
    expect(valueOf(screen.getByRole('region', { name: 'Address' }), 'Home District')).toHaveTextContent('Pune');
    expect(valueOf(screen.getByRole('region', { name: 'Course & Center' }), 'Course Technology')).toHaveTextContent('Web Design & Development');
    const qualification = screen.getByRole('region', { name: 'Qualification' });
    expect(valueOf(qualification, 'College Name')).toHaveTextContent('Sample College');
    expect(valueOf(qualification, 'Educational Status')).toHaveTextContent('Final Year');
    expect(valueOf(qualification, 'Marks')).toHaveTextContent('72.50%');
    expect(valueOf(screen.getByRole('region', { name: 'Additional details' }), 'Hobby')).toHaveTextContent('Reading');
    expect(screen.queryByText('First Name')).not.toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Documents' })).getByRole('button', { name: 'View Passport Photo' })).toBeInTheDocument();
  });

  it('lists what was changed on the form: when, who, and each field from → to', async () => {
    mockApi(() =>
      json(200, {
        data: detail({
          edits: [
            {
              at: '2026-11-25T12:00:00Z',
              by: 'Program Admin',
              changes: [
                { key: 'father_name', label: 'Father Name', from: 'Suresh Jadav', to: 'Suresh Jadhav' },
                { key: 'landmark', label: 'Landmark', from: null, to: 'Near the bus stand' },
              ],
            },
          ],
        }),
      }),
    );
    renderAt(`/manage/applicants/${ID}`);
    const changes = await screen.findByRole('region', { name: 'Changes' });
    expect(changes).toHaveTextContent(/25 Nov(ember)? 2026.*Program Admin/);
    expect(changes).toHaveTextContent('Father Name: Suresh Jadav → Suresh Jadhav');
    expect(changes).toHaveTextContent('Landmark: — → Near the bus stand');
  });

  it('shows the whole verification history, newest first, with who, when and why, and links the batch', async () => {
    const history: VerificationEvent[] = [
      { action: 'VERIFY', reason: 'Checked against the originals', by: 'Program Admin', at: '2026-11-24T12:00:00Z' },
      { action: 'UNVERIFY', reason: 'Aadhaar copy is not readable', by: 'Program Lead', at: '2026-11-23T12:00:00Z' },
      { action: 'VERIFY', reason: null, by: 'Program Admin', at: '2026-11-22T12:00:00Z' },
    ];
    mockApi(() =>
      json(200, {
        data: detail({
          documents: twoDocuments(true),
          can_edit: false,
          history,
          approval: reviewed('IN_BATCH', { final_verified_at: '2026-11-24T12:00:00Z', last_event: history[0]! }),
        }),
      }),
    );
    renderAt(`/manage/applicants/${ID}`);
    const card = await screen.findByRole('region', { name: 'Verification history' });
    const events = within(card).getAllByRole('listitem');
    expect(events).toHaveLength(3);
    expect(events[0]).toHaveTextContent(/^Final verified.*24 Nov(ember)? 2026.*Program Admin.*Note: Checked against the originals$/);
    expect(events[1]).toHaveTextContent(/^Final verification taken back.*23 Nov(ember)? 2026.*Program Lead.*Reason: Aadhaar copy is not readable$/);
    expect(events[2]).toHaveTextContent(/^Final verified.*22 Nov(ember)? 2026.*Program Admin$/);
    const state = screen.getByRole('group', { name: 'Verification' });
    expect(state).toHaveTextContent(/In a batch.*Final verified by Program Admin · 24 Nov(ember)? 2026/);
    expect(within(state).getByRole('link', { name: 'Pune Batch 1' })).toHaveAttribute('href', '/manage/batches/b1');
  });

  it.each([
    ['AWAITING', 'Submitted: awaiting verification', 'Final verify'],
    ['WITH_CANDIDATE', 'Sent back to the candidate', 'nothing'],
    ['FINAL_VERIFIED', 'Final verified: waiting for a batch', 'Take back final verification'],
    ['IN_BATCH', 'In a batch', 'nothing'],
  ] as const)('shows a submitted form %s as "%s", offering %s', async (stage, label, action) => {
    mockApi(() => json(200, { data: detail({ documents: twoDocuments(true), approval: reviewed(stage) }) }));
    renderAt(`/manage/applicants/${ID}`);
    const state = await screen.findByRole('group', { name: 'Verification' });
    expect(within(state).getByText(label)).toBeInTheDocument();
    await screen.findByRole('button', { name: 'Add follow-up' });
    const offered = screen.queryAllByRole('button', { name: /^(Final verify|Take back final verification)$/ }).map((b) => b.textContent);
    expect(offered).toEqual(action === 'nothing' ? [] : [action]);
  });

  it('a submitted form not final verified yet says so, with an empty history', async () => {
    mockApi(() => json(200, { data: detail() }));
    renderAt(`/manage/applicants/${ID}`);
    expect(await screen.findByRole('group', { name: 'Verification' })).toHaveTextContent('Submitted: awaiting verification');
    expect(screen.getByRole('region', { name: 'Verification history' })).toHaveTextContent('No final verification yet.');
  });

  it('says so when the student does not exist', async () => {
    mockApi(() => json(404, { message: 'Applicant not found' }));
    renderAt(`/manage/applicants/${ID}`);
    expect(await screen.findByText('This student was not found.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '← Back to Applicants' })).toHaveAttribute('href', '/manage');
  });
});
