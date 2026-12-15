# Contributing

Thank you for helping! A few rules keep users' radios safe and respect the firmware author's rights.

1. **Never commit firmware binaries, archives or flash backups.** The author's archives are fetched and verified at build time (`npm run firmware`, into `public/firmware/`, ignored by Git) so that his permission stays revocable. Use `firmware-local/` for local tests.
2. **Never invent version numbers.** Use the author's date or description.
3. **Do not claim hardware compatibility** that has not been tested; record who tested what in `firmware/catalog.json`.
4. Only the maintainers move a release to `validated`, after a hardware test.
5. Keep the single source of truth: firmware facts live in `firmware/catalog.json` only.
6. Add a translation by copying `src/locales/en.json`; the test suite checks that every language has the same keys and placeholders.

`main` is protected: open a pull request; it can be merged once the `test` check passes.

Before opening a pull request:

```fish
npm ci
npm test
npm run build
```
