# Narendhiran Vijayakumar — portfolio

Branch `feat/kinetic-robotics-portfolio`. A sideways-scrolling one-page site. Vertical scrolling stays native everywhere. In the two horizontal sections (research and projects), the same scroll distance moves the panels sideways, then the page continues downward.

Sequence: intro + research (sideways) → publications (down) → projects (sideways) → path + contact (down).

## Preview

```sh
python3 -m http.server 4173 --bind 127.0.0.1
```

Open http://127.0.0.1:4173. No build step or dependencies. GitHub Pages can serve the repository root.

[Desktop](preview/desktop.jpg) · [Research](preview/research.jpg) · [Publications](preview/papers.jpg) · [Projects](preview/projects.jpg) · [About](preview/about.jpg) · [Mobile](preview/mobile.jpg)

## Files

- `index.html`: all content and links.
- `styles.css`: palette (paper `#eeeae1`, ink `#151515`, cobalt `#1a22ce` from the résumé), type (Archivo variable, condensed for headings; DM Mono for labels), and layouts.
- `script.js`: the scroll engine (pins each `.hscroll` section and maps scroll to `translateX`), nav anchors into horizontal tracks, keyboard focus handling, the publication preview, and the demo video.
- `resume.html`, `cv_4.pdf`: the résumé. The original LaTeX is in `assets/resume/`.
- `content.js` and older assets are not loaded by this design and are kept as source material.

## Behaviour

- Wide screens (≥900 × 560 px): horizontal sections are pinned. A meter in the bottom-right corner shows overall progress, and its arrow points → or ↓ depending on the current scroll direction.
- Small screens, or without JavaScript: horizontal sections become native swipe rows with scroll snapping. All content is plain HTML.
- Tabbing to a link in an off-screen panel scrolls that panel into view. Nav links jump to the right point inside a track.
- Reduced motion: no image easing, no video autoplay, and the timeline is drawn immediately.

## Checks

```sh
python3 -m venv /tmp/portfolio-qa
/tmp/portfolio-qa/bin/pip install playwright
/tmp/portfolio-qa/bin/playwright install chromium
/tmp/portfolio-qa/bin/python tests/check_portfolio.py
```

The checks cover 1:1 scroll-to-sideways mapping, direction and tone switching, nav anchors into tracks, keyboard focus, publication preview, video toggle, image loading, no page overflow at seven viewports (320–1920 px), swipe rows on small screens, and JavaScript disabled.
