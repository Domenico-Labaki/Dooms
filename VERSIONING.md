# Axis releases

Cargo.toml and Cargo.lock define the release version. Use a new SemVer prerelease number for each published beta. Update packaging/release-notes.md and the verification example together. Build from axis/beta, verify provenance against the reviewed commit, and test the exact packages before publication. Keep the GitHub prerelease in draft until approved. Never replace published packages in place.

See the [full release checklist](RELEASE-CHECKLIST.md) for platform testing and remaining work.
