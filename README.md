# Zhouqiao (Bridge) Zhao — Personal Website

Source for [bridgee.github.io](https://bridgee.github.io), the personal academic and creative website of Zhouqiao (Bridge) Zhao, Assistant Professor of Electrical and Computer Engineering at Loyola Marymount University and lead of the HAITS Lab.

The site has two connected experiences:

- **Portfolio Mode** presents the academic profile, HAITS Lab, research agenda, publications, projects, photography, and music.
- **Interactive Mode** opens the Three.js 2.5D Research District. Classic 2D is available if the district stalls, fails to load, or loses its WebGL context.

Both modes are generated from shared content modules so identity and research updates remain consistent across the site.

## Local setup

The repository is pinned to Node.js 24.19.0 in `.nvmrc`. Use Node 22.23.4 or newer and npm 10 or newer.

```bash
nvm install
nvm use
npm ci
npm run validate
npm run dev
```

Useful commands:

```bash
npm run check     # Astro and TypeScript diagnostics
npm run build     # Production build in dist/
npm run preview   # Preview the production build
npm run validate  # Content, game, Astro diagnostics, build, local references
npm run deploy:check  # Full deployment rehearsal without publishing
npm run test:deploy   # Exercise the deployment gate with a simulated publisher
```

To check the live status of every external URL rendered by the production build:

```bash
npm run build
npm run validate:external
```

The external check is intentionally separate because third-party login walls, bot protection, and rate limits can make network results inconclusive even when a link works in a browser.

Astro telemetry can be disabled in restricted environments with `ASTRO_TELEMETRY_DISABLED=1`.

## Content architecture

- `docs/MAINTENANCE_CONTEXT.md` — consolidated career timeline, HAITS identity, research agenda, and wording rules
- `docs/CONTENT_SOURCE_AUDIT.md` — cross-source fact reconciliation, external-profile drift, and link-review decisions
- `src/data/content/personal.js` — current role, contact details, institutional links, CV, photography, and music
- `src/data/content/research.js` — HAITS research agenda and multi-scale research chain
- `src/data/content/publications.js` — selected publications shown in both site modes
- `src/data/content/projects.js` — detailed research project records
- `src/data/config/modes.js` — labels, routes, icons, and descriptions for the two site presentations
- `src/data/config/game.js` — Interactive Mode areas and NPC dialogue
- `src/pages/blog.astro` — Portfolio Mode narrative and section structure
- `src/layouts/BlogLayout.astro` — shared academic header, contact links, metadata, and footer
- `public/doc/Zhouqiao_Zhao_CV.pdf` — stable public path for the current CV

The research project archive intentionally preserves historical MIT and UC Riverside affiliations where they describe work completed at those institutions.

## Deployment

GitHub Pages serves the generated site from the `gh-pages` branch. The `main` branch contains source code.

For local review, use `npm run deploy:check`. It runs the full validation pipeline and checks for `dist/.nojekyll` without contacting the publisher. The deployment tests run in isolated temporary folders.

After approval, publish with one command.

```bash
npm run deploy
```

Both `npm run deploy` and the Windows wrapper use `deploy-script.js`. It runs `npm run validate` before invoking the local `gh-pages` CLI. A failed check or missing `.nojekyll` stops the release. The publisher receives the exact validated `dist/` without another build.

The npm override for SVGO 4.1.0 selects css-what 8.1.0 for its selector parsing dependencies. Recheck the override on the next SVGO update. Remove it once the upstream dependency ranges resolve to a patched parser and SVG and build checks pass.

## Workspace migration note

`/Users/zzhao11/Workspace/website` is the maintained working copy. During the August 2026 migration, it was compared with the former OneDrive copy. Their tracked content matched; the apparent differences were CRLF line endings and ignored build/dependency caches in OneDrive.
