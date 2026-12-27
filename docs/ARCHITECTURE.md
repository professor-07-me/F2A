# Architecture

| Path | Role |
| --- | --- |
| `main.js` | Electron main process: window, IPC handlers, logo resizing |
| `preload.js` | The `window.f2a` bridge |
| `index.html`, `renderer.js` | User interface |
| `src/core.js` | ZIP reader, root and logo detection, ICO writer |
| `src/build.js` | React/Vite to NSIS installer pipeline |
| `src/db.js` | SQLite build history |
| `src/env.js` | Installed-tool detection |
| `src/catalog.js` | Technology catalog and support status |
| `test/` | Node test runner suites |
| `assets/logo.png` | Application logo |

Flow: the renderer calls the preload bridge, the main process reads the ZIP in memory, and only an installer build writes project files to disk.
