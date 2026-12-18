# Handoff

A shift log for a small support desk. A teammate picking up an unfinished issue needs three things quickly. What happened? Who owns it? What should I try next?

Handoff keeps those answers together. At the end of a shift, **Shift brief** copies the next step for every open issue, highest priority first. A personal filter cannot accidentally leave someone else's issue out of the brief.

![The support desk with a payment issue selected, its next step and recent activity](docs/desk.png)

[Phone layout](docs/mobile.png) · [33-second walkthrough](docs/Handoff-Walkthrough.mp4)

## Try it locally

Use Node.js 24 with npm. From the project root, run the following commands.

```sh
npm ci
npm run demo
```

Open [127.0.0.1:4100](http://127.0.0.1:4100). The first run downloads a MongoDB server binary and starts a temporary database with eight fictional issues. Ctrl+C stops the demo. Starting it again resets the examples. No database account or API keys are needed.

If the download is blocked, set the environment variable `MONGOMS_SYSTEM_BINARY` to the full path of a compatible local `mongod` executable, or follow the persistent setup below.

### A two-minute tour

1. Open **Password reset links expiring early**. Choose **Pia C.** beside Owner, then open **Mine**. The issue now belongs to the current teammate.
2. Add a note about the clock on the auth worker. Enter posts the note. Shift+Enter inserts a line break.
3. Use the pencil to correct the next step. Mark the issue resolved and record what fixed it. Find it under **Resolved** and reopen it if a second report arrives.
4. Filter by area or priority. Search also checks issue numbers, owners, next steps and notes. Open **Shift brief** to copy the full open queue.
5. Use **New handoff** to add an issue. Context and the next step are required. An owner is optional.

## Keep data between runs

Start MongoDB locally or provide a dedicated MongoDB database URI. The default is `mongodb://127.0.0.1:27017/handoff`. To override it, copy `.env.example` to `.env` and edit `MONGODB_URI`. Keep that file private.

```sh
npm ci
npm run seed
npm run dev
```

The seed step is optional. It skips a desk that already has issues. Open [localhost:5173](http://localhost:5173) for React development. Vite proxies `/api` to Express on port 4000. If you change that port, update the proxy in `vite.config.js` as well.

To serve the built client and API together, stop the dev servers and run the following.

```sh
npm run build
npm start
```

Open [127.0.0.1:4000](http://127.0.0.1:4000). The server binds to the local machine. The demo and test commands use separate temporary databases even if a persistent database is configured.

## How it works

| Part | Responsibility |
| --- | --- |
| React 19, Vite and CSS | `client/main.jsx` holds desk state. Queue, Detail and Forms render the list, activity and dialogs. DM Sans is served locally. Icons come from Lucide. |
| Fetch | `client/api.js` sends JSON to the same origin and turns failed responses into messages. |
| Node.js and Express 5 | `server/app.js` handles HTTP and status codes. `server/issues.js` validates input with Zod and builds MongoDB updates. |
| MongoDB | The official Node driver stores one document per issue, including activity. A counter assigns desk numbers and a unique index enforces them. |
| Shared choices | `team.js` defines the fictional roster, areas and priorities used by the UI and server. |

### API

| Request | Behavior |
| --- | --- |
| GET `/api/issues` | Return the desk, most recently updated first. |
| POST `/api/issues` | Create an open issue. Supply title, area, priority, owner (or null), actor, context and nextStep. Returns 201. |
| PATCH `/api/issues/:number` | Supply actor, the last seen version, an action and its fields. Returns the updated document. |

An open issue accepts `assign` with an owner, `note` or `resolve` with a message, and `edit` with the complete editable fields (title, area, priority, owner and nextStep). A resolved issue only accepts `reopen` with a fresh nextStep. Keeping resolved issues preserves the history.

**Example** — If two tabs read version 3, both can try to claim the same issue. MongoDB matches the issue number and version in one write. The first claim sets the owner, appends the event and increments the version to 4. The second write can no longer match version 3. The API returns 409 and the UI reloads the desk. Unsent note drafts stay in memory for their author and issue.

Invalid fields or malformed JSON return 400, a missing issue returns 404, and an oversized request returns 413. Database failures return a generic 500 message. Unknown fields are rejected before writing.

## Verification

```sh
npm test
npx playwright install chromium
npm run test:browser
```

- Six Node and Supertest tests exercise a real temporary MongoDB server, including validation, lifecycle rules, concurrent inserts, competing claims and safe seeding.
- One Node unit test checks shift-brief priority order, the unassigned label and whether the queue stays in its original order.
- Seven Playwright tests exercise Chromium on desktop and at a phone viewport. They cover the clipboard, filters, ownership, failed writes, note persistence, editing, reopening, conflicting updates and a failed initial request.
- Set `CHROMIUM_PATH` to use a local Chromium executable instead of the Playwright download. The browser tests build the app and start their own server on port 4180.

## Limits

This is a single trusted desk for local use. The teammate picker changes the displayed author. Anyone with access can select any teammate. Authentication and authorization are needed before exposing it to real users. Use fictional data.

The client loads all issues and embedded history. For a larger desk, paginate the queue and load activity on demand. Changes from another tab appear on refresh or after a conflicting save. Note drafts disappear on page reload. A conflicting edit dialog closes and must be filled in again.

## AI development experience

The project used OpenAI Codex for implementation, test automation and documentation. A [Code0](https://marketplace.visualstudio.com/items?itemName=frigga.code0) review in VS Code used OpenRouter and the local checkout. The repository was not indexed in Code0 at the time. Code0 traced the code and suggested checks. Codex adapted those suggestions into tests and ran them separately.

### 1. Two people claim the same issue

Code0 pointed out the gap between reading an issue and saving it. An early version check alone leaves that gap open. The MongoDB write in [server/app.js](server/app.js) also matches the version. In a two-tab test the first change returned 200, the second returned 409, and the refreshed tab showed the first owner with one new event. The existing write logic held up.

### 2. A personal filter could hide work at handover

Code0 suggested testing deliberately unsorted issues. Its proposal placed unassigned work in **Mine**, which only lists the selected teammate’s issues. The **brief** has a different scope. The browser test compared the brief from Mine with Open. Both contained the same six open issues, including the unassigned one, and excluded both resolved issues. The [unit test](tests/brief.test.js) also caught a deliberately removed sort in a temporary copy.

### 3. A note fails to save offline

Code0 suggested simulating a network failure. Its sample targeted the initial list request. The [browser test](tests/ui.spec.js) instead waits for the desk to load and takes the browser offline for the note PATCH. The draft stayed in the editor and the timeline stayed unchanged. After reconnecting, retrying once and reloading, exactly one copy appeared in activity.

[Reproduce the three checks](docs/code0.md)
