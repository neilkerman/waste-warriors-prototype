# Waste Warrior: Clean Freetown (Prototype)

This is a **vanilla HTML/CSS/JS** prototype of the game described in the PDF.

## ✅ Quick start (no installs)

1. Open `index.html`.
2. **Note:** Offline caching (service worker) does **not** run from `file://` due to browser security. The game still works.

## ✅ Run on GitHub (works by just opening the repo URL)

To make it playable directly from your GitHub repo link, enable **GitHub Pages**:

1. Push these files to your repo root:
   - `index.html`, `styles.css`, `app.js`, `sw.js`, `.nojekyll`
2. Go to **Repo → Settings → Pages**
3. Under **Build and deployment**:
   - **Source:** Deploy from a branch
   - **Branch:** `main` (or `master`) and **/ (root)**
4. Save. GitHub will give you a Pages URL. Open that URL to play.

> Viewing `index.html` inside GitHub’s file viewer will only show source code. You need GitHub Pages to actually run it.

## ✅ Local dev server (Fastify)

If you prefer running it via a small server:

```bash
npm init -y
npm i fastify @fastify/static
node server.js
```

Then open: `http://localhost:3000`

## Editing game content

Open `app.js` and edit the `BLOCKS` array:
- Quiz questions
- Scenarios
- Sorting items
- True/False packs
- Boss rules / rewards
