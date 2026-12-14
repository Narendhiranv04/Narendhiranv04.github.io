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
    .then((m) => m.mount($(".stage")))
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
      sx: frame.offsetWidth / research.offsetWidth,
      sy: frame.offsetHeight / research.offsetHeight,
      ratio: frame.offsetWidth / frame.offsetHeight,
    };
    update();
  }
  function unfold(q) {
    const u = step(q, 0.015, 0.52);
    hero.style.visibility = q >= 1 ? "hidden" : "";
    hero.style.pointerEvents = q > 0.55 ? "none" : "";
    for (const [i, tile] of tiles.entries()) {
      const f = step(q, 0.026 * i, 0.41 + 0.036 * i);
      const lift = i < 3 ? -1 : 1;
      tile.style.opacity = 1 - step(f, 0.34, 0.96);
      tile.style.transform = f
        ? `translate3d(${(i + 1) * 3 * f}%,${lift * 24 * f}%,${-390 * f}px) rotateX(${-lift * 65 * f}deg) rotateY(${-30 * f}deg)`
        : "";
    }
    const sx = lerp(1, box.sx, u),
      sy = lerp(1, box.sy, u);
    research.style.transform = q
      ? `translateY(${box.move * u}px) scale(${sx},${sy})`
      : "";
    for (const label of all(".t-foot,.scroll-tip", research))
      label.style.opacity = 1 - step(q, 0.035, 0.24);
    research.style.opacity = 1 - step(q, arm ? 0.9 : 0.56, 1);
    intro = q;
    const pose =
      pinned || still.matches
        ? q
        : step(scrollY, 0, research.offsetTop + research.offsetHeight / 2);
    arm?.(pose, q, sx / sy, box.ratio);
  }
  function counter(i) {
    if (active === i) return;
    if (active >= 0 && scrollY > main.lead) tone(445 + i * 60, 0.055);
    active = i;
    $(".count").textContent = "0" + (i + 1) + " / 0" + works.length;
    $(".prev").disabled = i === 0;
    $(".next").disabled = i === works.length - 1;
  }
  const panels = works.map((work) => ({
    movie: $(".cinema", work),
    info: $(".work-info", work),
    video: $("video", work),
  }));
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
      const { movie, info, video } = panels[i];
      const visible = !pinned || i !== 0 || q > 0.38;
      node.style.opacity = visible ? "" : "0";
      node.style.pointerEvents = visible ? "" : "none";
      movie.style.opacity = i === 0 && pinned ? step(q, 0.56, 0.86) : 1;
      movie.style.transform = d
        ? "perspective(1700px) rotateY(" +
          -24 * d +
          "deg) scale(" +
          (1 - 0.13 * Math.abs(d)) +
          ")"
        : "";
      info.style.opacity = i === 0 ? show : 1;
      info.style.transform = "translateY(" + ((1 - show) * 24 + d * 10) + "%)";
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
  // Give the camera time to travel through the grip on a deliberate jump.
  // Manual scrolling always takes over from the current pose.
  let dolly = 0;
  function stopDolly() {
    if (dolly) cancelAnimationFrame(dolly);
    dolly = 0;
  }
  for (const type of [
    "wheel",
    "touchstart",
    "keydown",
    "pointerdown",
    "resize",
  ])
    addEventListener(type, stopDolly, { passive: true, capture: true });
  still.addEventListener("change", stopDolly);
  function go(el, behavior = motion()) {
    stopDolly();
    const target = destination(el);
    if (
      pinned &&
      behavior === "smooth" &&
      scrollY <= main.lead &&
      target <= main.lead &&
      Math.abs(scrollY - target) > 60
    ) {
      const start = scrollY,
        begin = performance.now();
      const duration = 520 + (830 * Math.abs(target - start)) / main.lead;
      function move(ms) {
        const f = clamp((ms - begin) / duration);
        const t = f - Math.sin(2 * Math.PI * f) * 0.1;
        scrollTo({ top: lerp(start, target, t), behavior: "instant" });
        dolly = f < 1 ? requestAnimationFrame(move) : 0;
      }
      dolly = requestAnimationFrame(move);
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
        view.scrollTo({ left, behavior });
      }
    }
    scrollTo({ top: target, behavior });
  }
  // Adjacent destinations share a continuous camera move.
  // Cross-section jumps change the underlying layout during the iris closure.
  let cutting = false;
  function navigate(el, event) {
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
    orbit.aperture(el, { x: event.clientX, y: event.clientY }, () => {
      go(el, "instant");
      update();
      cutting = false;
    });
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
  for (const t of [main, side])
    t.pin.addEventListener(
      "wheel",
      (e) => {
        if (!pinned || e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY))
          return;
        if (scrollY < t.start - 1 || scrollY > t.start + t.lead + t.travel + 1)
          return;
        e.preventDefault();
        scrollBy({
          top:
            (e.deltaX * (t.lead + t.travel)) /
            (t.width + innerWidth * (t === main ? 1 : 0)),
          behavior: "instant",
        });
      },
      { passive: false },
    );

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
    slider.style.setProperty("--at", ratio * 100 + "%");
    slider.setAttribute("aria-valuetext", Math.round(ratio * 100) + "%");
    previousProject.disabled = ratio < 0.002;
    nextProject.disabled = ratio > 0.998;
  }
  function slide(to, behavior) {
    if (pinned)
      scrollTo({ top: side.start + clamp(to) * side.travel, behavior });
    else
      side.pin.scrollTo({
        left: clamp(to) * (side.pin.scrollWidth - side.pin.clientWidth),
        behavior,
      });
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
        e.target.closest("button,input,.transport")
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
      $("dialog").open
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
      if (pinned)
        scrollBy({
          top: (d * $(".card").offsetWidth * side.travel) / side.width,
          behavior: motion(),
        });
      else
        side.pin.scrollBy({
          left: d * $(".card").offsetWidth,
          behavior: motion(),
        });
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
    slider.oninput = () => {
      if (video.duration)
        video.currentTime = (video.duration * slider.value) / 1000;
    };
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
          { duration: 520, easing: "cubic-bezier(.2,.75,.2,1)" },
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

  // Only settle after wheel input in this gallery. Scrollbar dragging and
  // deliberate timeline scrubbing remain continuous.
  let settleTimer,
    lastWheel = 0,
    wheelDirection = 0;
  addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey || !pinned || $("dialog").open) return;
      lastWheel = performance.now();
      wheelDirection = Math.sign(
        Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY,
      );
    },
    { passive: true },
  );
  addEventListener(
    "scroll",
    () => {
      clearTimeout(settleTimer);
      if (!wheelDirection || !pinned || performance.now() - lastWheel > 450)
        return;
      settleTimer = setTimeout(() => {
        const d = wheelDirection;
        wheelDirection = 0;
        if (
          !pinned ||
          scrollY <= 0 ||
          scrollY >= main.lead + main.travel ||
          cutting
        )
          return;
        const pos =
          scrollY < main.lead
            ? scrollY / main.lead
            : 1 + ((scrollY - main.lead) / main.travel) * (works.length - 1);
        const ahead = d > 0 ? Math.ceil(pos - 0.045) : Math.floor(pos + 0.045);
        const target =
          d > 0
            ? Math.max(ahead, Math.round(pos))
            : Math.min(ahead, Math.round(pos));
        if (target >= 0 && target <= works.length)
          go(target ? works[target - 1] : hero);
      }, 190);
    },
    { passive: true },
  );
  document.addEventListener(
    "pointerdown",
    () => {
      wheelDirection = 0;
      clearTimeout(settleTimer);
    },
    { passive: true },
  );

  // Draw Naren's signature in his original stroke order.
  function sign(el) {
    if (!window.SIGNATURE_REVEAL_PATHS || still.matches || el.childElementCount)
      return;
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

  // Synthesised clicks stay off until explicitly enabled.
  let audio;
  const sound = $(".sound");
  function tone(hz, length = 0.085) {
    if (
      !audio ||
      audio.state !== "running" ||
      sound.getAttribute("aria-pressed") !== "true"
    )
      return;
    const osc = audio.createOscillator(),
      gain = audio.createGain(),
      t = audio.currentTime;
    osc.frequency.setValueAtTime(hz, t);
    osc.frequency.exponentialRampToValueAtTime(0.65 * hz, t + length);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.045, t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(t + length + 0.005);
  }
  sound.onclick = () => {
    const on = sound.getAttribute("aria-pressed") !== "true";
    if (on) {
      audio ??= new AudioContext();
      audio.resume().then(() => tone(760, 0.16));
    }
    sound.setAttribute("aria-pressed", String(on));
    $("span", sound).textContent = on ? "Sound on" : "Sound off";
  };
  for (const [i, a] of all("a,button").entries())
    a.addEventListener("pointerenter", () => tone(300 + (i % 7) * 52, 0.055));
  document.addEventListener("click", () => tone(480, 0.11));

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
      const left = [-1, 1, 1, -1, 1, 1][i];
      entrances.push(
        el.animate(
          [
            {
              transform: `perspective(1300px) translate3d(${-left * 22}%,${i > 2 ? -20 : 20}%,-400px) rotateY(${left * 69}deg) rotateX(${i > 2 ? -14 : 14}deg)`,
              opacity: 0,
            },
            { opacity: 1, offset: 0.42 },
            { transform: "none", opacity: 1 },
          ],
          {
            duration: 910,
            delay: [0, 85, 145, 48, 112, 198][i],
            easing: "cubic-bezier(.17,.9,.19,1)",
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
          duration: 680,
          delay: 120 + i * 25,
          easing: "cubic-bezier(.15,.85,.16,1)",
          fill: "backwards",
        },
      );
    }
  }
})();
