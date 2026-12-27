# Contributing

No license has been selected yet, so ask the owner before contributing code.

1. Use Node.js 22.13 or later and Python 3.
2. Run `npm ci`, then `npm test`.
3. Add or update tests for behaviour you change. Do not remove or weaken tests to make them pass.
4. State what you tested on real Windows and what was only simulated.
5. Commit `package-lock.json` with any dependency change.
6. Do not commit secrets, `node_modules/` or build output.
7. After changing tracked files, regenerate `SHA256SUMS.txt` (Git Bash or Linux):

```
git ls-files -z | grep -zv '^SHA256SUMS.txt$' | xargs -0 sha256sum > SHA256SUMS.txt
```
