# Legacy URL compatibility only

- `lochiwen/lochiwen.github.io` is the only official portfolio content source. This repository only preserves old URLs, redirect stubs and existing public resources.
- Keep main/root GitHub Pages enabled. Never delete published paths or replace per-case redirects with a blanket homepage redirect.
- Homepage and each case study redirect to their corresponding canonical page, preserving query/fragment. The known historical `index.html##work` typo is normalized to `#work`.
- Do not copy or separately maintain canonical site content here. Old document/image URLs retain their original purpose.
- The canonical `assets/chi-wen-michelle-lo-resume-2026.pdf` is the sole authoritative resume. PDF-only automatic updates were authorized on 2026-12-10. `.github/workflows/compatibility.yml` checks the already-published canonical PDFs every 30 minutes, after normal Pages builds, or manually; it updates only the two PDF aliases and monthly `.resume-sync-state.json` verification metadata.
- Never synchronize portfolio pages/images or regenerate redirects as part of resume updates. The PDF script is maintained only in canonical `scripts/resume_sync.py`. Source validation failure preserves existing public PDFs; public hash mismatch fails the run. Review Actions failures, and do not promise exact schedule timing or email delivery. See canonical PROJECT_OPERATIONS.md for recovery and verification.
- After each relevant release, inspect affected historical links, public redirect destinations and new/old PDF downloads. Local tests, upload or Pages build success alone are not public verification.
- Preserve unrelated local edits; use an isolated checkout or exact remote commits. Do not modify third-party account settings or permissions without specific consent.
- Canonical AGENTS.md and PROJECT_OPERATIONS.md contain the current full maintenance rules. Private evidence and reports must not be published.
