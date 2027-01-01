# Scoop CI

The current `workflows/verify.yml` tests the PR merge tree and smoke-tests
the npm archive with disposable Pi 1.12.0. Repeat with `bash test/verify.sh`
in a **clean** checkout without node_modules (fetches Pi dependencies and
leaves the tested tarball). The host build instead supplies the exact archive
path and `SCOOP_INTEGRITY`; smoke checks SHA-512 before and after using it.

## Required checks after public delivery (pending)

Neither `.yml.in` file is active. Wait for review and confirmation of a
reachable public host commit on `sassywares/pi-extensions` main, and a Scoop
main baseline containing the package. In one reviewed PR replace the marker
`PUBLIC_REVIEWED_HOST_COMMIT` with that exact full 40-hex SHA in both outputs:

- `.github/verify.yml.in` → `.github/workflows/verify.yml` (replace the
  current tests-only job). Require **Verify Scoop / verify** against up-to-date
  main. It checks the base and PR merge tree using the pinned host validator
  before running product tests. This check is not enforced by the old file.
- `.github/release.yml.in` → `.github/workflows/release.yml` (new read-only
  protected-main push caller). It runs the same validator again on the
  reviewed merge. No production switch, write permissions or secrets.

Review both pins together on every update. Confirm an internal skip,
qualifying archive and digest, and a rejected bad-bump PR with hosted run
links. See the host's `release/README.md` at the pinned SHA for evidence,
reconciliation and the separate production gate.

For shipped files (including README and LICENSE) or non-version manifest
changes, include exactly one stable major, minor or patch increment in that
PR. Keep tests, contribution and CI changes unversioned. Correct wrong bumps
on the open PR and renew approval on the up-to-date final head. A merge
must preserve the reviewed tree. If a mistake merged, stop the queue, check
registry and tags against the original commit and follow the host recovery
procedure. Never force a version-only fix, republish or move latest.
