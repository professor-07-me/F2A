# Security

## Reporting a vulnerability

Please do not open a public issue. Use **Report a vulnerability** under the repository's Security tab (the owner must enable private vulnerability reporting).

## Trust model

Installer builds execute the uploaded project's npm lifecycle scripts, build script and any project `.npmrc` settings. They run unsandboxed, with your user permissions and environment variables. The confirmation dialog is the only barrier.

## Protections in the code

- ZIP entries with traversal or absolute paths, symlinks, encryption or duplicate names are rejected, and sizes are limited.
- The F2A window uses context isolation, a sandboxed renderer, no Node integration and a restrictive Content Security Policy.
- Popups and navigation away from the bundled page are blocked.

## Known open issues

- **Electron 38.8.6 (development dependency) reached end of life on 10 March 2026.** It is affected by published advisories, including CVE-2026-70601 (context isolation bypass, fixed in 39.8.9). That attack needs untrusted content in the window, which F2A does not intend to load. Upgrade to a supported release and retest.
- Installer builds pin `electron@38.0.0` and `electron-builder@26.0.12` for the generated app (`src/build.js`). Both are outdated. electron-builder below 26.15.0 is covered by CVE-2026-54672 (AppImage) and CVE-2026-54673 (auto-updater). F2A generates neither an AppImage nor an updater, but the versions should be raised and tested on Windows.
- `npm audit` has not been run for this release.
