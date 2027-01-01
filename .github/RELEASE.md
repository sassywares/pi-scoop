# Scoop CI

The current `workflows/verify.yml` tests the PR merge tree and smoke-tests
the npm archive with disposable Pi 1.12.0. Repeat with `bash test/verify.sh`
in a **clean** checkout without node_modules (fetches Pi dependencies and
leaves the tested tarball). The host build instead supplies the exact archive
path and `SCOOP_INTEGRITY`; smoke checks SHA-512 before and after using it.

## Read-only release checks

- **Verify Scoop / verify** checks the PR merge tree against its exact base
  with the pinned release policy before running the product tests.
- **Release Scoop** runs the same policy on the reviewed merge to protected
  main. It can verify an archive and report a release decision; it cannot
  publish to npm, request OIDC or write a tag.

Both workflows pin the same commit on `sassywares/pi-extensions` main.
Update both pins together in one reviewed PR; the `.yml.in` files are
inactive reference templates. Require the GitHub Actions `verify` check
against up-to-date main and independent approval on the exact final head
before merging. The post-merge policy checks that approval again.

Keep publication disabled until hosted runs show an internal skip, a
qualifying archive with matching digest, and a bad-bump PR rejected before
merge. See the host's `release/README.md` at the pinned SHA for evidence,
reconciliation and the separate production gate.

For shipped files (including README and LICENSE) or non-version manifest
changes, include exactly one stable major, minor or patch increment in that
PR. Keep tests, contribution and CI changes unversioned. Correct wrong bumps
on the open PR and renew approval on the up-to-date final head. A merge
must preserve the reviewed tree. If a mistake merged, stop the queue, check
registry and tags against the original commit and follow the host recovery
procedure. Never force a version-only fix, republish or move latest.
