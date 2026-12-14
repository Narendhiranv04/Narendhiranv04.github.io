(() => {
  const $ = (s, el = document) => el.querySelector(s),
    all = (s, el = document) => [...el.querySelectorAll(s)];
  const root = document.documentElement,
    wide = matchMedia("(min-width:900px) and (min-height:560px)"),
    still = matchMedia("(prefers-reduced-motion:reduce)");
  const clamp = (x, max = 1) => Math.min(max, Math.max(0, x));
  const step = (x, start = 0, end = 1) => {
    const a = clamp((x - start) / (end - start));
    return a * a * (3 - 2 * a);
  };
  const lerp = (a, b, f) => a + (b - a) * f;
  const hero = $(".hero"),
    research = $(".t-research"),
    tiles = all(".tile:not(.t-research)"),
    reel = $(".reel"),
    works = all(".work"),
    stepper = $(".stepper"),
    projects = $("#projects"),
    papers = $("#papers");
  const [main, side] = all(".hscroll").map((el) => ({
    el,
    pin: $(".pin", el),
    track: $(".track", el),
  }));
  const getTop = (el) => el.getBoundingClientRect().top + scrollY;
  const motion = () => (still.matches ? "instant" : "smooth");
  let pinned = false,
    queued = false,
    active = -1,
    intro = 0,
    arm,
    box;
  import("./arm.js")
    .then((m) => m.mount($(".stage"), resonance.cue))
    .then((fn) => {
      arm = fn;
      schedule();
    })
    .catch(() => console.info("Using the static Panda render."));
  // The first section opens in place. Only the four studies move sideways.
  function layout() {
    pinned = wide.matches && !still.matches;
    root.classList.toggle("pinned", pinned);
    root.style.setProperty("--vh", innerHeight + "px");
    for (const t of [main, side]) {
      t.track.style.transform = "";
      t.el.style.height = "";
      t.start = getTop(t.el);
      t.lead = t === main && pinned ? Math.round(innerHeight * 0.78) : 0;
      t.width = Math.max(0, t.track.scrollWidth - innerWidth);
      t.travel = pinned
        ? Math.round(
            Math.min(t.width * 0.79, innerHeight * (t === main ? 2.3 : 1.22)),
          )
        : 0;
      if (pinned) {
        t.pin.scrollLeft = 0;
        t.el.style.height = t.travel + t.lead + innerHeight + "px";
      }
    }
    const frame = $(".cinema");
    box = {
      move: frame.offsetTop - research.offsetTop,
      pan: -research.offsetLeft,
      sx: frame.offsetWidth / research.offsetWidth,
      sy: frame.offsetHeight / research.offsetHeight,
      ratio: frame.offsetWidth / frame.offsetHeight,
    };
    if (pinned) mapStops();
    update();
  }
  function unfold(q) {
    const u = step(q, 0.04, 0.63);
    hero.style.visibility = q >= 1 ? "hidden" : "";
    hero.style.pointerEvents = q > 0.55 ? "none" : "";
    for (const [i, tile] of tiles.entries()) {
      const f = step(q, 0.014 * i, 0.33 + 0.026 * i);
      const lift = i < 3 ? -1 : 1;
      tile.style.opacity = 1 - step(f, 0.34, 0.96);
      tile.style.transform = f
        ? `translate3d(${-f * (i < 3 ? 39 : 4)}%,${lift * (i < 3 ? 12 : 80) * f}%,${-390 * f}px) rotateX(${-lift * 31 * f}deg) rotateY(${18 * f}deg)`
        : "";
    }
    const sx = lerp(1, box.sx, u),
      sy = lerp(1, box.sy, u);
    research.style.transform = q
      ? `translate3d(${box.pan * u}px,${box.move * u}px,0) scale(${sx},${sy})`
      : "";
    for (const label of all(".t-foot,.scroll-tip", research))
      label.style.opacity = 1 - step(q, 0.035, 0.24);
    research.style.opacity = 1 - step(q, arm ? 0.9 : 0.56, 1);
    hero.style.setProperty("--depart", step(q, 0, 0.47));
    $(".inspect").style.visibility = q > 0.18 ? "hidden" : "";
    intro = q;
    const pose =
      pinned || still.matches
        ? q
        : step(scrollY, 0, research.offsetTop + research.offsetHeight / 2);
    arm?.(pose, q, sx / sy, box.ratio);
  }
  function counter(i) {
    if (active === i) return;
    if (active >= 0 && scrollY > main.lead && !cutting)
      resonance.cue("study", i);
    active = i;
    $(".count").textContent = "0" + (i + 1) + " / 0" + works.length;
    $(".prev").disabled = i === 0;
    $(".next").disabled = i === works.length - 1;
  }
  const panels = works.map((work) => ({
    movie: $(".cinema", work),
    info: $(".work-info", work),
    video: $("video", work),
    strip: $(".filmstrip", work),
  }));
  // The full film stays in the player. Skimming the contact sheet uses
  // a single 24-frame atlas and never seeks until the visitor presses.
  for (const { movie, video, strip } of panels) {
    if (!strip) continue;
    const lens = $(".film-lens", strip),
      source = $("img", strip);
    lens.prepend(source.cloneNode());
    const time = $("span", lens);
    strip.hidden = false;
    let last = -1;
    function follow() {
      const fraction = video.duration ? video.currentTime / video.duration : 0;
      strip.style.setProperty("--played", fraction * 100 + "%");
    }
    function sample(e) {
      const rect = strip.getBoundingClientRect();
      const u = clamp((e.clientX - rect.left) / rect.width);
      const k = Math.min(23, Math.floor(24 * u));
      const seconds = Math.floor((video.duration || 0) * u);
      lens.style.setProperty("--seek", u * 100 + "%");
      lens.style.setProperty("--frame", k);
      time.textContent =
        Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
      if (last !== k) resonance.cue("tick", k);
      last = k;
      if (strip.hasPointerCapture(e.pointerId)) seekTo(video, u);
    }
    strip.onpointerdown = (e) => {
      if (e.button !== 0) return;
      strip.setPointerCapture(e.pointerId);
      sample(e);
    };
    strip.onpointermove = sample;
    strip.onpointerleave = () => {
      last = -1;
    };
    for (const type of ["timeupdate", "seeking", "loadedmetadata"])
      video.addEventListener(type, follow);
    new ResizeObserver(() => {
      strip.style.setProperty(
        "--below",
        movie.offsetTop + movie.offsetHeight + "px",
      );
      strip.style.setProperty("--room", movie.offsetTop + "px");
      strip.style.setProperty("--film-width", movie.offsetWidth + "px");
      strip.classList.toggle("tight", movie.offsetTop < 47);
    }).observe(movie);
  }

  function update() {
    queued = false;
    const y = scrollY;
    for (const t of [main, side]) {
      t.x = t.travel ? clamp((y - t.start - t.lead) / t.travel) * t.width : 0;
      if (pinned) t.track.style.transform = "translate3d(" + -t.x + "px,0,0)";
    }
    const q = pinned ? clamp(y / main.lead) : 0;
    unfold(q);
    const index =
      (pinned ? main.x : reel.scrollLeft) /
      Math.max(1, works[1].offsetLeft - works[0].offsetLeft);
    counter(clamp(Math.round(index), works.length - 1));
    const show = pinned ? step(q, 0.38, 0.85) : 1;
    stepper.style.opacity = show;
    stepper.style.visibility = show < 0.1 ? "hidden" : "";
    for (const [i, node] of works.entries()) {
      const d = still.matches
        ? 0
        : Math.max(-1, Math.min(1, i - index)) * (pinned ? 1 : 0.52);
      const { movie, info, video, strip } = panels[i];
      const visible = !pinned || i !== 0 || q > 0.38;
      node.style.opacity = visible ? "" : "0";
      node.style.pointerEvents = visible ? "" : "none";
      // Counter the travel of the outer track so the films share a single
      // screen. A scanning edge wipes between them in either direction.
      const offset = pinned
        ? main.x - (node.offsetLeft - works[0].offsetLeft)
        : 0;
      const phase = Math.abs(d);
      movie.style.opacity =
        i === 0 && pinned ? step(q, arm ? 0.86 : 0.56, arm ? 0.97 : 0.86) : 1;
      movie.style.transform = pinned ? `translate3d(${offset}px,0,0)` : "";
      movie.style.clipPath =
        pinned && phase > 0.0001
          ? `inset(0 ${d < 0 ? phase * 100 : 0}% 0 ${d > 0 ? phase * 100 : 0}%)`
          : "";
      movie.style.setProperty("--scan-x", (d > 0 ? d : 1 + d) * 100 + "%");
      movie.style.setProperty(
        "--scan-alpha",
        pinned ? step(phase, 0, 0.09) * (1 - step(phase, 0.91, 1)) : 0,
      );
      movie.style.setProperty("--magnification", 1 + phase * 0.14);
      if (strip) {
        strip.style.transform = pinned
          ? `translate3d(${offset * 0.92}px,${phase * 14}px,0)`
          : "";
        strip.style.opacity = pinned
          ? step(q, 0.8, 0.99) * (1 - step(phase, 0.06, 0.47))
          : 1;
        strip.style.pointerEvents =
          pinned && (q < 0.93 || phase > 0.45) ? "none" : "";
      }
      const lift = (1 - show) * 24 + d * 26;
      info.style.opacity =
        (i === 0 ? show : 1) * (pinned ? 1 - step(phase, 0.23, 0.5) : 1);
      info.style.transform = pinned
        ? `translate3d(${offset}px,${lift}%,0) perspective(1400px) rotateX(${d * -48}deg) scale(${1 - phase * 0.12})`
        : "";
      if (pinned && (phase > 0.51 || q < 0.46))
        info.style.pointerEvents = "none";
      else info.style.pointerEvents = "";
      for (const [j, part] of [...info.children].entries()) {
        const t = pinned
          ? 1 -
            step(
              i === 0 ? q : 1 - Math.abs(d),
              0.29 + 0.078 * j,
              0.65 + 0.085 * j,
            )
          : 0;
        part.style.transform = t
          ? `translateY(${t * 44}px) rotateX(${t * 56}deg)`
          : "";
        part.style.opacity = pinned ? 1 - t : 1;
      }

      if (video)
        controlVideo(
          video,
          visible && (!pinned || q > 0.979) && Math.abs(index - i) < 0.55,
        );
    }
    const entering = step(
      (innerHeight - papers.getBoundingClientRect().top) / innerHeight,
      0.08,
      0.82,
    );
    papers.style.setProperty("--entry", still.matches ? 1 : entering);
    const rise = step(
      (innerHeight - projects.getBoundingClientRect().top) / innerHeight,
      0,
      0.96,
    );
    for (const [i, card] of all(".card", projects).entries()) {
      const x = card.offsetLeft - side.x + card.offsetWidth / 2;
      const d = pinned ? clamp(x / innerWidth, 1.45) - 0.5 : 0;
      const v = pinned ? 1 - step(rise, i * 0.08, 0.8 + i * 0.045) : 0;
      const pos = pinned ? d : (x - side.pin.scrollLeft) / innerWidth - 0.5;
      card.style.setProperty(
        "--drift",
        still.matches ? 0 : Math.max(-1, Math.min(1, pos)),
      );
      card.style.transform = pinned
        ? "perspective(1600px) translateY(" +
          (d * d * 8 + v * 30) +
          "%) rotateY(" +
          -25 * d +
          "deg) rotateZ(" +
          (d * 7 + v * 9) +
          "deg) scale(" +
          (1 - 0.105 * Math.abs(d)) +
          ")"
        : "";
      card.style.setProperty(
        "--path",
        still.matches ? 1 : step(rise, 0.18, 0.9),
      );
      for (const [j, leg] of all(
        ".gait-art > g:last-child > g",
        card,
      ).entries()) {
        leg.style.setProperty(
          "--leg",
          still.matches ? 1 : step(rise, 0.05 + 0.14 * j, 0.39 + 0.14 * j),
        );
      }
    }
    const timeline = $(".timeline");
    $(".itinerary").style.setProperty(
      "--draw",
      still.matches
        ? 1
        : clamp(
            (innerHeight - timeline.getBoundingClientRect().top) /
              (innerHeight * 0.58),
          ),
    );
    const current =
      getTop($("#about")) - y < innerHeight * 0.5
        ? "about"
        : side.start - y < innerHeight * 0.5
          ? "projects"
          : papers.getBoundingClientRect().top < innerHeight * 0.5
            ? "papers"
            : pinned
              ? q > 0.49
                ? "research"
                : ""
              : reel.getBoundingClientRect().top < innerHeight * 0.55
                ? "research"
                : "";
    for (const a of all(".bar nav a")) {
      if (a.hash === "#" + current) {
        if (!a.hasAttribute("aria-current"))
          a.setAttribute("aria-current", "location");
      } else a.removeAttribute("aria-current");
    }
    projectProgress();
    resonance.travel(
      y,
      index,
      q,
      pinned ? side.x : side.pin.scrollLeft,
      current,
      cutting,
    );
    orbit.scroll(
      clamp(y / Math.max(1, root.scrollHeight - innerHeight)),
      index,
      q,
      pinned,
    );
    $(".meter-fill").style.setProperty(
      "--progress",
      clamp(y / Math.max(1, root.scrollHeight - innerHeight)),
    );
  }
  function schedule() {
    if (!queued) {
      queued = true;
      requestAnimationFrame(update);
    }
  }
  function destination(el) {
    const t = el.closest("#projects")
      ? side
      : el.closest(".work")
        ? main
        : null;
    if (!t) return el === hero ? 0 : getTop(el);
    if (!pinned) return getTop(t === main ? reel : projects);
    const panel = el.closest(".panel");
    const distance = panel
      ? panel.offsetLeft - parseFloat(getComputedStyle(t.track).paddingLeft)
      : 0;
    return t.start + t.lead + t.travel * clamp(distance / (t.width || 1));
  }
  // A single physical scroll coordinate for the camera and both tracks.
  // Keep the final lines of tall sections reachable on short displays.
  let stops = [],
    flight,
    gesture,
    frame,
    releaseTimer;
  function mapStops() {
    const end = root.scrollHeight - innerHeight;
    const anchors = [
      0,
      ...works.map(destination),
      getTop(papers),
      side.start - innerHeight,
      ...all(".panel", side.track).map(destination),
      side.start + side.travel,
      getTop($("#about")),
      end,
    ];
    stops = [...new Set(anchors.map((y) => Math.round(clamp(y, end))))].sort(
      (a, b) => a - b,
    );
  }
  const nearest = (y) =>
    stops.reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a));

  // Keep touch swipes native. Only button-driven moves temporarily release
  // the browser's snap points, so each intermediate frame can be painted.
  let mobileTrack, swipeFrame;
  function panTrack(view, left, behavior) {
    const start = view.scrollLeft;
    if (behavior !== "smooth" || Math.abs(start - left) < 2) {
      view.scrollTo({ left, behavior: "instant" });
      return;
    }
    mobileTrack = view;
    view.style.scrollSnapType = "none";
    const begin = performance.now();
    const duration = 740 + 340 * clamp(Math.abs(start - left) / innerWidth);
    function move(ms) {
      const f = clamp((ms - begin) / duration);
      view.scrollLeft = lerp(start, left, step(f));
      if (f < 1) swipeFrame = requestAnimationFrame(move);
      else {
        view.style.scrollSnapType = "";
        mobileTrack = null;
        resonance.cue("dock");
      }
    }
    swipeFrame = requestAnimationFrame(move);
  }

  function stopDolly() {
    if (mobileTrack) {
      cancelAnimationFrame(swipeFrame);
      mobileTrack.style.scrollSnapType = "";
      mobileTrack = null;
    }
    clearTimeout(releaseTimer);
    cancelAnimationFrame(frame);
    flight = gesture = null;
  }
  for (const type of ["touchstart", "keydown", "pointerdown", "hashchange"])
    addEventListener(
      type,
      (e) => {
        if (
          e.target.closest?.(".sound") ||
          (type === "keydown" &&
            ["Shift", "Control", "Meta", "Alt"].includes(e.key))
        )
          return;
        stopDolly();
      },
      { passive: true, capture: true },
    );
  // Listen on the window only. Loading a clip also emits a resize event.
  addEventListener("resize", stopDolly);
  still.addEventListener("change", stopDolly);

  // Hermite interpolation carries velocity through a change of destination.
  // Cap the slope to prevent overshooting a stop on short reversals.
  function glide(y, preview = false) {
    const target = Math.round(clamp(y, root.scrollHeight - innerHeight));
    const start = scrollY,
      delta = target - start;
    const speed = flight?.speed || 0;
    cancelAnimationFrame(frame);
    flight = null;
    if (Math.abs(delta) < 1) return;
    const dolly = Math.min(start, target) < main.lead - 1;
    const span = Math.abs(delta) / innerHeight;
    const duration = preview
      ? 440
      : dolly
        ? 850 + 1580 * Math.sqrt(clamp(span / 0.78))
        : 680 + 730 * Math.sqrt(clamp(span, 1.6));
    const slope = clamp((speed * duration) / delta, 2.35);
    const camera = dolly && !preview && !slope && span > 0.38;
    const begin = performance.now();
    flight = { target, speed };
    function move(ms) {
      const t = clamp((ms - begin) / duration);
      // Spend more of the dolly at constant speed, so the projection on
      // the cube is readable even at the centre of the move.
      const ramp = Math.min(t, 1 - t);
      const f = camera
        ? ramp < 0.18
          ? (t < 0.5 ? 0 : 1) +
            (Math.sign(0.5 - t) * ramp * ramp) / (0.36 * 0.82)
          : (t - 0.09) / 0.82
        : t * t * (3 - 2 * t) + slope * t * (1 - t) ** 2;
      flight.speed =
        (delta / duration) *
        (camera
          ? clamp(ramp / 0.18) / 0.82
          : 6 * t * (1 - t) + slope * (1 - t) * (1 - 3 * t));
      scrollTo({ top: start + delta * f, behavior: "instant" });
      if (t < 1) frame = requestAnimationFrame(move);
      else {
        flight = null;
        if (!preview) resonance.cue("dock");
      }
    }
    frame = requestAnimationFrame(move);
  }

  // A nudge reveals a little of the neighbouring scene. A deliberate wheel
  // stroke or accumulated trackpad movement releases it into the next stop.
  // Decaying trackpad tails never queue extra pages.
  function wheel(e) {
    if (!pinned && mobileTrack) stopDolly();
    if (!pinned || e.ctrlKey || e.metaKey || $("dialog[open]") || !e.cancelable)
      return;
    const horizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY);
    const lane = [main, side].find(
      (t) =>
        scrollY >= t.start - 1 && scrollY <= t.start + t.lead + t.travel + 1,
    );
    if (horizontal && !lane) return;
    const amount =
      (horizontal ? e.deltaX : e.deltaY) *
      (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1);
    if (!amount) return;
    e.preventDefault();
    if (cutting) return;
    const now = performance.now(),
      dir = Math.sign(amount);
    if (gesture && gesture.dir !== dir && Math.abs(amount) < 3) return;
    if (
      !gesture ||
      gesture.dir !== dir ||
      now - gesture.time > 175 ||
      (gesture.released && now - gesture.begin > 580 && Math.abs(amount) >= 28)
    ) {
      const from = nearest(scrollY);
      const adj = stops[stops.indexOf(from) + dir];
      const to = dir * (from - scrollY) > 3 ? from : adj;
      if (flight?.target === to) return;
      if (
        to == null ||
        (horizontal &&
          (to < lane.start - 1 ||
            to > lane.start + lane.lead + lane.travel + 1))
      )
        return;
      gesture = { begin: now, dir, from, to, distance: 0, released: false };
    }
    const g = gesture;
    g.time = now;
    if (g.released) return;
    clearTimeout(releaseTimer);
    g.distance += Math.abs(amount);
    const threshold = Math.min(
      56,
      Math.max(28, Math.abs(g.to - g.from) * 0.22),
    );
    if (g.distance >= threshold) {
      g.released = true;
      glide(g.to);
    } else {
      glide(
        scrollY +
          dir * Math.min(0.16 * Math.abs(g.to - g.from), g.distance * 1.5),
        true,
      );
      releaseTimer = setTimeout(() => {
        gesture = null;
        glide(nearest(scrollY));
      }, 175);
    }
  }
  addEventListener("wheel", wheel, { passive: false });

  function go(el, behavior = motion()) {
    stopDolly();
    const target = destination(el);
    if (pinned && behavior === "smooth") {
      glide(target);
      return;
    }
    if (!pinned) {
      const panel = el.closest(".panel");
      const view = el.closest(".work")
        ? reel
        : el.closest("#projects")
          ? side.pin
          : null;
      if (view) {
        const left = panel
          ? panel.getBoundingClientRect().left -
            view.getBoundingClientRect().left +
            view.scrollLeft -
            parseFloat(
              getComputedStyle(view === reel ? reel : side.track).paddingLeft,
            )
          : 0;
        panTrack(view, left, behavior);
      }
    }
    scrollTo({ top: target, behavior });
  }
  // Adjacent destinations share a continuous camera move.
  // Cross-section jumps change the underlying layout during the iris closure.
  let cutting = false;
  function navigate(el, event) {
    stopDolly();
    orbit.hidePhoto();
    const distance = Math.abs(destination(el) - scrollY);
    if (
      still.matches ||
      distance < innerHeight * 1.35 ||
      event.target.closest(".study-links")
    ) {
      go(el);
      return;
    }
    cutting = true;
    orbit.aperture(
      el,
      { x: event.clientX, y: event.clientY },
      () => {
        go(el, "instant");
        update();
      },
      () => {
        cutting = false;
      },
    );
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a?.hash || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (cutting) {
      e.preventDefault();
      return;
    }
    const el = document.getElementById(a.hash.slice(1));
    if (!el) return;
    e.preventDefault();
    history.pushState(null, "", a.hash);
    if (e.detail === 0) {
      go(el, "instant");
      update();
      el.tabIndex = -1;
      el.focus({ preventScroll: true });
    } else navigate(el, e);
  });
  function restore() {
    const el = document.getElementById(location.hash.slice(1));
    if (el) go(el, "instant");
  }
  addEventListener("hashchange", restore);
  document.addEventListener("focusin", (e) => {
    const el = e.target;
    if (!el.closest(".panel")) return;
    const r = el.getBoundingClientRect();
    if (!el.matches(":focus-visible") && r.left < innerWidth && r.right > 0)
      return;
    if (
      (pinned && el.closest(".work") && intro < 1) ||
      r.left < 0 ||
      r.right > innerWidth ||
      r.bottom > innerHeight ||
      r.top < $(".bar").offsetHeight
    )
      go(el.closest(".panel"), "instant");
  });
  // A continuous scroll coordinate drives the slider, keyboard and mouse drag.
  // Only capture a mouse gesture after it clearly moves horizontally.
  const slider = $(".project-controls input"),
    [previousProject, nextProject] = all(".project-controls button");
  function projectProgress() {
    const max = pinned
      ? side.width
      : side.pin.scrollWidth - side.pin.clientWidth;
    const offset = pinned ? side.x : side.pin.scrollLeft;
    const ratio = max ? clamp(offset / max) : 0;
    slider.value = Math.round(ratio * 1000);
    orbit.dial(ratio);
    slider.style.setProperty("--at", ratio * 100 + "%");
    slider.setAttribute("aria-valuetext", Math.round(ratio * 100) + "%");
    previousProject.disabled = ratio < 0.002;
    nextProject.disabled = ratio > 0.998;
  }
  function slide(to, behavior) {
    if (pinned) {
      stopDolly();
      const target = side.start + clamp(to) * side.travel;
      if (behavior === "smooth") glide(target);
      else scrollTo({ top: target, behavior });
    } else {
      stopDolly();
      panTrack(
        side.pin,
        clamp(to) * (side.pin.scrollWidth - side.pin.clientWidth),
        behavior,
      );
    }
  }
  function skipProject(dir) {
    const cards = all(".panel", side.track);
    const max = pinned
      ? side.width
      : side.pin.scrollWidth - side.pin.clientWidth;
    const x = pinned ? side.x : side.pin.scrollLeft;
    const stops = cards.map((node) =>
      Math.min(max, node.offsetLeft - cards[0].offsetLeft),
    );
    stops.push(max);
    const next =
      dir > 0
        ? stops.find((stop) => stop > x + 3)
        : stops.reverse().find((stop) => stop < x - 3);
    if (next !== undefined) slide(next / max, motion());
  }
  slider.oninput = () => slide(slider.value / 1000, "instant");
  slider.onchange = () => {
    if (pinned) glide(nearest(scrollY));
  };
  previousProject.onclick = () => skipProject(-1);
  nextProject.onclick = () => skipProject(1);
  side.pin.addEventListener("scroll", schedule, { passive: true });
  for (const t of [main, side]) {
    let grip = null,
      suppress = false;
    t.track.addEventListener("dragstart", (e) => {
      if (pinned && e.target.closest(".card,.cinema,.club")) e.preventDefault();
    });
    t.track.addEventListener("pointerdown", (e) => {
      if (
        !pinned ||
        e.pointerType !== "mouse" ||
        e.button !== 0 ||
        e.target.closest("button,input,.transport,.filmstrip")
      )
        return;
      suppress = false;
      if (!e.target.closest(".card,.cinema,.club")) return;
      grip = { x: e.clientX, y: e.clientY, offset: t.x, id: e.pointerId };
    });
    t.track.addEventListener("pointermove", (e) => {
      if (!grip || grip.id !== e.pointerId) return;
      if (e.buttons !== 1) {
        grip = null;
        return;
      }
      const dx = grip.x - e.clientX;
      if (!suppress) {
        if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(grip.y - e.clientY))
          return;
        t.track.setPointerCapture(e.pointerId);
        t.track.classList.add("dragging");
        suppress = true;
      }
      const fraction = clamp((grip.offset + dx * 1.34) / t.width);
      scrollTo({
        top: t.start + t.lead + t.travel * fraction,
        behavior: "instant",
      });
    });
    const end = (e) => {
      if (!grip || e.pointerId !== grip.id) return;
      const delta = grip.x - e.clientX;
      const first = Math.round((grip.offset / main.width) * (works.length - 1));
      grip = null;
      t.track.classList.remove("dragging");
      if (!suppress) return;
      if (t === main)
        go(
          works[
            clamp(
              first + (Math.abs(delta) > 65 ? Math.sign(delta) : 0),
              works.length - 1,
            )
          ],
        );
      else glide(nearest(scrollY));
      setTimeout(() => (suppress = false), 40);
    };
    t.track.addEventListener("pointerup", end);
    t.track.addEventListener("pointercancel", end);
    t.track.addEventListener("pointerleave", () => {
      if (!suppress) grip = null;
    });
    t.track.addEventListener(
      "click",
      (e) => {
        if (!suppress) return;
        e.stopPropagation();
        e.preventDefault();
      },
      true,
    );
  }

  function advance(dir) {
    const next = active + dir;
    if (next < 0) go(hero);
    else if (next >= works.length) go(papers);
    else go(works[next]);
  }
  $(".prev").onclick = () => advance(-1);
  $(".next").onclick = () => advance(1);
  document.addEventListener("keydown", (e) => {
    if (
      !["ArrowLeft", "ArrowRight"].includes(e.key) ||
      e.target.matches("input,video") ||
      e.altKey ||
      e.metaKey ||
      e.ctrlKey ||
      $("dialog[open]")
    )
      return;
    const d = e.key === "ArrowLeft" ? -1 : 1;
    if (pinned && scrollY < main.lead * 0.5) {
      e.preventDefault();
      if (d > 0) go(works[0]);
    } else if (
      $(".reel").contains(e.target) ||
      stepper.contains(e.target) ||
      (pinned && scrollY <= main.lead + main.travel + 1)
    ) {
      e.preventDefault();
      advance(d);
    } else if (
      getTop(projects) - scrollY < innerHeight * 0.5 &&
      projects.getBoundingClientRect().bottom > innerHeight * 0.5
    ) {
      e.preventDefault();
      skipProject(d);
    }
  });
  addEventListener("scroll", schedule, { passive: true });
  reel.addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", layout);
  still.addEventListener("change", layout);
  addEventListener("load", () => {
    layout();
    restore();
  });

  // Clips pause when either their study or the window leaves view.
  const clips = new Map();
  // Some static servers ignore byte ranges. Chrome then reports a zero
  // seekable interval even when the whole clip is buffered. In that case
  // switch to a local blob on first seek, coalescing drag events while loading.
  async function seekTo(video, fraction) {
    const clip = clips.get(video);
    clip.fraction = fraction;
    if (clip.loading) return;
    if (video.duration && video.seekable.length && video.seekable.end(0) > 0) {
      video.currentTime = video.duration * fraction;
      return;
    }
    clip.loading = true;
    try {
      const response = await fetch(video.currentSrc || $("source", video).src);
      if (!response.ok) throw new Error("Video unavailable");
      const blob = await response.blob();
      const resume = !video.paused;
      const url = URL.createObjectURL(blob);
      video.addEventListener(
        "loadedmetadata",
        () => {
          clip.loading = false;
          video.currentTime = video.duration * clip.fraction;
          if (resume && clip.inPanel && clip.visible && !document.hidden)
            video.play().catch(() => {});
        },
        { once: true },
      );
      video.src = url;
      video.load();
    } catch {
      clip.loading = false;
      if (video.duration) video.currentTime = video.duration * clip.fraction;
    }
  }
  function controlVideo(video, inPanel) {
    const clip = clips.get(video);
    if (!clip) return;
    clip.inPanel = inPanel;
    const onScreen = inPanel && clip.visible && !document.hidden;
    const play = onScreen && !clip.held && !still.matches;
    if (play === clip.auto && (onScreen || video.paused)) return;
    clip.auto = play;
    if (play) video.play().catch(() => {});
    else if (!inPanel || !clip.visible || document.hidden || still.matches)
      video.pause();
  }
  for (const video of all(".autoplay")) {
    const clip = { held: false, inPanel: false, visible: false },
      frame = video.parentElement,
      btn = $(".video-toggle", frame),
      slider = $("input", frame);
    clips.set(video, clip);
    video.controls = false;
    const sync = () => {
      btn.textContent = video.paused ? "Play" : "Pause";
      btn.setAttribute("aria-pressed", String(!video.paused));
    };
    video.onpause = video.onplay = sync;
    video.onclick = btn.onclick = () => {
      clip.held = !video.paused;
      if (clip.held) video.pause();
      else video.play().catch(() => {});
    };
    slider.oninput = () => seekTo(video, slider.value / 1000);
    video.ontimeupdate = () => {
      if (video.duration)
        slider.value = (video.currentTime * 1000) / video.duration;
    };
    $(".full", frame).onclick = async () => {
      video.controls = true;
      try {
        if (video.requestFullscreen) await video.requestFullscreen();
        else video.webkitEnterFullscreen();
      } catch {
        video.controls = false;
        window.open(video.currentSrc, "_blank", "noopener");
      }
    };
    video.onfullscreenchange = () =>
      (video.controls = !!document.fullscreenElement);
    video.addEventListener(
      "webkitendfullscreen",
      () => (video.controls = false),
    );
    new IntersectionObserver(
      (entries) => {
        clip.visible = entries.at(-1).intersectionRatio >= 0.4;
        controlVideo(video, clip.inPanel);
      },
      { threshold: [0, 0.4] },
    ).observe(video);
  }
  document.addEventListener("visibilitychange", update);
  const preview = $(".preview"),
    image = $("img", preview);
  for (const li of all(".paper-list li")) {
    li.onpointerenter = li.onfocusin = () => {
      if (image.getAttribute("src") === li.dataset.thumb) return;
      resonance.cue("paper");
      if (!still.matches) {
        const sheet = image.cloneNode();
        sheet.alt = "";
        sheet.style.cssText = "position:absolute;inset:0;z-index:2";
        preview.append(sheet);
        sheet.animate(
          [
            {
              transform: "perspective(1100px) rotateY(0deg)",
              transformOrigin: "left",
            },
            {
              transform: "perspective(1100px) rotateY(-67deg)",
              transformOrigin: "left",
              offset: 0.68,
            },
            {
              transform: "perspective(1100px) rotateY(-97deg)",
              transformOrigin: "left",
              opacity: 0,
            },
          ],
          { duration: 920, easing: "cubic-bezier(.29,.65,.21,1)" },
        ).onfinish = () => sheet.remove();
      }
      image.src = li.dataset.thumb;
      preview.href = li.dataset.thumb.replace("-sm.", ".");
      preview.setAttribute(
        "aria-label",
        "Enlarge " + $(".p-title", li).textContent,
      );
    };
  }
  // Reprint the portrait as a field of type in a travelling circular aperture.
  // Sample it once per size. Only the mask moves while the pointer is over it.
  const portrait = $(".t-img"),
    photo = $("img", portrait);
  let plate;
  function printPortrait() {
    if (plate || !photo.naturalWidth || still.matches) return;
    const scale = 2,
      w = portrait.clientWidth,
      h = portrait.clientHeight;
    const canvas = document.createElement("canvas"),
      ctx = canvas.getContext("2d");
    canvas.width = w * scale;
    canvas.height = h * scale;
    ctx.scale(scale, scale);
    const size = Math.max(w, h);
    ctx.drawImage(photo, (w - size) * 0.5, (h - size) * 0.37, size, size);
    const pixel = ctx.getImageData(0, 0, w * scale, h * scale).data;
    ctx.fillStyle = "#131613";
    ctx.fillRect(0, 0, w, h);
    const cell = Math.max(4, w / 77),
      glyphs = " ·+-=oxNV#@";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold " + cell * 1.35 + "px monospace";
    for (let y = cell / 2; y < h; y += cell)
      for (let x = cell / 2; x < w; x += cell) {
        const i =
          (Math.floor(y * scale) * w * scale + Math.floor(x * scale)) * 4;
        const intensity =
          (pixel[i] * 0.35 + pixel[i + 1] * 0.55 + pixel[i + 2] * 0.1) / 255;
        ctx.fillStyle = intensity > 0.74 ? "#f5f9cc" : "#c1f948";
        ctx.fillText(
          glyphs[Math.round(Math.sqrt(intensity) * (glyphs.length - 1))],
          x,
          y,
        );
      }
    plate = canvas;
    portrait.append(canvas);
  }
  const portraitTile = $(".t-about");
  portraitTile.addEventListener("pointermove", (e) => {
    if (still.matches || e.pointerType !== "mouse") return;
    printPortrait();
    if (!plate) return;
    const r = portrait.getBoundingClientRect();
    portrait.style.setProperty("--mx", e.clientX - r.left + "px");
    portrait.style.setProperty("--my", e.clientY - r.top + "px");
  });
  new ResizeObserver(() => {
    plate?.remove();
    plate = null;
  }).observe(portrait);

  // Draw Naren's signature in his original stroke order.
  function sign(el) {
    if (!window.SIGNATURE_REVEAL_PATHS || still.matches || el.childElementCount)
      return;
    resonance.cue("pen");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "355 126 2401 894");
    el.append(svg);
    for (const { d, delay, duration } of window.SIGNATURE_REVEAL_PATHS) {
      const line = document.createElementNS(svg.namespaceURI, "path");
      line.setAttribute("d", d);
      line.setAttribute("pathLength", 1);
      svg.append(line);
      line.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
        duration: duration * 580,
        delay: delay * 580,
        fill: "both",
      });
    }
    setTimeout(() => svg.remove(), 1540);
  }
  const pen = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) sign(e.target);
  });
  for (const mark of all(".signature")) {
    pen.observe(mark);
    mark.onpointerenter = () => sign(mark);
  }
  for (const link of all(".chips a,.bar nav a")) {
    const frame = document.createElement("span"),
      inner = document.createElement("span");
    frame.className = "roll";
    inner.textContent = link.textContent;
    frame.append(inner);
    link.replaceChildren(frame);
  }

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
    const widest = Math.max(
      ...[...name.querySelectorAll(".line")].map((l) => l.scrollWidth),
    );
    const cs = getComputedStyle(tile);
    const innerW =
      tile.clientWidth -
      parseFloat(cs.paddingLeft) -
      parseFloat(cs.paddingRight);
    let fs = (100 * innerW) / widest;
    if (wide.matches) {
      const tag = tile.querySelector(".byline");
      const innerH =
        tile.clientHeight -
        parseFloat(cs.paddingTop) -
        parseFloat(cs.paddingBottom) -
        tag.offsetHeight -
        12;
      fs = Math.min(fs, innerH / (2 * 0.8));
    }
    name.style.setProperty("--fs", `${Math.floor(fs * 0.99)}px`);
    orbit.fit();
  }
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  let centers = [];
  let pointer = null;
  let pending = false;
  function paint() {
    pending = false;
    const reach = parseFloat(getComputedStyle(name).fontSize) * 0.9;
    chars.forEach((c, i) => {
      if (!pointer) {
        c.style.removeProperty("--w");
        c.style.color = "";
        c.style.transform = "";
        return;
      }
      if (!centers[i]) return;
      const [x, y] = centers[i];
      const d = Math.hypot(pointer.x - x, (pointer.y - y) * 1.4) / reach;
      const intensity = Math.exp(-d * d);
      c.style.setProperty("--w", Math.round(800 - 580 * intensity));
      c.style.transform =
        "translateY(" +
        -10 * intensity +
        "%) rotateX(" +
        intensity * 19 +
        "deg)";
      c.style.color = intensity > 0.57 ? "var(--lime)" : "";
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
    if (!pending) ((pending = true), requestAnimationFrame(paint));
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
  layout();
  if (!still.matches && !location.hash) {
    const entrances = [];
    for (const [i, el] of all(".tile").entries()) {
      const left = i === 3 ? 1 : -1;
      entrances.push(
        el.animate(
          [
            {
              transform: `perspective(1300px) translate3d(${left * 4}%,${i > 3 ? 70 : 5}%,-90px) rotateY(${left * 9}deg)`,
              opacity: 0,
            },
            { opacity: 1, offset: 0.42 },
            { transform: "none", opacity: 1 },
          ],
          {
            duration: 1470,
            delay: [0, 115, 300, 0, 445, 490][i],
            easing: "cubic-bezier(.25,.72,.18,1)",
            fill: "backwards",
          },
        ),
      );
    }
    addEventListener(
      "scroll",
      () => entrances.forEach((animation) => animation.cancel()),
      { once: true, passive: true },
    );
    for (const [i, ch] of chars.entries()) {
      ch.animate(
        [
          { transform: "translateY(58%) rotateX(-95deg)", opacity: 0 },
          { transform: "none", opacity: 1 },
        ],
        {
          duration: 1050,
          delay: 210 + i * 36,
          easing: "cubic-bezier(.25,.72,.16,1)",
          fill: "backwards",
        },
      );
    }
  }
})();
