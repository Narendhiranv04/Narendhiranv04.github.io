# Narendhiran Vijayakumar · Robotics portfolio

[Desktop](preview/desktop.jpg) · [Mobile](preview/mobile.jpg) · [Inspection lens](preview/scan.jpg) · [Parts](preview/parts.jpg) · [Points](preview/points.jpg)

This is the `feat/blueprint-portfolio` branch, based on `feat/kinetic-robotics-portfolio`. It serves plain HTML, CSS, JavaScript and local assets from the repository root. No build step is required.

## Preview locally

```sh
python3 -m http.server 4173 --bind 127.0.0.1
```

Open [localhost](http://127.0.0.1:4173/). Serve the source through HTTP so the browser can load ES modules and the compressed arm geometry.

## Explore

- Drag the Panda or focus it and press the arrow keys. Home restores the angle. Switch between Solid, Parts and Points. Hover in Solid to inspect the surface samples.
- Choose a thumbnail to jump to a [research demo](preview/research.jpg). The three clips have playback, seeking and fullscreen controls. Open a diagram to inspect it at full size.
- Hover or focus a [paper](preview/papers.jpg) to change the figure. The [projects](preview/projects.jpg) link directly to their source material. The [timeline](preview/about.jpg) links back to related work.
- The two galleries move horizontally with page scroll when they fit a wide viewport. The rulers, arrow buttons and keyboard also navigate. Smaller screens and reduced motion use native horizontal scrolling. Reduced motion disables autoplay and scroll effects.
- The static arm illustration remains available without WebGL. Without JavaScript, native video controls and HTML links remain usable.

## Sources

`index.html` holds content and links. `styles.css` defines layout and typography. `script.js` manages navigation, galleries, diagrams and media. `panda.js` renders the arm on demand.

See [model and renderer credits](assets/panda/NOTICE.md), [paper figures and research clips](assets/figures/SOURCES.md) and [other assets](assets/kinetic/SOURCES.md). The supplied résumé source is in `assets/resume/`. The printable versions are `cv_4.pdf` and `resume.html`.

## Browser checks

```sh
python3 -m venv /tmp/portfolio-qa
/tmp/portfolio-qa/bin/pip install playwright
/tmp/portfolio-qa/bin/playwright install chromium
/tmp/portfolio-qa/bin/python tests/check_portfolio.py
```

Set `CHROME_PATH` to use an installed Chrome executable. The checks cover robot views, keyboard navigation, gallery movement, videos, figures, internal links, eight viewport sizes, reduced motion, disabled JavaScript and unavailable model data.
