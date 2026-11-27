# Contributing

- Questions about the specification, changes to it, and conformance cases belong in
  [home-mandate/spec](https://github.com/home-mandate/spec). This
  repository only explains and publishes it.
- Translations: [TRANSLATING.md](TRANSLATING.md).
- Changes to the website: open an issue first for anything larger than a fix. Every
  change goes through a pull request; `main` is protected and only maintainers merge.

Before you open a pull request:

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm e2e
```

Rules for the code:

- Every page works without JavaScript. Interactive parts are progressive.
- No visible text in components; all of it comes from `languages/*/messages.json`.
- CSS uses logical properties only (`margin-inline-start`, not `margin-left`).
- Nothing is loaded from other origins: no fonts, scripts, images, analytics or embeds.
- No cookies, no storage, no forms.
- Commit messages follow Conventional Commits (`feat:`, `fix:`, `docs:`, …).

## Add an implementation

The site lists an implementation under [Technical](https://home-mandate.org/status/)
only with a published, passing conformance report. To add yours, open a pull request
that adds an entry to [`status.lock.json`](status.lock.json) (schema:
[`status.lock.schema.json`](status.lock.schema.json)):

1. Run `mandate-conformance` from [home-mandate/spec](https://github.com/home-mandate/spec)
   against a stable release of your project (a tag `vX.Y.Z`) and attach the report
   (`conformance-report.json`, or `conformance-report-process.json` and
   `conformance-report-http.json`) to that GitHub release.
2. Attest the report in the release workflow
   ([actions/attest-build-provenance](https://github.com/actions/attest-build-provenance)),
   so that `gh attestation verify <report> --repo <owner>/<repo>` passes.
3. Add the entry: `role: "implementation"`, `kind` (`guardian` or `library`), the classes
   you claim, the release with its commit, date and the SHA-256 of every report.

The build downloads every report and fails if it does not match the pinned SHA-256, lies
anywhere but under your own release, ran the cases of no published specification version
or does not pass a class you claim. After the merge, a daily workflow opens pull requests
for your newer releases.
