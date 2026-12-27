# Building with F2A

## Run it on GitHub
1. Create a **public** repository and push the contents of this folder to `main`:
   `git init -b main && git add . && git commit -m "F2A" && git remote add origin <url> && git push -u origin main`
2. **Choose the project.** Workflows use, in order: the `project` input (folder or `.zip` in the repo), then `project/`. If neither exists the build job is **SKIPPED** (the run itself can still show green, so check the job). F2A itself is built only when you enter `.`. The project needs a square `logo.png`, 512 to 4096 px, not interlaced. Android apps must reference `@mipmap/ic_launcher`.
3. Actions tab → pick a workflow → **Run workflow** → download the artifact.
4. To test the pipelines with real sample projects, run **Integration (real sample builds)**.

Locally: `npm ci && node scripts/ci-build.js <platform> <folder|zip> [x64|arm64 for macOS]`.

**Security:** a build runs the project's own code. Only build code you trust, and do not add signing secrets to a repo that builds untrusted code. Secrets are removed from the build's environment before project code runs, but this is not a sandbox.

## Compatibility
| Project | Windows / Linux / macOS | Android |
|---|---|---|
| Electron | Yes (electron-builder) | No |
| React + Vite | Yes (Electron wrapper) | Only with Capacitor configured |
| Capacitor | No | Yes, with committed `android/` and `gradlew` |
| Flutter | Not implemented yet | Yes, with `android/` |
| Native Android | No | Yes, with `gradlew` |

Desktop builds use npm only (no pnpm, yarn or workspaces). Java is 17 (21 for Capacitor 7+); a project that needs another version needs a workflow edit.

## Outputs
- Windows x64: NSIS installer, unsigned.
- Linux x64: AppImage and DEB.
- macOS: two separate jobs and artifacts, `F2A-macOS-Intel` (x64) and `F2A-macOS-AppleSilicon` (arm64), each with DMG and ZIP. They are not universal binaries. They are only ad-hoc signed. Normal distribution needs Apple Developer ID signing and notarization.
- Android: without secrets, a debug-signed installable APK and an **unsigned** AAB that Google Play will not accept. With all four secrets, a signed release APK and AAB.

## Android signing secrets
Create a key (never commit it): `keytool -genkeypair -v -keystore release.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000`

Under Settings → Secrets and variables → Actions add:
- `ANDROID_KEYSTORE_BASE64` (`base64 -w0 release.jks`)
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

Pull request runs never receive them.

## Usage and storage
Only standard runners are used. Standard runners are free for public repositories, but artifact storage has its own limits; check GitHub's current Actions billing page. Artifacts expire after 14 days, logs after 7.
