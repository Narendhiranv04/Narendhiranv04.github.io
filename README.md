# Narendhiran Vijayakumar · Kinetic Parallax

[Opening scene](preview/desktop.jpg) · [Portrait](preview/portrait.jpg) · [Projects folder](preview/folder.jpg) · [Phone](preview/mobile.jpg)

The `feat/kinetic-parallax` branch builds on Kinetic Resonance at `7fae343`. It can be served from the repository root on GitHub Pages. There is no build step.

## Run locally

```sh
python3 -m http.server 4173 --bind 127.0.0.1
```

Open [the local portfolio](http://127.0.0.1:4173). The arm loads its ES module and compressed geometry over HTTP.

## Interactions

- Use the [visual index](preview/index.jpg) in the top bar or press Ctrl/⌘ K to jump to one of twelve destinations. Escape returns to the current view.
- Move across the name to vary the individual letters. Hover over the portrait to sample the photo as type. Hover over the folder to spread out the photos. Hover or focus a [collaboration](preview/collaboration.jpg) to see its project.
- The gripper lifts a cube on entry. Move inside Research to steer the arm. The readout tracks the cube centre in millimetres relative to the model base. Choose [Explode](preview/exploded.jpg) to separate the rendered links and see the connecting axes. Assemble or scroll forward on desktop to close them. On wide screens, scroll to [follow the cube](preview/approach.jpg) into the first [research clip](preview/research.jpg). Scroll back to reverse the camera move.
- Choose a thumbnail, drag a film or use the wheel, trackpad or arrow keys to move across studies. The [filmstrip](preview/scrub.jpg) shows 24 frames of the corresponding demo. Skim to preview a moment, then click or drag to seek. Compact windows keep the native range control when there is too little room for the filmstrip. Each clip has playback, seeking and fullscreen controls. Open a diagram and click a detail to zoom in. Escape closes the viewer.
- Hover or focus a [paper](preview/papers.jpg) to change the preview. Drag the slider to skim the [project cards](preview/projects.jpg). Move across a project photo to reveal its technical drawing. The cards link to code, papers and files. The [timeline](preview/about.jpg) leads to contact details.
- Use the five bars next to CV to enable sound on desktop or phone. The motor follows the gripper, the shutter clicks shut, and the paper stack rustles. The bars show the live signal. Sound starts off on every load.
- On wide screens a small wheel movement previews the neighbouring stop, then settles back. A stronger flick advances one stage. Reverse direction during a move to turn back. The [iris](preview/iris.jpg) covers long jumps.
- Small screens and reduced motion use native horizontal galleries. Reduced motion also disables autoplay and the animated transitions. A rendered image covers missing WebGL support. Without JavaScript, links, swipe rows, figures and native video controls remain available.

## Files

- `index.html` holds the content and links. `styles.css` controls the responsive grid, typography and artwork.
- `script.js` manages the scroll sequence, direct navigation, video controls, portrait, signature and scroll destinations.
- `resonance.js` synthesises the sound effects from oscillators and filtered noise. The audio graph starts on demand.
- `motion.js` draws the animated trajectories, aperture transitions and timeline. It also handles the visual index, figure viewer, collaboration previews, section transitions and project dial.
- `arm.js` loads the Panda model, solves the gripper pose, animates the exploded view and renders on demand. See [model credits](assets/panda/NOTICE.md).
- [Figures and simulation clips](assets/figures/SOURCES.md) and [portfolio assets](assets/kinetic/SOURCES.md) have separate source notes. The supplied résumé sources remain in `assets/resume/`. The CV link opens `cv_4.pdf`.

## Checks

```sh
python3 -m venv /tmp/portfolio-qa
/tmp/portfolio-qa/bin/pip install playwright
/tmp/portfolio-qa/bin/playwright install chromium
/tmp/portfolio-qa/bin/python tests/check_portfolio.py
```

Set `CHROME_PATH` to use a local Chrome executable and `OFFLINE_FILE` to exercise a separately packaged HTML preview with the network disabled. The normal test launches its own loopback server and checks interactions, eight viewports, wheel and trackpad input, simulated phone swipes, audio gating and fallbacks.
