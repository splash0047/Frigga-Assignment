# Reproducing the Code0 review

The [README](../README.md#ai-development-experience) summarizes the review and the automated results. These steps let a reviewer check the same behavior manually. Use two desktop browser tabs and a fresh demo with fictional data.

```sh
npm ci
npm run demo
```

Open [the temporary desk](http://127.0.0.1:4100). Stop and restart the demo between checks to restore the seed data.

## 1. Competing owners

1. Open **Weekly report shows UTC dates** in both tabs before changing the owner. Both should show Zoya A.
2. Open the Network panel in each tab. Change the first tab's owner to Dev K. and wait for the save. Change the second tab's owner to Mira S. without refreshing.
3. Inspect the two PATCH responses. Expect 200 followed by 409. The second tab should refresh automatically and show Dev K. with one additional activity entry.

The selector in [Detail.jsx](../client/Detail.jsx) passes the new owner to [main.jsx](../client/main.jsx), which includes the last seen version. The server checks that version again in the MongoDB write. The [update document](../server/issues.js) increments the version and adds the activity in that same write.

## 2. A desk-wide brief

1. Open **Shift brief** from Open and copy the text. Close it, switch to Mira S., then open Mine. Only the duplicate payment issue appears in her queue.
2. Open the brief again and compare both copies. Both should contain the six open entries, High first and Low last. Check for the unassigned password reset issue. Neither **Missing invite emails** nor **SSO redirect loop** should appear.

The full list of open issues is selected in [main.jsx](../client/main.jsx). [buildBrief](../client/desk.js) receives that list and sorts a copy. The seeded order can mask a missing sort, so [the unit test](../tests/brief.test.js) supplies Low, High, Medium in that order.

## 3. A failed note

1. Open **Nightly export stuck at 90%** and type a distinct note.
2. In the browser Network panel, choose Offline. Post the note. Check that the PATCH to the numbered issue fails, a connection alert appears, the draft is intact and activity has no new entry.
3. Restore the connection. Post once, refresh and open the same issue again. Check that the saved note appears exactly once in activity.

The note editor clears only when the save succeeds. This check covers a request that fails before reaching the server. A lost response after a successful write would be a different failure.

## Automated checks

Run these in a second terminal from the project root. Playwright starts each case with a freshly seeded temporary desk and an automatically assigned local port.

```sh
npm test
npx playwright install chromium
npm run test:browser
```

The [API tests](../tests/api.test.js) check MongoDB state after competing requests. The [browser tests](../tests/ui.spec.js) check the visible results, including the owner on the stale tab, the copied brief and the saved activity after a retry.
