# OnboardIQ

A local-first onboarding companion prototype based on the Team BIT proposal. It includes a Next.js/TypeScript UI, structured PostgreSQL data via Prisma, local search/chat, request tracking, a human approval queue, and an activity log.

## Run locally

Requirements: Node.js 20.9 or newer and npm.

```powershell
npm install
Copy-Item .env.example .env
# Set unique ONBOARDIQ_USER_PASSWORD / ONBOARDIQ_MANAGER_PASSWORD values in .env before running `npm run db:seed-users`.
# Optionally add GEMINI_API_KEY; never use a NEXT_PUBLIC_ variable for secrets.
# For manager email notifications, configure the Gmail values described below.
npm run db:generate
npm run db:migrate -- --name init
npm run db:seed
npm run dev
```

Open `http://localhost:3000`. PostgreSQL connection details are supplied through `DATABASE_URL` in `.env`.
Run `npm run db:seed-users` once to store the employee and manager accounts in the database. Sign in as `utkarsh` for the employee account or `manager` for approvals. Passwords are hashed before storage, and login sessions are stored as revocable database records.

## Data and scope

- The seed records are synthetic examples for a single Bengaluru / Kodathi demo location. They are **not verified Wipro campus details, contacts, policies, or service procedures**.
- The seed adds four clearly marked sample requests with synthetic activity history when the local request table is empty. Existing requests and knowledge records are preserved.
- Replace demo records only with information approved for this prototype. Do not add employee personal information or connect to live Wipro HR, IT, transport, email, or access systems without explicit authorization.
- Requests and approvals are local demo workflows; approving an access request does not grant access or contact any external system.
- When a request is submitted, the app saves it locally and attempts to email the configured manager Gmail address. The manager still reviews and approves it in the app; no Wipro email, HR, IT, transport, or access system is contacted.
- Gmail notifications are optional. Set `GMAIL_USER` to the sending Gmail address, `GMAIL_APP_PASSWORD` to a Gmail App Password, `ONBOARDIQ_USER_EMAIL` to the user's reply-to address, and `ONBOARDIQ_MANAGER_EMAIL` to the manager recipient in `.env`. Optionally set `ONBOARDIQ_APP_URL` for the review link. If email is not configured or delivery fails, the request remains saved and the app reports that the notification was not sent.
- To create a Gmail App Password, enable 2-Step Verification on the sending Google account and create an App Password in its Google Account security settings. Store it only in the ignored local `.env`, never in chat, source control, or a `NEXT_PUBLIC_` variable. Restart the app after changing `.env`.
- Search first finds relevant structured PostgreSQL records, then asks Gemini's stateless Interactions API to draft a grounded answer using only those records. The query and matched records are sent to Google's Gemini API; keep employee personal or confidential data out of this prototype.
- `GEMINI_API_KEY` is read server-side only. Set it in `.env`, optionally set `GEMINI_MODEL`, and restart the server. If the key is missing or Gemini fails, the assistant reports an explicit error instead of silently switching to a non-AI answer.
- The manager account is the only account allowed to approve or decline requests; the Utkarsh account can submit requests and mark approved requests complete. This local prototype is not a substitute for production identity, authorization, privacy review, or deployment security controls.

## Included workflows

- Overview with progress, request counts, and activity.
- Assistant that searches local approved/demo records and shows its sources.
- Separate AI assistant page for onboarding guidance and a dedicated team Chat page for employee–manager messages.
- Dedicated **Chat** sidebar page with a shared employee–manager room, PostgreSQL message history, message search, and role filters. The current demo room is shared by the configured Utkarsh and Manager accounts.
- Local request creation and status tracking.
- Password sign-in for the Utkarsh and manager roles, with manager-only approval and rejection transitions recorded as activity.
- Searchable-by-chat structured knowledge records.

The assistant requires a valid Gemini API key in `.env`.
