# EDP-Candidates-Registration (branch `EDP-frontend/admin`)

Student registration portal of the **Entrepreneurship Development Program** by Sumago Infotech Pvt. Ltd. (edp.sumago.ai), and its
tracking panel `/manage`. It talks only to the `/api/v1/edp` endpoints of `edp_registration_api` (branch `EDP-api`).

There is no approval by officers (no Divisional Officer, COEP or Head Office): the program team takes the applications, follows
up with the students, verifies the documents, gives a form its final verification and puts final verified students into batches.

| Path | Who | What |
| --- | --- | --- |
| `/register`, `/verify`, `/login`, `/forgot-password`, `/reset-password` | Student | Create an account (OTP by SMS to the mobile number), log in, reset the password by an e-mailed link. |
| `/application` | Student | Step 1 Basic Details, Step 2 Main Form, Step 3 Upload Documents. Every field, label (Marathi / English), check, choice and document comes from the masters (`GET /edp/options`). Saved as typed; submitted once. |
| `/manage/login` | Program team | Sign-in of the tracking panel. |
| `/manage/dashboard` | Program team | Students by stage, district, category, technology, centre, documents and final verification; each figure opens the list. |
| `/manage` | Program team | Applicants: every account with how far it got; filters (name, district, category, technology, centre, stage of application, documents, mobile no., final verification, follow-up); follow-ups (status + note); View, Delete (to the Trash; restore from the Trash), Final verify (one or the ticked ones, after "Are you sure?"), Create batch from the ticked final verified students. |
| `/manage/applicants/:id` | Program team | One student: the whole form, documents (verify each, view, download, ZIP), final verification and taking it back, verification history, changes, follow-ups, send back to the candidate (when switched on in Settings). `/edit` corrects the form until its final verification. |
| `/manage/batches` | Program team | Batches: exactly the batch size of final verified students of one district, at a centre, with a technology, dates and delivery mode. Start and end a batch after "Are you sure?" and the user's e-mail and password. |
| `/manage/masters` | Program team | Dropdown lists, technologies (per district), documents, form fields (type, step, order, labels, help, required, active, checks and own checks with "Try it"), states, districts, talukas, Center Master: add, edit, activate / deactivate, delete. |
| `/manage/users`, `/manage/settings` | Admin | Panel users (ADMIN / VIEWER); batch size (default and per district), support contact, welcome message, Help button, rejection e-mail and resubmission. |

A VIEWER sees everything and changes nothing.

## Run locally

```bash
npm install
npm run dev        # http://localhost:5175, /api proxied to http://localhost:5001 (VITE_API_PROXY_TARGET)
```

Start the API first (`edp_registration_api`, branch `EDP-api`: `npm run db:migrate`, `npm run db:seed`, `npm run dev`).

## Configuration

`.env` (see `.env.example`): `VITE_API_BASE_URL` (default `/api/v1`), `VITE_API_PROXY_TARGET` (dev server only).

## Build

```bash
npm run build      # dist/, a static single-page app: serve index.html for every path (/application, /manage, …)
npm test
```
