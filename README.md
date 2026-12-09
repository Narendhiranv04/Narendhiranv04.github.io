# Intelligence in Motion — Narendhiran's portfolio

A new scroll-driven portfolio on `feat/kinetic-robotics-portfolio`. A procedural ceramic manipulator introduces the research through perception, replanning, and action, then leads into real project media, publications, and experience. The visual direction takes inspiration from [Tenztan's cinematic portfolio](https://www.tenztan.in/), with an original robotics scene and layout.

## Preview

No build or dependency installation is required. From this directory:

```sh
python3 -m http.server 4173 --bind 127.0.0.1
```

Open **http://127.0.0.1:4173**. Use HTTP, since the scene uses JavaScript modules. GitHub Pages can serve this repository root directly. This branch does not change the production Pages source.

[Desktop preview](preview/desktop.jpg) · [Mobile preview](preview/mobile.jpg) · [Research](preview/research.jpg) · [Projects](preview/projects.jpg) · [Publications](preview/publications.jpg) · [About](preview/about.jpg)

## Content and maintenance

- `index.html`: all visible portfolio content, links, metadata, and semantic HTML. Content remains available without JavaScript.
- `styles.css`: responsive layouts, color and type, motion preferences, print styling.
- `script.js`: navigation, reveal effects, publication filters, video playback, scroll progress, and persistent motion controls.
- `robot-scene.js`: original Three.js geometry, lighting, scroll poses, and the final inverse-kinematics grasp. This is an illustrative scene, not an experiment or performance claim.
- `resume.html` and `cv_4.pdf`: a new browser-printable résumé and PDF prepared from the supplied December 9, 2026 ZIP. The layout is new; the supplied roles, dates, publications, project details, and achievements are retained.
- `assets/resume/`: the three original, unmodified LaTeX source files from the supplied ZIP.
- `assets/kinetic/`: newly sourced project media, original fallback illustration, icon, and social image. See [sources](assets/kinetic/SOURCES.md).
- `assets/vendor/`: pinned Three.js 0.170.0 and its MIT license. Fonts and runtime dependencies are local; visiting the portfolio makes no third-party runtime requests.

Publication status follows the supplied résumé: four under review (RSS 2027, ICRA 2027, AAMAS 2027, ICRA 2027), one accepted (Springer LNME 2025), and one preprint (arXiv 2025). An unprovided public URL is not invented for the rearrangement paper. The two international placements are labeled research internships; institutions are not presented as endorsements.

The old `content.js` is not loaded by this design. Older assets remain available to preserve the repository's source material.

## Interaction and accessibility

The page uses native scrolling and anchor links. The robot remains in a sticky scene during the opening narrative. Scrolling articulates the arm, changes the view, reveals the workspace, moves an obstacle, and completes a grasp. Mouse movement adds a small viewpoint offset. Rendering stops when the scene is outside the viewport or the document is hidden. Device pixel ratio is capped for mobile GPUs.

Reduced motion starts with a static illustration pose and disables reveal transitions. A persistent pause button freezes the current pose. Video plays only when requested. If WebGL is unavailable, an original SVG illustration appears and the rest of the page remains interactive. Publications use native keyboard-operable disclosure elements. All factual content is HTML, not canvas text.

## Verification

Browser checks live in `tests/check_portfolio.py`. They require Python Playwright only for development:

```sh
python3 -m venv /tmp/portfolio-qa
/tmp/portfolio-qa/bin/pip install playwright
/tmp/portfolio-qa/bin/playwright install chromium
/tmp/portfolio-qa/bin/python tests/check_portfolio.py
```

Run the preview server separately first. `PORTFOLIO_URL` can point to another server. To use an installed Chrome, set `CHROME_PATH` to its executable and skip browser installation.

Checks cover scroll-driven rendering, frozen motion, all publication filters, keyboard disclosure, demo playback, local images, anchor targets, PDF delivery, seven viewport sizes (320–1920 px), mobile menu and Escape, reduced motion, JavaScript disabled, and WebGL unavailable. Screenshots in `preview/` show the finished experience.

## Résumé PDF

`cv_4.pdf` is printed from `resume.html` using Chromium's print-to-PDF with CSS page size and background graphics enabled. The unmodified original LaTeX files are kept in `assets/resume/` for reproducing the owner's original document layout with a LaTeX installation.
