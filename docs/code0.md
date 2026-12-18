# Code0 review plan

These are proposed activities. No Code0 sessions have been recorded yet.

Open just this repository in VS Code and use the [Code0 extension from Frigga](https://marketplace.visualstudio.com/items?itemName=frigga.code0). Confirm the publisher and the workspace being indexed. Keep secrets and unrelated repositories out of the review.

## 1. Trace a competing claim

Ask Code0 to follow the owner selector from `client/Detail.jsx` through Express to MongoDB. Ask where a second update could slip between a read and a write and which condition prevents it.

Independently open two tabs before changing an owner. Save one tab, then change the owner from the stale tab. Inspect the second PATCH in the browser Network panel. Check the response code, the owner after refresh and the number of new activity entries. Compare with the competing-claims test in `tests/api.test.js`.

## 2. Check the shift brief for missing issues

Ask Code0 to trace `buildBrief` and suggest a small regression test for priority order, unassigned work and excluded resolved issues. Review its example and write or adapt a test in `tests/brief.test.js`.

Use the seeded demo. Compare the brief under Mine and Open. Check the first and last priorities, the unassigned entry and both resolved titles. Run `npm test` and inspect the assertions. Check that removing the sort makes the new test fail with deliberately out-of-order inputs, then restore the sort.

## 3. Test a failed note submission

Ask Code0 to identify what happens when posting a note loses its connection and propose a Playwright test for retrying it. Look at `client/main.jsx`, `client/api.js` and `tests/ui.spec.js`.

Independently open the desk, enter a note, switch the browser Network panel to Offline and post. Put it back online. Verify that the draft survives the failure, retry and refresh. Count the saved notes. Review the proposed test and run `npm run test:browser`.

## Record each session after completing it

For each activity, add a short entry to the README in your own words. Include the problem, what Code0 suggested, what you checked yourself, and the outcome. Name the file, test or observation that supports the outcome. Record rejected suggestions too. Do not claim a change or result you could not reproduce.
