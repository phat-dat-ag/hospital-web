# Review gates

Run from `hospital-web/` after `npm ci`. Use `npm.cmd` on PowerShell hosts that block the npm script shim.

```text
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
```

Run `docker compose config --quiet` from the repository root. When changing the image or runtime configuration, run `docker compose up -d --build --wait hospital-web` and check `GET /health`. Test an authenticated session through the real Gateway for auth or access changes. Use synthetic accounts and the [isolated Gateway runbook](../../tests/gateway/README.md) for backend fixtures.

- [ ] Every workspace and section uses the correct non-inherited role and required grant. Negative coverage includes direct URLs and the default destination.
- [ ] Server-only secrets and credentials stay outside client imports, props, traces, URLs and storage. Server Actions enforce origin and any required authorization.
- [ ] API requests, validation, errors and correlation IDs match the public contract. Review contract changes with the owning backend. Replay and error states follow documented behavior.
- [ ] Private output is request-scoped and excluded from shared caches. Session rotation, revocation and temporary upstream outages fail closed.
- [ ] Navigation, labels, errors, focus and status text work with keyboard input and at narrow widths.
- [ ] Check utility styling in the production app at desktop and narrow widths. Include a public form and the workspace shell when synthetic accounts and Gateway are available.
- [ ] Technical names, IDs, classes, selectors, comments, and documentation are English. User-facing copy is Vietnamese with diacritics. Page renames cover links, guards, redirects, skip links, tests and documented consumers while preserving Gateway and backend contracts.
- [ ] Check the [formatting and logical spacing rules](code-style.md#formatting-and-logical-spacing) in changed code. Verify braced guards and their spacing, multiline imports and declarations, top-level exports, semicolons, closing delimiters, JSX block spacing and inline text spacing.
- [ ] Section comments in long files clarify boundaries. Comments explain non-obvious quote or retry behavior where the code needs context.
- [ ] Modules have clear responsibilities, import boundaries remain acyclic, and repeated rules use one implementation. Add focused regressions when prior coverage would miss a defect.
- [ ] Record gate results, live scenarios and any unresolved contract limitation in the handoff.
