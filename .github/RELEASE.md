# Scoop CI

The current `workflows/verify.yml` tests the PR merge tree and smoke-tests
the npm archive with disposable Pi 1.12.0. Repeat with `bash test/verify.sh`
in a **clean** checkout without node_modules (fetches Pi dependencies and
leaves the tested tarball). The host build instead supplies the exact archive
path and `SCOOP_INTEGRITY`; smoke checks SHA-512 before and after using it.

## Merge-to-release checks

- **Verify Scoop / verify** is read-only. It checks the PR merge tree against
  its exact base with the pinned policy before running product tests.
- **Release Scoop** rechecks the protected merge and its exact PR tree. For
  qualifying changes it verifies the archive, uses npm trusted publishing
  in the `npm-publish` environment, and tags the merge after the registry
  serves the matching archive. Internal-only merges skip publishing and tags.

Both workflows pin the same commit on `sassywares/pi-extensions` main.
Update both pins together in one reviewed PR; the `.yml.in` files are
inactive references to the original read-only caller. Require an up-to-date
PR and the GitHub Actions `verify` check on protected main, with no bypass
actors. An authorized maintainer can merge after CI passes; no second
reviewer is required.

For the first activation, confirm an internal-only merge skips both writers
before merging a qualifying patch. See the host's `release/README.md` at
the pinned SHA for trusted-publisher settings and recovery. Do not add an
npm publishing token.

For shipped files (including README and LICENSE) or non-version manifest
changes, include exactly one stable major, minor or patch increment in that
PR. Keep tests, contribution and CI changes unversioned. Correct wrong bumps
on the open PR and rerun required CI against up-to-date main. A merge
must preserve the tested PR tree. If a mistake merged, stop the queue, check
registry and tags against the original commit and follow the host recovery
procedure. Never force a version-only fix, republish or move latest.
