# Narendhiran Vijayakumar · Kinetic Studio

[Opening grid](preview/desktop.jpg) · [Portrait](preview/portrait.jpg) · [Projects folder](preview/folder.jpg) · [Phone](preview/mobile.jpg)

This branch, `feat/kinetic-studio`, extends the six-tile site at `1f35cb2`. It can be served from the repository root on GitHub Pages. There is no build step.

## Run locally

```sh
python3 -m http.server 4173 --bind 127.0.0.1
```

Open [the local portfolio](http://127.0.0.1:4173). The arm loads its ES module and compressed geometry over HTTP.

## Interactions

- Move across the name to vary the individual letters. Hover over the portrait to sample the photo as type. Hover over the folder to spread out the photos.
- The gripper lifts a cube on entry. Move inside Research to steer the arm. The opening scroll folds the tiles away and reveals the first [research clip](preview/research.jpg).
- Use the wheel, trackpad or left and right arrows to move across the studies. Each clip has playback, seeking and fullscreen controls. Select a diagram to enlarge it.
- Hover or focus a [paper](preview/papers.jpg) to change the preview. The [project cards](preview/projects.jpg) link to code, papers and files. The [timeline](preview/about.jpg) leads to contact details.
- Interface sound starts off. The desktop toggle enables short synthesised Web Audio tones.
- Small screens and reduced motion use native horizontal galleries. Reduced motion also disables autoplay and the animated transitions. A rendered image covers missing WebGL support. Without JavaScript, links, swipe rows, figures and native video controls remain available.

## Files

- `index.html` holds the content and links. `styles.css` controls the responsive grid, typography and artwork.
- `script.js` manages the scroll sequence, direct navigation, video controls, diagrams, portrait, signature and optional sound.
- `arm.js` loads the Panda model, solves the gripper pose and renders on demand. See [model credits](assets/panda/NOTICE.md).
- [Figures and simulation clips](assets/figures/SOURCES.md) and [portfolio assets](assets/kinetic/SOURCES.md) have separate source notes. The supplied résumé sources remain in `assets/resume/`. The CV link opens `cv_4.pdf`.

## Checks

```sh
python3 -m venv /tmp/portfolio-qa
/tmp/portfolio-qa/bin/pip install playwright
/tmp/portfolio-qa/bin/playwright install chromium
/tmp/portfolio-qa/bin/python tests/check_portfolio.py
```

Set `CHROME_PATH` to use a local Chrome executable and `OFFLINE_FILE` to exercise a separately packaged HTML preview with the network disabled. The normal test launches its own loopback server and checks interactions, eight viewports and fallbacks.
