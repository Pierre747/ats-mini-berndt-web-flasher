# Security policy

## Reporting a problem

Please report security issues privately through GitHub's "Report a vulnerability" (Security tab) rather than in a public issue.

## Scope and design choices

- The site is static, except one small serverless function that keeps an anonymous count of verified installs (no personal data). No database of users, no tracking, no third-party scripts or CDNs. A strict Content-Security-Policy is injected at build time.
- Firmware files chosen by the user are opened in the browser and never uploaded. The author's archives served by the site are downloaded at build time and deployed only if their size and SHA-256 match the catalogue.
- Personal flash backups are created locally and must never be committed. `.gitignore` excludes `*.bin`, `*.zip`, `backups/` and `firmware-local/`.
- Archives are processed defensively (size and entry limits, no path traversal, only the expected binary is decompressed).
- Images are only written at 0x0 after structural checks and an explicit confirmation; the write is verified with MD5.

## Integrity limits

Berndt's website currently serves pages and archives over plain HTTP. A SHA-256 hash recorded by this project detects later changes to a file, but it does not prove that the file was authored by Berndt. Releases become "Validated" only after a manual hardware test. The deployed site serves the author's archives with his permission; they are downloaded during the build and deployed only if their size and SHA-256 match the catalogue, and they are never stored in this repository.
