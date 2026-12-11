# Legacy portfolio compatibility only

- The only official content repository is `lochiwen/lochiwen.github.io` at `https://lochiwen.github.io/`. This repository is not a second portfolio.
- Keep this repository and its main/root GitHub Pages site enabled. Preserve all published routes and assets.
- Homepage and case-study files are redirect stubs, each pointing to its matching canonical route and retaining query/fragment. Do not replace them with copies of canonical content or redirect all cases to the homepage.
- `.github/workflows/compatibility.yml` reads the shared script from the canonical repository. It validates and mirrors the publicly published resume aliases and generates redirect stubs. The current PDF source is canonical `assets/chi-wen-michelle-lo-resume-2026.pdf`; never edit PDFs here.
- The workflow runs after the normal Pages build, manually, and at minutes 17/47 hourly. Its monthly verified state commit keeps the schedule active. GitHub may delay schedules; verify all four public PDFs before claiming a resume release complete.
- Use only the repository-scoped ephemeral GITHUB_TOKEN. No private keys or cross-repository write token belongs here. Preserve unrelated local changes; use an isolated checkout.
- After any maintenance release, verify actual public redirects, query/fragment, all resume hashes and preserved assets. Neither local tests, upload nor deployment success substitutes for public verification. Failures must be reported through failed Actions checks and step summaries and addressed.
- Ordinary automatic mirror/state updates are authorized maintenance; substantive content or deployment redesign requires the owner's approval. Full instructions live in the canonical `AGENTS.md` and `PROJECT_OPERATIONS.md`.
