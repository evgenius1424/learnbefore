# Working in this repo

- Never `sleep` to wait for CI, a Vercel deploy or a merge. Watch the pull request and end the turn, or do other work and check once later.
- While changing code, run only the test file that covers it: `npx vp test run tests/<name>.test.ts`.
- Before pushing, run `npx vp check` and `npx vp test run` once, in parallel. Don't repeat a run that passed if no file changed since.
