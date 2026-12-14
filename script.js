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
      arm(intro);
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
    };
    update();
  }
  function unfold(q) {
    const u = step(q, 0.035, 0.74);
    const clear = q >= 1;
    hero.style.visibility = clear ? "hidden" : "";
    hero.style.pointerEvents = q > 0.55 ? "none" : "";
    for (const [i, tile] of tiles.entries()) {
      const f = step(q, 0.034 * i, 0.52 + 0.04 * i);
      tile.style.opacity = 1 - f;
      tile.style.transform = f
        ? "translate3d(" +
          (i + 1) * 4 * f +
          "%," +
          (i < 3 ? -24 : 18) * f +
          "%," +
          -300 * f +
          "px) rotateX(" +
          (i < 3 ? 65 : -62) * f +
          "deg) rotateY(" +
          -38 * f +
          "deg)"
        : "";
    }
    research.style.transform = q
      ? "translateY(" +
        box.move * u +
        "px) scale(" +
        lerp(1, box.sx, u) +
        "," +
        lerp(1, box.sy, u) +
        ")"
      : "";
    for (const node of all(".t-foot,.scroll-tip", research))
      node.style.opacity = 1 - step(q, 0.04, 0.35);
    const slit = step(q, 0.57, 0.98);
    research.style.maskImage = slit
      ? "linear-gradient(100deg,transparent " +
        (-30 + 130 * slit) +
        "%,black " +
        130 * slit +
        "%),repeating-linear-gradient(100deg,black 0 " +
        (1 - slit) * 7 +
        "%,transparent " +
        (1 - slit) * 7 +
        "% 7%)"
      : "";
    research.style.opacity = 1 - step(q, 0.72, 0.99);
    // On phones the arm turns with the scroll while the grid stays in flow.
    const pose =
      pinned || still.matches
        ? q
        : step(scrollY, 0, research.offsetTop + research.offsetHeight / 2);
    if (intro !== pose) {
      intro = pose;
      arm?.(pose);
    }
  }
  function counter(i) {
    if (active === i) return;
    if (active >= 0 && scrollY > main.lead) tone(445 + i * 60, 0.055);
    active = i;
    $(".count").textContent = "0" + (i + 1) + " / 0" + works.length;
    $(".prev").disabled = i === 0;
    $(".next").disabled = i === works.length - 1;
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
    const show = pinned ? step(q, 0.64, 1) : 1;
    stepper.style.opacity = show;
    stepper.style.visibility = show < 0.1 ? "hidden" : "";
    for (const [i, node] of works.entries()) {
      const d = still.matches
        ? 0
        : Math.max(-1, Math.min(1, i - index)) * (pinned ? 1 : 0.52);
      const movie = $(".cinema", node),
        info = $(".work-info", node);
      const visible = !pinned || i !== 0 || q > 0.53;
      node.style.opacity = visible ? "" : "0";
      node.style.pointerEvents = visible ? "" : "none";
      movie.style.opacity = i === 0 && pinned ? step(q, 0.53, 0.72) : 1;
      movie.style.transform = d
        ? "perspective(1700px) rotateY(" +
          -24 * d +
          "deg) scale(" +
          (1 - 0.13 * Math.abs(d)) +
          ")"
        : "";
      info.style.opacity = i === 0 ? show : 1;
      info.style.transform = "translateY(" + ((1 - show) * 24 + d * 10) + "%)";
      const video = $("video", node);
      if (video)
        controlVideo(
          video,
          visible && (!pinned || q > 0.67) && Math.abs(index - i) < 0.55,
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
    timeline.style.setProperty(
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
      if (a.hash === "#" + current) a.setAttribute("aria-current", "location");
      else a.removeAttribute("aria-current");
    }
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
  function go(el, behavior = motion()) {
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
    scrollTo({ top: destination(el), behavior });
  }
  // Short shutter cut for cross-page jumps. Direct scroll stays reversible.
  let cutting = false;
  function navigate(el) {
    if (
      still.matches ||
      Math.abs(destination(el) - scrollY) < innerHeight * 1.35
    ) {
      go(el);
      return;
    }
    if (cutting) return;
    cutting = true;
    const bars = all(".shutter i");
    const reverse = destination(el) < scrollY;
    for (const [i, bar] of bars.entries()) {
      bar.style.background = el.closest("#projects")
        ? "var(--lilac)"
        : "var(--lime)";
      bar.animate(
        [
          {
            transform: "scaleY(0)",
            transformOrigin: reverse ? "bottom" : "top",
          },
          {
            transform: "scaleY(1)",
            transformOrigin: reverse ? "bottom" : "top",
            offset: 0.38,
          },
          {
            transform: "scaleY(1)",
            transformOrigin: reverse ? "top" : "bottom",
            offset: 0.62,
          },
          {
            transform: "scaleY(0)",
            transformOrigin: reverse ? "top" : "bottom",
          },
        ],
        { duration: 710, delay: 12 * i, easing: "cubic-bezier(.55,0,.38,1)" },
      );
    }
    setTimeout(() => {
      go(el, "instant");
      schedule();
      cutting = false;
    }, 387);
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
    } else navigate(el);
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
        sheet.style.cssText = "position:absolute;inset:0;z-index:2";
        preview.append(sheet);
        sheet.animate(
          [
            { transform: "none" },
            { transform: "translate(108%,-26%) rotate(14deg)" },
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
  const dialog = $("dialog");
  for (const link of all(".work-fig,.preview"))
    link.onclick = (e) => {
      if (e.metaKey || e.shiftKey || e.ctrlKey) return;
      e.preventDefault();
      $("img", dialog).src = link.href;
      $("img", dialog).alt =
        $("img", link).alt || link.getAttribute("aria-label");
      $("a", dialog).href = link.href;
      dialog.showModal();
      if (!still.matches)
        dialog.animate(
          [
            { opacity: 0, transform: "translateY(6vh) scale(.85)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 420, easing: "cubic-bezier(.15,.85,.28,1)" },
        );
    };
  $(".close").onclick = () => dialog.close();
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close();
  };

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
    plate.style.setProperty("--mx", e.clientX - r.left + "px");
    plate.style.setProperty("--my", e.clientY - r.top + "px");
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
    for (const [i, el] of all(".tile").entries()) {
      el.animate(
        [
          { clipPath: "inset(100% 0 0 round 22px)" },
          { clipPath: "inset(0 0 0 round 0px)" },
        ],
        {
          duration: 750,
          delay: [0, 85, 170, 80, 165, 250][i],
          easing: "cubic-bezier(.2,.8,.16,1)",
          fill: "backwards",
        },
      );
    }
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
