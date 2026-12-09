# Narendhiran Vijayakumar — portfolio

Branch `feat/kinetic-robotics-portfolio`. A sideways-scrolling one-page site. Vertical scrolling stays native everywhere. In the two horizontal sections (research and projects), the same scroll distance moves the panels sideways, then the page continues downward.

Sequence: front page + research (sideways) → publications (down) → projects (sideways) → path + contact (down).

The front page is a set of navigation tiles: name, About (portrait), contact, Research (the four architecture figures), Projects (photos) and Collaborations (each institution and the work done there, linking to that panel). The name is sized to fill its tile. On a mouse, letters thin out near the cursor (a variable-font weight effect, off for reduced motion and touch).

Research panels show each paper's architecture figure at its natural aspect ratio, so nothing is cropped or zoomed, with the details in a row below. Figures are rendered from the paper PDFs; see [assets/figures/SOURCES.md](assets/figures/SOURCES.md).

## Preview

```sh
python3 -m http.server 4173 --bind 127.0.0.1
```

Open http://127.0.0.1:4173. No build step or dependencies. GitHub Pages can serve the repository root.

[Desktop](preview/desktop.jpg) · [Research](preview/research.jpg) · [Publications](preview/papers.jpg) · [Projects](preview/projects.jpg) · [About](preview/about.jpg) · [Mobile](preview/mobile.jpg)

## Files

- `index.html`: all content and links.
- `styles.css`: palette (bone `#f4f2ee`, ink `#141613`, deep forest `#1f3a2e`, sage `#dfe7d6`, lime `#d4f36b` as a small accent on dark), type (Archivo variable, condensed for headings; DM Mono for labels), and layouts.
- `script.js`: the scroll engine (pins each `.hscroll` section and maps scroll to `translateX`), nav anchors into horizontal tracks, keyboard focus handling, the publication preview, and the research clips (autoplay while visible, each with a Play/Pause toggle).
- `resume.html`, `cv_4.pdf`: the résumé. The original LaTeX is in `assets/resume/`.
- `content.js` and older assets are not loaded by this design and are kept as source material.

## Behaviour

- Wide screens (≥900 × 560 px): horizontal sections are pinned. The top bar is solid and takes the colour of the current section. A meter in the bar shows overall progress, and its arrow points → or ↓ for the current scroll direction.
- Small screens: the front page and research stack vertically, and projects become a swipe row. Without JavaScript, both tracks are native swipe rows. All content is plain HTML.
- Tabbing to a link in an off-screen panel scrolls that panel into view. Nav links jump to the right point inside a track.
- Reduced motion: no image easing, no video autoplay, and the timeline is drawn immediately.

## Checks

```sh
python3 -m venv /tmp/portfolio-qa
/tmp/portfolio-qa/bin/pip install playwright
/tmp/portfolio-qa/bin/playwright install chromium
/tmp/portfolio-qa/bin/python tests/check_portfolio.py
```

The checks cover the name fitting its tile, the letter hover, tile jumps into the track, research figures shown at their natural aspect ratio, 1:1 scroll-to-sideways mapping, direction and tone switching, nav anchors into tracks, keyboard focus, collaboration links, publication preview, video toggles, image loading, no page overflow at seven viewports (320–1920 px), swipe rows on small screens, and JavaScript disabled.
