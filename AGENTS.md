# Legacy URL compatibility only

- `lochiwen/lochiwen.github.io` is the only official portfolio content source. This repository only preserves old URLs, redirect stubs and existing public resources.
- Keep main/root GitHub Pages enabled. Never delete published paths or replace per-case redirects with a blanket homepage redirect.
- Homepage and each case study redirect to their corresponding canonical page, preserving query/fragment. The known historical `index.html##work` typo is normalized to `#work`.
- Do not copy or separately maintain canonical site content here. Old document/image URLs retain their original purpose.
- The canonical `assets/chi-wen-michelle-lo-resume-2026.pdf` is the sole authoritative resume. Publication-triggered PDF-only updates are authorized. `.github/workflows/compatibility.yml` accepts only workflow_dispatch from the canonical publisher or an explicit manual run; there are no cron or Pages-completion triggers. Validate the requested SHA-256 against the already-published canonical PDF and update only the two PDF aliases. Retain `.resume-sync-state.json` as an inactive historical record; do not make monthly keepalive commits.
- Never synchronize portfolio pages/images or regenerate redirects as part of resume updates. The PDF script is maintained only in canonical `scripts/resume_sync.py`. Source validation failure preserves existing public PDFs; public hash mismatch fails the run. Review Actions failures; never treat a successful dispatch as completed synchronization. The canonical notifier waits for this run and verifies all four public PDFs. Do not promise exact delivery times or email notifications. See canonical PROJECT_OPERATIONS.md for recovery and verification.
- After each relevant release, inspect affected historical links, public redirect destinations and new/old PDF downloads. Local tests, upload or Pages build success alone are not public verification.
- Preserve unrelated local edits; use an isolated checkout or exact remote commits. Do not modify third-party account settings or permissions without specific consent.
- Canonical AGENTS.md and PROJECT_OPERATIONS.md contain the current full maintenance rules. Private evidence and reports must not be published.

- The owner-selected dispatch Secret is `SYNC_NEW_RESUME_TO_OLD_PORTFOLIO_TOKEN` in the canonical repository, scoped to this repository's Actions write permission. This repository uses its own built-in token for PDF commits and Pages deployment. Never expose credential values or re-enable periodic checks without approval.

- The PDF deployment workflow waits for its uploaded artifact and names it by run ID plus attempt, so retries cannot select duplicate artifacts. Preserve this recovery guard. The automatic branch-based Pages job is separate; if it fails, retain the current public files, record the failure, and verify a successful fresh deployment before marking the release complete.
