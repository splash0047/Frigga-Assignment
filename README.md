# Handoff

A MERN shift log for small support teams. When the next person takes over a payment incident, they can see who owns it, what the team has tried and what to check next.

[Watch the 33-second demo](docs/Handoff-Walkthrough.mp4) · [Mobile view](docs/mobile.png) · [Shift brief](docs/brief.png) · [Code0 review](#ai-development-experience) · [Build and test results](https://github.com/splash0047/Frigga-Assignment/actions/workflows/verify.yml)

![Handoff showing the open queue, payment issue and next step](docs/desk.png)

## Run the demo

Use Node.js 24 and npm. In a fresh checkout, run the following from the project root.

```sh
npm ci
npm run demo
```

Open [127.0.0.1:4100](http://127.0.0.1:4100). The first launch downloads a temporary MongoDB 7.0.50 server binary, roughly 85 MB on Linux. No account or API key is required. Stopping the demo with Ctrl+C discards its data. Restart for a fresh set of eight fictional handoffs.

If the download is blocked, set `MONGOMS_SYSTEM_BINARY` to a compatible local `mongod` executable or use the [persistent setup](#keep-data-between-runs).

## A two-minute review

1. **Take over an issue.** Select Pia C. in the teammate picker. Find *Password reset links expiring early*. Assign it to Pia C. and open Mine. Add a note with Enter. Shift+Enter inserts a line break.
2. **Hand over the whole desk.** Open Shift brief while viewing Mine. The app fetches a fresh copy of every open issue, including unassigned work. Preview the priorities, then copy the brief or download the same text.
3. **Try competing edits.** Open the same issue in two tabs. Edit the next step in both, then save one tab followed by the other. The second tab shows the saved value alongside its draft. Review the difference before saving again.
4. **Close the loop.** Record a resolution. Reopen the issue with a new next step if the problem returns. Both events stay in the timeline.

Search matches numbers, titles, owners, areas, next steps and notes. The filters combine area, priority and owner. A teammate picker lets one person demonstrate both sides of a handover.

## Keep data between runs

Start a local MongoDB instance or use a dedicated database. The default URI is `mongodb://127.0.0.1:27017/handoff`. To override it, copy `.env.example` to `.env` and change `MONGODB_URI`. Keep that file private.

| Command | Purpose |
| --- | --- |
| `npm ci` | Install the locked dependencies. |
| `npm run seed` | Optional. Add sample records to an empty desk. An existing desk is left alone. |
| `npm run dev` | Serve the React client at [localhost:5173](http://localhost:5173). Vite proxies API calls to Express on port 4000. |
| `npm run build` then `npm start` | After stopping the dev servers, serve the built client and API together at [127.0.0.1:4000](http://127.0.0.1:4000). |

If you change `PORT` during development, also change the proxy in [vite.config.js](vite.config.js). Tests and the temporary demo ignore the persistent database URI.

## Deploy a temporary demo on Netlify

Connect the repository root and deploy from main. [netlify.toml](netlify.toml) builds the React client and forwards `/api/*` to the [Express function](netlify/functions/api.mjs). The function reuses a MongoDB connection pool across warm requests.

Set `MONGODB_URI` in Netlify's environment variables for Functions in the production context. Use a hosted MongoDB database reachable from the function, with a database name in the URI and a user with read/write and index creation privileges on that database. A localhost URI only works on your own computer. Keep the URI out of Git, browser code and Vite variables. Redeploy after changes.

Before sharing the URL, verify the deployment in a fresh browser profile.

1. Confirm that the published commit in Netlify matches the latest commit on main. A failed build leaves the previous version online.
2. Open `/api/issues` on the published site. Expect HTTP 200 and a JSON array of eight examples. An HTML 404 indicates a missing function or rewrite. For a JSON 503, check that the Atlas cluster is running, then check the function log, database credentials and network access.
3. Open the app in the same browser, claim an issue and refresh. The new owner should persist. In a separate browser profile, the original examples should remain unchanged.

Use a dedicated database user with `readWrite` on the demo database only. If Netlify flags the local URI from `.env.example` during secret scanning, replace the production value with the hosted database URI and redeploy. Keep secret scanning enabled.

Each browser gets a temporary desk through an HTTP-only cookie. Tabs in that browser share the desk. The API checks expiry after 24 hours and limits each desk to 100 write attempts. MongoDB TTL indexes clean up expired records in `demoDesks` and `demoIssues`. Use fictional data only. These limits do not prevent repeated creation of new desks.

## Architecture

| Layer | Responsibilities |
| --- | --- |
| React 19 and Vite | [App](client/main.jsx) owns the selection, filters, author and drafts. [useDesk](client/useDesk.js) loads the desk and handles writes. The interface uses CSS, locally served DM Sans and Lucide icons. |
| Node.js and Express 5 | [Routes](server/app.js) map HTTP requests to [Zod schemas and update builders](server/issues.js). The browser and server share the roster, areas and priorities in [team.js](team.js). |
| MongoDB | The official driver stores one document per issue, including its activity. An atomic counter allocates issue numbers. A unique index enforces them and a compound index supports queue order. |

### Why the version travels with every change

Two tabs can read the same version before either saves. The database must check that version at the moment it writes. A check in JavaScript alone leaves time for another writer to slip in.

```mermaid
sequenceDiagram
    participant A as First tab
    participant B as Second tab
    participant API as Express
    participant DB as MongoDB
    A->>API: Assign issue 1005 at version 3
    API->>DB: Match number and version, change owner, append event
    DB-->>API: Saved version 4
    API-->>A: 200 with updated issue
    B->>API: Edit issue 1005 at version 3
    API->>DB: Read current issue
    DB-->>API: Version 4
    API-->>B: 409 with current issue
    B->>B: Review draft before retrying
```

If a version changes between the API read and the write, the conditional write matches nothing and the API returns the same conflict. The [editor](client/review.js) compares the original, draft and latest values. It brings in changes to untouched fields and flags competing edits. A changed status blocks the old form and leaves the text available to copy. [See an example](docs/conflict.png).

### API

| Method | Path | Result |
| --- | --- | --- |
| GET | `/api/issues` | All issues, most recently updated first. |
| POST | `/api/issues` | Create an open issue from title, area, priority, owner or null, actor, context and nextStep. Returns 201. |
| PATCH | `/api/issues/:number` | Send actor, version, action and the action fields. Returns 200 with the saved issue. |

Open issues accept `assign` (owner), `note` or `resolve` (message), and `edit` (title, area, priority, owner, nextStep). Resolved issues accept `reopen` with a new nextStep.

Malformed JSON, unknown fields and invalid values return 400. Other responses include 404 for a missing issue, 409 for a stale version or invalid transition, 413 for an oversized body and 500 for a database error. [Executable request examples](tests/api.test.js) cover the lifecycle and failure paths.

## Verification

After `npm ci`, install Chromium once and run the full check.

```sh
npx playwright install chromium
npm run check
```

| Check | Coverage |
| --- | --- |
| `npm run lint` | Oxlint with React rules. Warnings fail the check. |
| `npm test` | Seven API and database tests, three Netlify integration tests and three unit tests for ordering and editing conflicts. |
| `npm run test:browser` | Production build and twelve Playwright tests covering desktop, mobile, validation, stale edits, downloads, clipboard and network failures. |
| `npm audit` | Separate dependency audit against npm's current advisories. |

Each browser test starts with an isolated, freshly seeded desk and a dynamically allocated loopback port. To reuse an installed browser, set `CHROMIUM_PATH` to its executable. For a failing browser test, inspect the Playwright trace under `test-results/`.

## Limits

The local app assumes a trusted desk. The hosted demo isolates visitors by browser. Anyone with access to a desk can select a teammate. A shared deployment would need authenticated identities and server-side permissions.

The client loads all issues and embedded history. A high-volume desk would need pagination and separate history retrieval. Updates appear on refresh, on opening a brief or when a write conflicts. An open brief is a snapshot. Unsaved drafts live in memory and disappear on page reload.

## AI development experience

The project used OpenAI Codex for implementation, test automation and documentation. A [Code0](https://marketplace.visualstudio.com/items?itemName=frigga.code0) review in VS Code used OpenRouter and the local checkout. The repository was not indexed in Code0 at the time. Code0 traced the code and suggested checks. Codex adapted those suggestions into tests and ran them separately.

### 1. Two people claim the same issue

Code0 pointed out the gap between reading an issue and saving it. An early version check alone leaves that gap open. The MongoDB write in [server/app.js](server/app.js) also matches the version. In a [two-tab test](tests/ui.spec.js) the first change returned 200, the second returned 409, and the refreshed tab showed the first owner with one new event. The existing write logic held up.

### 2. A personal filter could hide work at handover

Code0 suggested testing deliberately unsorted issues. Its proposal placed unassigned work in **Mine**, which only lists the selected teammate’s issues. The **brief** has a different scope. The [browser test](tests/ui.spec.js) compared the brief from Mine with Open. Both contained the same six open issues, including the unassigned one, and excluded both resolved issues. The [unit test](tests/brief.test.js) also caught a deliberately removed sort in a temporary copy.

### 3. A note fails to save offline

Code0 suggested simulating a network failure. Its sample targeted the initial list request. The [browser test](tests/ui.spec.js) instead waits for the desk to load and takes the browser offline for the note PATCH. The draft stayed in the editor and the timeline stayed unchanged. After reconnecting, retrying once and reloading, exactly one copy appeared in activity.

[Reproduce the three checks](docs/code0.md)
