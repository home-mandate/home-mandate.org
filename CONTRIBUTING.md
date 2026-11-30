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
4. Run `node scripts/status-update.ts --store`. It downloads every report your entry pins
   with its attestations, checks both and stores them in [`reports/`](reports/) as
   `<sha256>.json` and `<sha256>.jsonl`. Commit these files with the entry.

The report and its attestations are kept in this repository unchanged and published with
it; this project claims no licence on them. The build reads only `reports/`, so a
release that is deleted later stops no deploy: the entry keeps showing the result of its
report until a pull request removes it.

The build fails if a report does not match the pinned SHA-256, lies anywhere but under
your own release, ran the cases of no published specification version or does not pass a
class you claim. CI checks every stored report against its stored attestation, once with the code of the pull request and once with the code of `main`, so a pull request cannot weaken the check that judges it; a change to that code takes effect for the pull requests after its merge. Change the checking code and the format of `status.lock.json` or `reports/` in separate pull requests. After the
merge, a daily workflow opens pull requests for your newer releases, with their reports.
