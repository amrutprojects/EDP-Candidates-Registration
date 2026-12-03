import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from '../src/App';
import type { Applicant, ApplicantDetail, Approval, Batch, BatchDetail, BatchMember, ManageRole, VerificationEvent } from '../src/types';

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const PUNE = 'd1111111-1111-4111-8111-111111111111';
const SATARA = 'd2222222-2222-4222-8222-222222222222';

const VERIFY: VerificationEvent = { action: 'VERIFY', reason: null, by: 'Program Admin', at: '2026-11-24T10:00:00Z' };
/* Final verified by the program team: waiting for a batch. */
const approval = (over: Partial<Approval> = {}): Approval => ({
  stage: 'FINAL_VERIFIED',
  stage_label: 'Final verified: waiting for a batch',
  final_verified: true,
  final_verified_at: VERIFY.at,
  final_verified_by: 'Program Admin',
  last_event: VERIFY,
  batch: null,
  ...over,
});
const IN_BATCH = { stage: 'IN_BATCH', stage_label: 'In a batch', batch: { id: 'b1', name: 'Pune Batch 1', code: 'EDP-B-0001' } } as const;
/* A student who waits for a batch. */
const student = (id: string, name: string, over: Partial<Applicant> = {}): Applicant => ({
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
  registration_id: `EDP-00000${id.slice(1)}`,
  registration_number: null,
  district_id: PUNE,
  district: 'Pune',
  category: 'Maratha',
  centre: 'Pune Centre',
  documents: { uploaded: 10, verified: 10 },
  documents_verified: true,
  final_verified: true,
  last_activity_at: '2026-10-24T12:10:00Z',
  follow_up: null,
  can_verify: false,
  can_unverify: true,
  can_batch: true,
  approval: approval(),
  ...over,
});
const satara = { district_id: SATARA, district: 'Satara' };
/* Two pages: Pune and Satara students on each. */
const PAGES: Applicant[][] = [
  [student('s1', 'Asha Kulkarni'), student('s2', 'Nikhil Deshpande'), student('s3', 'Meera Joshi', satara), student('s4', 'Omkar Shinde', { district_id: null, district: null })],
  [student('s5', 'Sneha Gaikwad'), student('s6', 'Pooja Kale'), student('s7', 'Rohan Pawar', satara)],
];

const BATCH: Batch = {
  id: 'b1',
  name: 'Pune Batch 1',
  code: 'EDP-B-0001',
  technology: { id: 'tech1', code: 'T01', name: 'Data Analytics' },
  centre: { id: 'c1', name: 'Pune Centre', code: 'PUN' },
  district: { id: PUNE, name: 'Pune' },
  students: 30,
  size: 30,
  created_at: '2026-11-25T10:00:00Z',
  created_by: 'Program Admin',
  updated_at: '2026-11-25T10:00:00Z',
  updated_by: 'Program Admin',
};
/* Newest first: final verified with a note, taken back before, final verified first. */
const HISTORY: VerificationEvent[] = [
  { ...VERIFY, reason: 'Checked against the originals', at: '2026-11-24T12:00:00Z' },
  { action: 'UNVERIFY', reason: 'Aadhaar copy is not readable', by: 'Program Lead', at: '2026-11-23T12:00:00Z' },
  { ...VERIFY, at: '2026-11-22T12:00:00Z' },
];
const member = (id: string, name: string): BatchMember => ({
  id,
  name,
  email: `${id}@example.com`,
  mobile_number: '9000000000',
  registration_id: `EDP-00000${id.slice(1)}`,
  district: 'Pune',
  category: 'Maratha',
  centre: 'Pune Centre',
  documents_verified: true,
  final_verified: true,
  approval: approval(IN_BATCH),
});
const DETAIL: BatchDetail = {
  ...BATCH,
  members: [member('s1', 'Asha Kulkarni'), member('s2', 'Nikhil Deshpande'), member('s3', 'Meera Joshi')],
};

interface Opts {
  role?: ManageRole;
  size?: () => Response;
  create?: (body: unknown) => Response;
  patch?: (body: unknown) => Response;
  batches?: Batch[];
  pages?: Applicant[][];
}
function mockApi(opts: Opts = {}) {
  const calls: { method: string; url: string; body?: unknown }[] = [];
  const pages = opts.pages ?? PAGES;
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    calls.push({ method, url, body });
    if (url.endsWith('/manage/me')) return json(200, { data: { id: 'm1', name: 'Program Admin', email: 'a@example.com', role: opts.role ?? 'ADMIN' } });
    if (url.endsWith('/manage/summary'))
      return json(200, {
        data: {
          total: 7,
          counts: {},
          stages: [],
          follow_ups: { NONE: 7, PENDING: 0, CALLED: 0, SECOND_CALL: 0, FORM_FILLED: 0 },
          approvals: { AWAITING: 0, WITH_CANDIDATE: 0, FINAL_VERIFIED: 7, IN_BATCH: 0 },
        },
      });
    if (url.endsWith('/manage/filters'))
      return json(200, {
        data: { districts: [], categories: [], centres: [], stages: [{ code: 'FINAL_VERIFIED', label: 'Final verified: waiting for a batch' }] },
      });
    if (url.endsWith('/manage/settings/batch')) return opts.size ? opts.size() : json(200, { data: { size: 3, updated_at: null, updated_by: null } });
    if (url.includes('/manage/centres?'))
      return json(200, {
        data: [
          { id: 'c1', name: 'Pune Centre', code: 'PUN', districtId: PUNE, districtName: 'Pune', isActive: true },
          { id: 'c2', name: 'Baramati Centre', code: 'BAR', districtId: PUNE, districtName: 'Pune', isActive: true },
        ],
        meta: { page: 1, limit: 100, total: 2, totalPages: 1 },
      });
    if (url.includes('/manage/masters/TECHNOLOGY?')) return json(200, { data: [{ id: 'tech1', code: 'T01', name_en: 'Data Analytics', is_active: true }], meta: { page: 1, totalPages: 1 } });
    if (url.includes('/manage/applicants?')) {
      const page = Number(new URL(url, 'http://x').searchParams.get('page'));
      return json(200, { data: pages[page - 1], meta: { page, limit: 25, total: 50, totalPages: pages.length } });
    }
    if (/\/manage\/applicants\/[^/?]+$/.test(url)) {
      const data: Partial<ApplicantDetail> = { history: HISTORY };
      return json(200, { data });
    }
    if (url.endsWith('/manage/batches') && method === 'POST')
      return opts.create
        ? opts.create(body)
        : json(201, { data: { ...DETAIL, name: (body as { name: string }).name, students: (body as { ids: string[] }).ids.length } });
    if (url.includes('/manage/batches?')) {
      const items = opts.batches ?? [BATCH];
      return json(200, { data: items, meta: { page: 1, limit: 25, total: items.length, totalPages: 1, size: 30 } });
    }
    if (url.endsWith('/manage/batches/b1') && method === 'PATCH')
      return opts.patch ? opts.patch(body) : json(200, { data: { ...DETAIL, ...(body as object) } });
    if (url.endsWith('/manage/batches/b1')) return json(200, { data: DETAIL });
    return json(404, { message: 'Batch not found' });
  });
  return calls;
}

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
const row = (name: string) => screen.getByRole('row', { name: new RegExp(name) });
const box = (name: string) => screen.getByRole('checkbox', { name: `Select ${name} for a batch` });
const createButton = (n: number, size = 3) => screen.getByRole('button', { name: `Create batch (${n} of ${size})` });

beforeEach(() => {
  localStorage.setItem('edp.manage.token', 'manage-token');
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
});
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('Create batch (tracking panel)', () => {
  it('needs exactly the batch size of students, all of one district', async () => {
    mockApi();
    renderAt('/manage');
    expect(await screen.findByRole('button', { name: 'Create batch (0 of 3)' })).toBeDisabled();
    expect(screen.queryByRole('group', { name: 'Selected for a batch' })).not.toBeInTheDocument();
    expect(within(row('Asha Kulkarni')).getByText('Final verified: waiting for a batch')).toHaveClass('do-BATCH');
    /* A form without a district cannot go into a batch. */
    expect(box('Omkar Shinde')).toBeDisabled();

    await userEvent.click(box('Asha Kulkarni'));
    expect(createButton(1)).toBeDisabled();
    const bar = screen.getByRole('group', { name: 'Selected for a batch' });
    expect(bar).toHaveTextContent('1 of 3 selected – select 2 more.');
    expect(bar).toHaveTextContent('A batch has one district: Pune');
    /* Another district's students are disabled, and say why. */
    expect(box('Meera Joshi')).toBeDisabled();
    expect(box('Meera Joshi')).toHaveAttribute('title', 'A batch has one district: Pune');
    expect(within(row('Meera Joshi')).getByText('A batch has one district: Pune')).toBeInTheDocument();
    expect(box('Nikhil Deshpande')).toBeEnabled();

    /* Without a selection every district can be chosen again. */
    await userEvent.click(box('Asha Kulkarni'));
    expect(box('Meera Joshi')).toBeEnabled();
    await userEvent.click(box('Meera Joshi'));
    expect(box('Asha Kulkarni')).toBeDisabled();
    expect(within(row('Asha Kulkarni')).getByText('A batch has one district: Satara')).toBeInTheDocument();
  });

  it('takes students without a district while the form does not require one; alone they are of the centre\'s district', async () => {
    const calls = mockApi({
      size: () => json(200, { data: { size: 1, updated_at: null, updated_by: null, district_required: false } }),
      create: (body) => json(201, { data: { ...DETAIL, name: (body as { name: string }).name, students: 1, district: { id: PUNE, name: 'Pune' } } }),
    });
    renderAt('/manage');
    await screen.findByText('Omkar Shinde');
    await waitFor(() => expect(box('Omkar Shinde')).toBeEnabled());
    await userEvent.click(box('Omkar Shinde'));
    expect(screen.getByRole('group', { name: 'Selected for a batch' })).toHaveTextContent('A batch has one district: the one of its centre');
    await userEvent.click(createButton(1, 1));
    const dialog = screen.getByRole('dialog', { name: 'Create a batch of 1 student' });
    expect(dialog).toHaveTextContent('A batch of final verified students of the district of its centre. Its students cannot be changed after it is created');
    await userEvent.type(within(dialog).getByLabelText(/Batch name/), 'Open batch');
    await waitFor(() => expect(within(dialog).getByRole('option', { name: /Baramati Centre/ })).toBeInTheDocument());
    await userEvent.selectOptions(within(dialog).getByLabelText(/Centre/), 'c2');
    expect(dialog).toHaveTextContent('A batch of final verified students of Pune.');
    await waitFor(() => expect(within(dialog).getByRole('option', { name: 'Data Analytics (T01)' })).toBeInTheDocument());
    await userEvent.selectOptions(within(dialog).getByLabelText(/^Technology/), 'tech1');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create batch' }));
    expect(dialog).toHaveTextContent('Are you sure you want to continue? Batch Open batch of Pune will be created at Baramati Centre (BAR) with these 1 student.');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Yes, create batch' }));
    expect(await screen.findByText('Batch "Open batch" (EDP-B-0001) created with 1 student of Pune.')).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'POST')).toMatchObject({ body: { name: 'Open batch', centre_id: 'c2', ids: ['s4'] } });
  });

  it('students without a district go with those of one, never with two districts', async () => {
    mockApi({ size: () => json(200, { data: { size: 3, updated_at: null, updated_by: null, district_required: false } }) });
    renderAt('/manage');
    await screen.findByText('Omkar Shinde');
    await waitFor(() => expect(box('Omkar Shinde')).toBeEnabled());
    await userEvent.click(box('Omkar Shinde'));
    expect(box('Meera Joshi')).toBeEnabled();
    await userEvent.click(box('Asha Kulkarni'));
    expect(screen.getByRole('group', { name: 'Selected for a batch' })).toHaveTextContent('A batch has one district: Pune');
    expect(box('Meera Joshi')).toHaveAttribute('title', 'A batch has one district: Pune');
    expect(box('Nikhil Deshpande')).toBeEnabled();
  });

  it('a district with a size of its own: as many students as that', async () => {
    const own = (districts: object[], over: object = {}) => ({
      size: () => json(200, { data: { size: 3, districts, updated_at: null, updated_by: null, ...over } }),
    });
    mockApi(own([{ district_id: SATARA, name: 'Satara', size: 1 }]));
    renderAt('/manage');
    expect(await screen.findByRole('button', { name: 'Create batch (0 of 3)' })).toBeDisabled();
    await waitFor(() => expect(box('Meera Joshi')).toBeEnabled());
    await userEvent.click(box('Meera Joshi'));
    expect(createButton(1, 1)).toBeEnabled();
    const bar = screen.getByRole('group', { name: 'Selected for a batch' });
    expect(bar).toHaveTextContent('1 of 1 selected – ready: choose Create batch.');
    expect(bar).toHaveTextContent('A batch has one district: Satara (its own batch size: 1)');
    await userEvent.click(box('Meera Joshi'));
    await userEvent.click(box('Asha Kulkarni'));
    expect(createButton(1, 3)).toBeDisabled();
    expect(screen.getByRole('group', { name: 'Selected for a batch' })).not.toHaveTextContent('its own batch size');
  });

  it('students without a district: the size of the district of the chosen centre', async () => {
    mockApi({
      size: () =>
        json(200, {
          data: { size: 1, districts: [{ district_id: PUNE, name: 'Pune', size: 2 }], district_required: false, updated_at: null, updated_by: null },
        }),
    });
    renderAt('/manage');
    await screen.findByText('Omkar Shinde');
    await waitFor(() => expect(box('Omkar Shinde')).toBeEnabled());
    await userEvent.click(box('Omkar Shinde'));
    await userEvent.click(createButton(1, 1));
    const dialog = screen.getByRole('dialog', { name: 'Create a batch of 1 student' });
    expect(within(dialog).getByRole('button', { name: 'Create batch' })).toBeEnabled();
    await waitFor(() => expect(within(dialog).getByRole('option', { name: /Baramati Centre/ })).toBeInTheDocument());
    await userEvent.selectOptions(within(dialog).getByLabelText(/Centre/), 'c2');
    expect(within(dialog).getByRole('alert')).toHaveTextContent('A batch of Pune has exactly 2 students (Settings → Batch size); 1 selected.');
    expect(within(dialog).getByRole('button', { name: 'Create batch' })).toBeDisabled();
  });

  it('keeps the selection while paging and filtering, stops at the batch size, and can be cleared', async () => {
    const calls = mockApi();
    renderAt('/manage');
    await screen.findByText('Asha Kulkarni');
    await waitFor(() => expect(box('Asha Kulkarni')).toBeEnabled());
    await userEvent.click(box('Asha Kulkarni'));
    await userEvent.click(box('Nikhil Deshpande'));
    await userEvent.click(screen.getByRole('button', { name: 'Next →' }));
    await screen.findByText('Sneha Gaikwad');
    expect(createButton(2)).toBeDisabled();
    expect(box('Rohan Pawar')).toBeDisabled();
    await userEvent.click(box('Sneha Gaikwad'));
    expect(createButton(3)).toBeEnabled();
    expect(screen.getByRole('group', { name: 'Selected for a batch' })).toHaveTextContent('3 of 3 selected – ready: choose Create batch.');
    /* Full: another one of the district cannot be added, a ticked one can be taken out. */
    expect(box('Pooja Kale')).toBeDisabled();
    expect(box('Pooja Kale')).toHaveAttribute('title', '3 of 3 are selected');
    expect(box('Sneha Gaikwad')).toBeEnabled();

    await userEvent.click(screen.getByRole('button', { name: 'Waiting for a batch (7)' }));
    await waitFor(() => expect(calls.some((c) => c.url.includes('application_stage=FINAL_VERIFIED'))).toBe(true));
    await waitFor(() => expect(box('Asha Kulkarni')).toBeChecked());
    expect(box('Nikhil Deshpande')).toBeChecked();
    expect(createButton(3)).toBeEnabled();

    await userEvent.click(screen.getByRole('button', { name: 'Clear selection' }));
    expect(createButton(0)).toBeDisabled();
    expect(box('Asha Kulkarni')).not.toBeChecked();
    expect(screen.queryByRole('group', { name: 'Selected for a batch' })).not.toBeInTheDocument();
  });

  it('the heading checkbox selects the page for a batch: one district, up to the batch size', async () => {
    mockApi();
    renderAt('/manage');
    await screen.findByText('Asha Kulkarni');
    const all = screen.getByRole('checkbox', { name: 'Select the students on this page for a batch (one district)' });
    await waitFor(() => expect(all).toBeEnabled());
    await userEvent.click(all);
    expect(createButton(2)).toBeInTheDocument();
    expect(box('Asha Kulkarni')).toBeChecked();
    expect(box('Meera Joshi')).not.toBeChecked();
    expect(all).toBeChecked();

    await userEvent.click(screen.getByRole('button', { name: 'Next →' }));
    await screen.findByText('Sneha Gaikwad');
    await userEvent.click(all);
    expect(createButton(3)).toBeEnabled();
    expect(box('Sneha Gaikwad')).toBeChecked();
    expect(box('Pooja Kale')).not.toBeChecked();
    /* Again: takes out this page's students only. */
    await userEvent.click(all);
    expect(createButton(2)).toBeDisabled();
  });

  it('creates the batch with a name and a centre once "are you sure" is answered Yes; No goes back to the form', async () => {
    const calls = mockApi();
    renderAt('/manage');
    await screen.findByText('Asha Kulkarni');
    await waitFor(() => expect(box('Asha Kulkarni')).toBeEnabled());
    await userEvent.click(box('Asha Kulkarni'));
    await userEvent.click(box('Nikhil Deshpande'));
    await userEvent.click(screen.getByRole('button', { name: 'Next →' }));
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Select Pooja Kale for a batch' }));
    await userEvent.click(createButton(3));
    const dialog = screen.getByRole('dialog', { name: 'Create a batch of 3 students' });
    expect(dialog).toHaveTextContent(
      'A batch of final verified students of Pune. Its students cannot be changed after it is created; it is started and ended from Batches.',
    );
    /* Also the students of the other page. */
    const students = ['Asha Kulkarni · EDP-000001', 'Nikhil Deshpande · EDP-000002', 'Pooja Kale · EDP-000006'];
    expect(within(dialog).getAllByRole('listitem').map((li) => li.textContent)).toEqual(students);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create batch' }));
    expect(within(dialog).getByText('Enter a batch name (at least 2 characters)')).toBeInTheDocument();
    expect(within(dialog).getByText('Choose a centre', { selector: '.err' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Yes, create batch' })).not.toBeInTheDocument();

    await userEvent.type(within(dialog).getByLabelText(/Batch name/), ' Pune Batch 1 ');
    await waitFor(() => expect(within(dialog).getByRole('option', { name: /Baramati Centre/ })).toBeInTheDocument());
    await userEvent.selectOptions(within(dialog).getByLabelText(/Centre/), 'c2');
    await waitFor(() => expect(within(dialog).getByRole('option', { name: 'Data Analytics (T01)' })).toBeInTheDocument());
    await userEvent.selectOptions(within(dialog).getByLabelText(/^Technology/), 'tech1');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create batch' }));

    /* Are you sure? Nothing is sent yet; No goes back to the form as it was. */
    expect(dialog).toHaveTextContent(
      'Are you sure you want to continue? Batch Pune Batch 1 of Pune will be created at Baramati Centre (BAR) with these 3 students. Its students cannot be changed after that.',
    );
    expect(within(dialog).getAllByRole('listitem').map((li) => li.textContent)).toEqual(students);
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
    await userEvent.click(within(dialog).getByRole('button', { name: 'No, go back' }));
    expect(within(dialog).getByLabelText(/Batch name/)).toHaveValue(' Pune Batch 1 ');
    expect(within(dialog).getByLabelText(/Centre/)).toHaveValue('c2');
    expect(calls.some((c) => c.method === 'POST')).toBe(false);

    await userEvent.click(within(dialog).getByRole('button', { name: 'Create batch' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Yes, create batch' }));
    expect(await screen.findByText('Batch "Pune Batch 1" (EDP-B-0001) created with 3 students of Pune.')).toBeInTheDocument();
    expect(calls.filter((c) => c.method === 'POST')).toEqual([
      expect.objectContaining({
        url: expect.stringMatching(/\/manage\/batches$/),
        body: { name: 'Pune Batch 1', centre_id: 'c2', ids: ['s1', 's2', 's6'], technology: 'tech1' },
      }),
    ]);
    expect(screen.queryByText(/Divisional Officer/)).not.toBeInTheDocument();
    expect(createButton(0)).toBeDisabled();
  });

  it('shows why the API refused the batch, and keeps the selection', async () => {
    let answer = json(422, {
      message: 'Validation failed',
      error: { code: 'VALIDATION_ERROR', details: [{ field: 'body.ids', message: 'A batch must have exactly 4 students; this one would have 3.' }] },
    });
    mockApi({ create: () => answer });
    renderAt('/manage');
    await screen.findByText('Asha Kulkarni');
    await waitFor(() => expect(box('Asha Kulkarni')).toBeEnabled());
    await userEvent.click(box('Asha Kulkarni'));
    await userEvent.click(box('Nikhil Deshpande'));
    await userEvent.click(screen.getByRole('button', { name: 'Next →' }));
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Select Pooja Kale for a batch' }));
    await userEvent.click(createButton(3));
    const dialog = screen.getByRole('dialog', { name: 'Create a batch of 3 students' });
    await userEvent.type(within(dialog).getByLabelText(/Batch name/), 'Pune Batch 1');
    await waitFor(() => expect(within(dialog).getByRole('option', { name: /Pune Centre/ })).toBeInTheDocument());
    await userEvent.selectOptions(within(dialog).getByLabelText(/Centre/), 'c1');
    await waitFor(() => expect(within(dialog).getByRole('option', { name: 'Data Analytics (T01)' })).toBeInTheDocument());
    await userEvent.selectOptions(within(dialog).getByLabelText(/^Technology/), 'tech1');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create batch' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Yes, create batch' }));
    /* Back at the form, with why. */
    expect(await within(dialog).findByText('A batch must have exactly 4 students; this one would have 3.')).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Batch name/)).toHaveValue('Pune Batch 1');

    answer = json(409, { message: '1 of the selected students is not waiting for a batch.' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create batch' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Yes, create batch' }));
    expect(await within(dialog).findByText('1 of the selected students is not waiting for a batch.')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(createButton(3)).toBeEnabled();
  });

  it('drops a selected student seen to be no longer waiting for a batch', async () => {
    const pages: Applicant[][] = [[student('s1', 'Asha Kulkarni'), student('s2', 'Nikhil Deshpande')]];
    mockApi({ pages });
    renderAt('/manage');
    await screen.findByText('Asha Kulkarni');
    await waitFor(() => expect(box('Asha Kulkarni')).toBeEnabled());
    await userEvent.click(box('Asha Kulkarni'));
    await userEvent.click(box('Nikhil Deshpande'));
    expect(createButton(2)).toBeInTheDocument();
    pages[0] = [
      student('s1', 'Asha Kulkarni', { can_batch: false, can_unverify: false, can_delete: false, approval: approval(IN_BATCH) }),
      student('s2', 'Nikhil Deshpande'),
    ];
    await userEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(createButton(1)).toBeInTheDocument());
    expect(within(row('Asha Kulkarni')).queryByRole('checkbox')).not.toBeInTheDocument();
    expect(within(row('Asha Kulkarni')).getByText('In a batch')).toBeInTheDocument();
    expect(box('Nikhil Deshpande')).toBeChecked();
  });

  it('creates nothing while the batch size is not known; Refresh loads it', async () => {
    let answer = json(500, { message: 'Server error' });
    mockApi({ size: () => answer });
    renderAt('/manage');
    expect(await screen.findByText(/Could not load the batch size/)).toBeInTheDocument();
    await screen.findByText('Asha Kulkarni');
    expect(box('Asha Kulkarni')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Create batch (0)' })).toBeDisabled();
    answer = json(200, { data: { size: 3, updated_at: null, updated_by: null } });
    await userEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(box('Asha Kulkarni')).toBeEnabled());
    expect(screen.queryByText(/Could not load the batch size/)).not.toBeInTheDocument();
  });

  it('a view-only account gets no batch button, checkboxes or batch size request', async () => {
    const calls = mockApi({ role: 'VIEWER' });
    renderAt('/manage');
    await screen.findByText('Asha Kulkarni');
    await screen.findByText('View only');
    /* The "In a batch" tile is a filter, for every account. */
    expect(screen.queryByRole('button', { name: /^(Create batch|Waiting for a batch|Clear selection)/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /In a batch$/ })).toBeInTheDocument();
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    expect(calls.some((c) => c.url.includes('/settings/batch'))).toBe(false);
  });
});

describe('Batches (tracking panel)', () => {
  it('lists the batches with district, centre, students, technology and status', async () => {
    const other: Batch = {
      ...BATCH,
      id: 'b2',
      name: 'Satara Batch 1',
      code: 'EDP-B-0002',
      district: null,
      centre: { id: 'c9', name: null, code: null },
      students: 26,
      technology: null,
    };
    const calls = mockApi({ batches: [BATCH, other] });
    renderAt('/manage/batches');
    const pune = await screen.findByRole('row', { name: /Pune Batch 1/ });
    expect(screen.getByRole('link', { name: 'Batches' })).toHaveAttribute('href', '/manage/batches');
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual([
      '#',
      'Batch',
      'District',
      'Centre',
      'Students',
      'Technology',
      'Batch status',
      'Dates',
      'Delivery',
      'Created',
      'Actions',
    ]);
    expect(within(pune).getAllByRole('cell').slice(1, 7).map((c) => c.textContent)).toEqual([
      'Pune Batch 1EDP-B-0001',
      'Pune',
      'Pune CentrePUN',
      '30',
      'Data Analytics',
      /* Batch status: absent from this (older) answer. */
      '—',
    ]);
    expect(within(pune).getByRole('link', { name: 'View Pune Batch 1' })).toHaveAttribute('href', '/manage/batches/b1');
    expect(within(screen.getByRole('row', { name: /Satara Batch 1/ })).getAllByRole('cell').slice(2, 6).map((c) => c.textContent)).toEqual([
      '—',
      '—',
      '26 of 30',
      '—',
    ]);
    expect(screen.queryByText(/Where it is now|Rejected|Divisional Officer/)).not.toBeInTheDocument();
    expect(screen.getByText(/A batch has exactly 30 students of one district/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Applicants (waiting for a batch)' })).toHaveAttribute('href', '/manage?application_stage=FINAL_VERIFIED');

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search batches' }), 'pune');
    await waitFor(() => expect(calls.some((c) => c.url.includes('search=pune'))).toBe(true));
  });

  it('opens the list on the students waiting for a batch', async () => {
    const calls = mockApi();
    renderAt('/manage/batches');
    await userEvent.click(await screen.findByRole('link', { name: 'Applicants (waiting for a batch)' }));
    expect(await screen.findByRole('heading', { name: 'Student tracking' })).toBeInTheDocument();
    await waitFor(() =>
      expect(calls.some((c) => c.url.includes('/manage/applicants?') && c.url.includes('application_stage=FINAL_VERIFIED'))).toBe(true),
    );
  });

  it('shows each student of a batch with their verification and its whole history; nobody can be added or removed', async () => {
    const calls = mockApi();
    renderAt('/manage/batches/b1');
    expect(await screen.findByRole('heading', { name: 'Pune Batch 1' })).toBeInTheDocument();
    expect(screen.queryByText(/Where it is now|rejected/i)).not.toBeInTheDocument();
    expect(within(row('Asha Kulkarni')).getByText('In a batch')).toBeInTheDocument();
    expect(row('Nikhil Deshpande')).toHaveTextContent(/Final verified by Program Admin · /);
    /* On the batch's own page, the batch is not named again. */
    expect(within(row('Nikhil Deshpande')).queryByRole('link', { name: 'Pune Batch 1' })).not.toBeInTheDocument();
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    expect(screen.queryByRole('button', { name: /Add|Remove|Take back/ })).not.toBeInTheDocument();
    expect(within(row('Nikhil Deshpande')).getByRole('link', { name: 'View Nikhil Deshpande' })).toHaveAttribute('href', '/manage/applicants/s2');

    const history = within(row('Nikhil Deshpande')).getByRole('button', { name: 'History of Nikhil Deshpande' });
    expect(history).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(history);
    const events = await screen.findAllByRole('listitem');
    expect(events).toHaveLength(3);
    expect(events[0]).toHaveTextContent(/^Final verified.*Program Admin.*Note: Checked against the originals$/);
    expect(events[1]).toHaveTextContent(/^Final verification taken back.*Program Lead.*Reason: Aadhaar copy is not readable$/);
    expect(events[2]).toHaveTextContent(/^Final verified.*Program Admin$/);
    expect(calls.some((c) => c.url.endsWith('/manage/applicants/s2'))).toBe(true);
    await userEvent.click(history);
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
  });

  it('an admin changes the name and the centre; only what changed is sent', async () => {
    const calls = mockApi();
    renderAt('/manage/batches/b1');
    const name = await screen.findByLabelText(/Batch name/);
    await userEvent.click(screen.getByRole('button', { name: 'Save details' }));
    expect(screen.getByText('Nothing to save: the name and centre are unchanged.')).toBeInTheDocument();
    await userEvent.clear(name);
    await userEvent.click(screen.getByRole('button', { name: 'Save details' }));
    expect(screen.getByText('Enter a batch name (at least 2 characters)')).toBeInTheDocument();
    expect(calls.some((c) => c.method === 'PATCH')).toBe(false);
    await userEvent.type(name, 'Pune Batch One');
    await userEvent.click(screen.getByRole('button', { name: 'Save details' }));
    expect(await screen.findByText('Batch details saved.')).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'PATCH')!.body).toEqual({ name: 'Pune Batch One' });
    expect(screen.getByRole('heading', { name: 'Pune Batch One' })).toBeInTheDocument();
  });

  it('shows why a change was refused', async () => {
    mockApi({ patch: () => json(409, { message: 'A batch with this name already exists. Choose another name.' }) });
    renderAt('/manage/batches/b1');
    const name = await screen.findByLabelText(/Batch name/);
    await userEvent.type(name, ' B');
    await userEvent.click(screen.getByRole('button', { name: 'Save details' }));
    expect(await screen.findByText('A batch with this name already exists. Choose another name.')).toBeInTheDocument();
  });

  it('a view-only account sees the batch and the histories without the form to change it', async () => {
    mockApi({ role: 'VIEWER' });
    renderAt('/manage/batches/b1');
    expect(await screen.findByRole('heading', { name: 'Pune Batch 1' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save details' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'History of Asha Kulkarni' })).toBeInTheDocument();
  });

  it('says so when the batch does not exist', async () => {
    mockApi();
    renderAt('/manage/batches/unknown');
    expect(await screen.findByText('Batch not found')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '← Batches' })).toHaveAttribute('href', '/manage/batches');
  });
});
