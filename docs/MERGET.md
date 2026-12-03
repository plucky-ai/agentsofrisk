# How we used Merget

Evidence for the submission write-up and for the "How we build it" section on the home page (`src/content/stack.ts`). Figures are as of merge `1593f41` (Dec 3, 2026, 23:35 UTC). Recount before quoting them later.

## The claim

Several coding agents worked on this repository in parallel. In the 1 hour 59 minutes between the first commit (21:36 UTC) and the seventh merge (23:35 UTC), seven pull requests landed on `main`: 4,746 lines added, not counting `package-lock.json` or images.

## What Merget did

| PR | Added | Merged by | Open to merged |
| --- | --- | --- | --- |
| 1 Hackathon brief | 158 | by hand | 7 min 37 s |
| 2 Demo and ROI calculator | 1,572 | by hand | 22 min 56 s |
| 3 Evals page | 172 | by hand | 15 min 47 s |
| 4 Site redesign | 1,423 | by hand | 29 s |
| 5 README fix | 1 | `mergetai[bot]` | 39 s |
| 6 Live agent | 1,387 (+103 lockfile) | `mergetai[bot]` | 4 min 14 s |
| 8 Photography | 33 | `mergetai[bot]` | 5 min 29 s |

- **Three pull requests went through the queue** (5, 6 and 8): 1,421 lines. The first four were merged by hand.
- **One conflict, resolved by the queue.** PR 4 rewrote `src/app/page.tsx` (235 added, 257 removed) while PR 6 edited the same file (16 added, 11 removed). Git could not merge them. Merget's commit `14f8e62` resolved it on the first attempt, 1 min 52 s after PR 6 opened.
- **The resolution is recorded.** The commit message names the file, both sides, the three regions it dropped from the branch (old `/demo` links the redesign had replaced), and the checks it passed: edits stayed in the allowed file, code graph checks passed, both sides' dependence slices preserved, every line git merged alone unchanged.
- **PRs 7 and 8 were opened 34 seconds apart.** PR 8 merged through the queue; PR 7 (the pivot to commercial submission intake) is still open.

## What was not true, and what we changed

- Merget's commit says "no build ran on it": Merget's own build is off for this repository and the repository had no CI. So the three queue merges above were checked by Merget's static analysis only.
- `.github/workflows/ci.yml` now runs lint, tests and a production build on pull requests, on `main` and on `merget/queue/**`. Making it a required check is a repository setting, still to do.

## How to recount

```bash
gh api "repos/plucky-ai/agentsofrisk/pulls?state=all&per_page=100" --jq '.[] | "\(.number) \(.created_at) \(.merged_at)"'
```

```bash
gh api repos/plucky-ai/agentsofrisk/pulls/6 --jq '"\(.additions) \(.merged_by.login)"'
```

```bash
git show 14f8e62
```
