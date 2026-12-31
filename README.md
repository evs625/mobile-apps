# Mobile Apps Repository

A build-free repository for small, modern HTML applications that work on phones and can be published directly with GitHub Pages.

## Repository model

- `index.html` — catalog of available applications and usage instructions.
- `apps/<app-name>/` — one self-contained application per folder.
- `tests/` — dependency-free unit tests for reusable application logic.
- `.github/workflows/deploy-pages.yml` — GitHub Pages deployment workflow.
- `docs/PROJECT_CONVENTIONS.md` — rules for creating future applications.
- `CHATGPT_PROJECT_INSTRUCTIONS.md` — reusable instructions for this ChatGPT project.

## Included applications

- [Media Catalog](./apps/media-catalog/) — browse a private JSON catalog by scene, source, date or duration. Open a local file or use the [Drive setup guide](./apps/media-catalog/setup.html). Sign in through a regular browser or installed PWA. The optional device copy includes previews, metadata and public browser configuration. The service worker caches only the interface.

  For catalog producers, run `python tools/media-catalog/preview.py VIDEO` in a private working directory with FFmpeg, ffprobe, Pillow and NumPy installed. Merge the JSON output with entry metadata matching `apps/media-catalog/catalog.js`. Never commit generated catalogs or previews.

- [Calculator](./apps/calculator/) — responsive, keyboard-accessible, installable PWA with offline support.
- [Classic Solitaire](./apps/solitaire/) — phone-first Klondike Solitaire with configurable draw/redeal/undo rules, drag or tap controls, scoring, local statistics, resume, and offline support.
- [Particle System Lab](./apps/particle-system/) — configurable WebGL2 particle simulation with deterministic presets, persistent settings, and offline support.
- [CatChum Mobile](./apps/catchum-mobile/) — landscape terminal-style maze game with calibrated tilt, touch, and keyboard controls, alternating two-player mode, local high scores, and offline support.

- [Morlet Wavelet 3D](./apps/morlet-wavelet/) — rotating, interactive complex Morlet wavelet with Gaussian envelope, projected waveforms, touch controls, and installable offline PWA support.

## Ways to use an app

The repository publishes live web applications. The following are launch methods for the same code, not separate application versions:

1. **Regular browser page** — no installation; browser controls remain visible.
2. **Installed PWA** — launcher icon, standalone window, automatic web updates, and offline use after the first successful load.
3. **Lightweight web wrapper** — load the same GitHub Pages URL in Native Alpha or a similar wrapper to remove the normal browser interface without maintaining a separate APK.

## Android wrapper experiment

The earlier native Android WebView prototype remains under `android/calculator-wrapper/` for possible future investigation. It is currently archived and unsupported after an on-device startup crash was reported. No APK is built or published by this repository.

## Run locally

Because service workers require HTTP rather than `file://`, run a local static server from the repository root:

```bash
python3 -m http.server 8000
```

Then open:

```text
http://localhost:8000/
```

## Run tests

Node.js 20 or newer is recommended.

```bash
npm test
```

No package installation is required.

## Publish with GitHub Pages

1. Create a GitHub repository and upload this repository's contents.
2. In GitHub, open **Settings → Pages**.
3. Under **Build and deployment**, select **GitHub Actions**.
4. Push to the `main` branch. The included workflow deploys the complete static site.

The catalog will be available at the repository's GitHub Pages URL, and every app will have its own shareable sub-URL.
