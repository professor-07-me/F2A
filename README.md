# F2A 0.5.0

A desktop app that inspects a project ZIP, plus GitHub Actions pipelines that build the project.

| Project | Windows / Linux / macOS | Android |
|---|---|---|
| Electron | Pipeline provided | No |
| React + Vite | Pipeline provided | Only with Capacitor |
| Capacitor | No | Pipeline provided |
| Flutter | Not implemented | Pipeline provided |
| Native Android | No | Pipeline provided |

"Pipeline provided" does not mean it has passed on a runner. See [FINAL-DELIVERY-REPORT.md](FINAL-DELIVERY-REPORT.md) for what was actually verified. This is not yet production ready.

## The app
`npm ci`, then `npm start` (Node 22.13 or later). It detects projects, shows compatibility and logos, saves a Windows icon, checks your tools and keeps build history. Its **local** installer build works only on Windows for React/Vite. It does not start or track GitHub builds.

Building runs the project's own code without a sandbox, so only build code you trust.

## GitHub builds
See [docs/BUILDING.md](docs/BUILDING.md) for project selection, outputs, signing and limits.

## Tests
`npm test`
