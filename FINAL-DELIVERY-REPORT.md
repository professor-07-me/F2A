# Delivery report, v0.5.0, package v3 (2026-12-27)

| Check | Status |
|---|---|
| Automated tests (22: previous 17 plus 5 regression) | PASS |
| Electron sample, full Linux pipeline with icon check | PASS (local) |
| Windows EXE contains generated ICO | PASS for an unpacked EXE cross-packaged on Linux only |
| Android icon and signature checks on a minimal APK (aapt2/apksigner, Android 23); wrong logo rejected | PASS (local; not the F2A pipeline) |
| AAB signer detection (unsigned, signed) on a test JAR | PASS (local; not a real AAB) |
| Windows installer on a Windows runner | NOT VERIFIED |
| macOS Intel and Apple Silicon build, icon and architecture checks | NOT VERIFIED |
| Flutter, Capacitor, native Android APK/AAB builds | NOT VERIFIED |
| Release signing with secrets | NOT VERIFIED |
| Workflows on GitHub | NOT VERIFIED |
| React/Vite and F2A-itself Linux builds | NOT VERIFIED for v3 (passed with v2) |

Not production ready: run integration.yml and each build workflow on GitHub first.

Limitations: no Flutter desktop packaging; app does not start or track GitHub builds; no ZIP64; third-party actions, ImageMagick packages and sample dependencies are not fully pinned; npm audit findings not reviewed. macOS uses lipo, sips, hdiutil, plutil and ditto from the macOS runner image; Linux uses dpkg-deb.
