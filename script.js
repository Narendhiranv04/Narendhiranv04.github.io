// Scroll engine: native vertical scrolling everywhere. Inside a `.hscroll`
// section the track is pinned and the same scroll distance moves it sideways.
(() => {
  const root = document.documentElement;
  const wide = matchMedia("(min-width: 900px) and (min-height: 560px)");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const tracks = [...document.querySelectorAll(".hscroll")].map((section) => ({
    section,
    pin: section.querySelector(".pin"),
    track: section.querySelector(".track"),
    panels: [...section.querySelectorAll(".panel")],
    distance: 0,
  }));
  const sections = [...document.querySelectorAll("main > section")];
  const fill = document.querySelector(".meter-fill");
  const navLinks = [...document.querySelectorAll('.bar nav a[href^="#"]')];
  const timeline = document.querySelector(".timeline");
  let pinned = false;
  let queued = false;
  // A pinned track only moves by transform; undo any native scroll from focus.
  for (const t of tracks) t.pin.addEventListener("scroll", () => pinned && (t.pin.scrollLeft = 0));

  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const top = (el) => el.getBoundingClientRect().top + scrollY;

  function layout() {
    pinned = wide.matches;
    root.classList.toggle("pinned", pinned);
    root.style.setProperty("--vh", `${innerHeight}px`);
    for (const t of tracks) {
      t.track.style.transform = "";
      t.pin.scrollLeft = 0;
      t.distance = pinned ? Math.max(0, t.track.scrollWidth - innerWidth) : 0;
      t.section.style.height = pinned ? `${t.distance + innerHeight}px` : "";
    }
    update();
  }

  function update() {
    queued = false;
    const y = scrollY;
    const mid = y + innerHeight / 2;
    let dir = "y";
    let current = sections[0];

    for (const t of tracks) {
      if (!pinned) continue;
      const start = top(t.section);
      const p = t.distance ? clamp((y - start) / t.distance) : 0;
      const x = p * t.distance;
      t.track.style.transform = `translate3d(${-x}px,0,0)`;
      if (y >= start && y <= start + t.distance) dir = "x";
      if (!still.matches) {
        for (const panel of t.panels) {
          const left = panel.offsetLeft - x;
          const enter = clamp(1 - left / innerWidth);
          panel.style.setProperty("--s", (1.08 - 0.08 * enter).toFixed(4));
        }
      }
    }

    for (const s of sections) if (top(s) <= mid) current = s;
    const tone = current.classList.contains("tone-blue")
      ? "blue"
      : current.classList.contains("tone-ink")
        ? "ink"
        : "paper";
    root.dataset.tone = tone;
    root.dataset.dir = dir;

    const max = root.scrollHeight - innerHeight;
    if (fill) fill.style.setProperty("--progress", max > 0 ? y / max : 0);

    if (timeline) {
      const r = timeline.getBoundingClientRect();
      const draw = still.matches ? 1 : clamp((innerHeight - r.top) / (innerHeight * 0.6));
      timeline.style.setProperty("--draw", draw.toFixed(3));
    }

    const active = current.id === "top" && tracks[0] && scrollY > top(tracks[0].section) + innerWidth * 0.5
      ? "research"
      : current.id;
    for (const a of navLinks) a.toggleAttribute("aria-current", a.hash === `#${active}`);
  }

  // Where the window must be scrolled to show `el`.
  function targetY(el) {
    const t = tracks.find((t) => t.section.contains(el) && t.section !== el);
    if (!pinned || !t) return top(el) - (el.matches("section") ? 0 : 80);
    const panel = el.closest(".panel") || el;
    const x = clamp(panel.offsetLeft - parseFloat(getComputedStyle(t.track).paddingLeft), 0, t.distance);
    return top(t.section) + x;
  }

  function go(el, smooth = true) {
    scrollTo({ top: targetY(el), behavior: smooth && !still.matches ? "smooth" : "auto" });
  }

  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.hash.length < 2) return;
    const el = document.getElementById(a.hash.slice(1));
    if (!el) return;
    e.preventDefault();
    go(el);
    history.replaceState(null, "", a.hash);
  });

  // Keyboard focus inside a pinned track: bring that panel into view.
  document.addEventListener("focusin", (e) => {
    const t = tracks.find((t) => t.section.contains(e.target));
    if (!pinned || !t) return;
    t.pin.scrollLeft = 0;
    const want = targetY(e.target);
    if (Math.abs(scrollY - want) > innerWidth * 0.4 || !inView(e.target)) go(e.target, false);
  });
  const inView = (el) => {
    const r = el.getBoundingClientRect();
    return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight;
  };

  addEventListener("scroll", () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(update);
    }
  }, { passive: true });
  addEventListener("resize", layout);
  wide.addEventListener("change", layout);
  addEventListener("load", () => {
    layout();
    if (location.hash.length > 1) {
      const el = document.getElementById(location.hash.slice(1));
      if (el) go(el, false);
    }
  });
  layout();

  // Publication preview follows the hovered or focused row.
  const preview = document.querySelector(".preview");
  const previewImg = preview?.querySelector("img");
  for (const li of document.querySelectorAll(".paper-list li")) {
    const show = () => {
      const src = li.dataset.thumb;
      preview.classList.toggle("empty", !src);
      if (src) previewImg.src = src;
    };
    li.addEventListener("mouseenter", show);
    li.addEventListener("focusin", show);
  }

  // Videos play while visible (unless reduced motion). The research demo has a toggle.
  const demo = document.getElementById("robust-video");
  const toggle = document.querySelector(".video-toggle");
  let userPaused = still.matches;
  const sync = () => {
    toggle.textContent = demo.paused ? "Play" : "Pause";
    toggle.setAttribute("aria-pressed", String(!demo.paused));
  };
  demo.addEventListener("play", sync);
  demo.addEventListener("pause", sync);
  toggle.addEventListener("click", () => {
    userPaused = !demo.paused;
    if (demo.paused) demo.play().catch(() => {});
    else demo.pause();
  });
  const watcher = new IntersectionObserver((entries) => {
    for (const { target: v, isIntersecting } of entries) {
      const hold = v === demo ? userPaused : still.matches;
      if (isIntersecting && !hold) v.play().catch(() => {});
      else if (!isIntersecting) v.pause();
    }
  }, { threshold: 0.35 });
  document.querySelectorAll("video.autoplay").forEach((v) => watcher.observe(v));

  // Front page name: sized to fill its tile; letters thin out near the cursor.
  const tile = document.querySelector(".t-name");
  const name = tile.querySelector(".name");
  const chars = [];
  for (const line of name.querySelectorAll(".line")) {
    const text = line.textContent;
    line.textContent = "";
    line.setAttribute("aria-hidden", "true");
    for (const c of text) {
      const span = document.createElement("span");
      span.className = "ch";
      span.textContent = c;
      line.append(span);
      chars.push(span);
    }
  }
  function fitName() {
    name.style.setProperty("--fs", "100px");
    const widest = Math.max(...[...name.querySelectorAll(".line")].map((l) => l.scrollWidth));
    const cs = getComputedStyle(tile);
    const innerW = tile.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    let fs = (100 * innerW) / widest;
    if (pinned) {
      const tag = tile.querySelector(".tag");
      const innerH = tile.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - tag.offsetHeight - 12;
      fs = Math.min(fs, innerH / (2 * 0.8));
    }
    name.style.setProperty("--fs", `${Math.floor(fs * 0.99)}px`);
  }
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  let centers = [];
  let pointer = null;
  let pending = false;
  function paint() {
    pending = false;
    const reach = parseFloat(getComputedStyle(name).fontSize) * 0.9;
    chars.forEach((c, i) => {
      if (!pointer) return c.style.removeProperty("--w");
      const [x, y] = centers[i];
      const d = Math.hypot(pointer.x - x, (pointer.y - y) * 1.4) / reach;
      c.style.setProperty("--w", Math.round(800 - 600 * Math.exp(-d * d)));
    });
  }
  const measure = () =>
    (centers = chars.map((c) => {
      const r = c.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    }));
  tile.addEventListener("pointerenter", measure);
  addEventListener("scroll", () => (centers = []), { passive: true });
  tile.addEventListener("pointermove", (e) => {
    if (!fine.matches || still.matches) return;
    if (!centers.length) measure();
    pointer = { x: e.clientX, y: e.clientY };
    if (!pending) (pending = true), requestAnimationFrame(paint);
  });
  tile.addEventListener("pointerleave", () => {
    pointer = null;
    paint();
  });
  addEventListener("resize", fitName);
  wide.addEventListener("change", fitName);
  document.fonts.ready.then(() => {
    fitName();
    layout();
  });
  fitName();
})();
