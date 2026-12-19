# THE LAST WARRIOR — Scene 01

A real-time, browser-based 3D cinematic built with Three.js. Scene 1 introduces the Ashen Kingdom: a lone warrior, a ruined citadel, a burning eclipse and drifting embers.

## Run locally
Open the repository with a local web server (ES modules are not supported reliably from `file://` URLs).

For example, with Python installed:
```bash
python -m http.server 8000
```
Then open `http://localhost:8000` in a modern browser.

## Publish with GitHub Pages
1. Open the repository's **Settings → Pages**.
2. Under **Build and deployment**, select **Deploy from a branch**.
3. Choose branch **main** and folder **/(root)**, then save.
4. Open the Pages URL shown by GitHub after deployment.

## Files
- `index.html` — cinematic layout and overlays.
- `src/style.css` — responsive title treatment and screen effects.
- `src/main.js` — procedural Three.js environment, warrior, lighting and camera animation.

No image or 3D model downloads are required. Three.js is loaded from jsDelivr, so the browser needs an internet connection.
