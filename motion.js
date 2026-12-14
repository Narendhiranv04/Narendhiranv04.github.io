// Motion shared by the home grid, study viewer and paper index.
const orbit = (() => {
  const $ = (s, root = document) => root.querySelector(s);
  const all = (s, root = document) => [...root.querySelectorAll(s)];
  const reduced = matchMedia("(prefers-reduced-motion:reduce)");
  const fine = matchMedia("(hover:hover) and (pointer:fine)");
  const ease = "cubic-bezier(.24,.72,.2,1)";
  const clamp = (x) => Math.max(0, Math.min(x, 1));
  const tau = Math.PI * 2;
  const tile = $(".t-name"),
    field = $(".flow"),
    ctx = field.getContext("2d");
  let wave = 10,
    w = 0,
    h = 0,
    time = 0,
    raf,
    visible = false,
    last = 0,
    faded = false;
  const cursor = { x: 0.55, y: 0.5, weight: 0, goal: 0 };

  // Draw neighbouring curves through a travelling series of waypoints.
  // A soft constraint pulls the bundle towards the pointer.
  function trajectory(u, lane) {
    const bend = Math.sin(u * 8.7 - time * 0.58 + lane * 0.95);
    const fold = Math.cos(5.7 * u + time * 0.26 - lane * 1.1);
    const ripple = Math.sin(16 * u + lane * 2 + time * 0.38);
    const radius = Math.abs(cursor.x - u);
    const echo =
      Math.sin(43 * radius - wave * 7 + lane * 1.8) *
      Math.exp(-60 * (radius - wave * 0.46) ** 2 - 1.55 * wave);
    const strength = cursor.weight * Math.exp(-32 * (cursor.x - u) ** 2);
    return (
      h *
      (0.5 +
        0.23 * echo +
        0.225 * bend +
        0.101 * fold +
        0.084 * ripple +
        0.09 * lane +
        strength *
          ((cursor.y - 0.5) * 0.6 -
            0.2 * bend +
            0.09 * Math.sin(7 * lane + time * 2)))
    );
  }
  function renderField(ms) {
    raf = null;
    if (!visible || faded || document.hidden || !h) return;
    const dt = Math.min(0.075, Math.max(0, (ms - last) / 1000));
    if (dt < 0.027 && !reduced.matches) {
      wake();
      return;
    }
    last = ms;
    if (!reduced.matches) {
      time += dt;
      wave += dt;
    }
    cursor.weight += (cursor.goal - cursor.weight) * (1 - Math.exp(-dt * 9));
    const lines = 23;
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 0.78;
    for (let k = 0; k < lines; k++) {
      const lane = (k / (lines - 1)) * 2 - 1;
      ctx.beginPath();
      for (let i = 0; i <= 92; i++)
        ctx.lineTo((w * i) / 92, trajectory(i / 92, lane));
      ctx.strokeStyle =
        k === 7 || k === 17 ? "#cdfc76a3" : k % 4 ? "#d5ff9b42" : "#c9beff6b";
      ctx.stroke();
      if (k % 4 === 1) {
        const u = (time * (0.082 + 0.003 * k) + 0.181 * k) % 1;
        const x = w * u,
          y = trajectory(u, lane);
        ctx.fillStyle = k === 17 ? "#fbffdd" : "#c8ff65";
        ctx.beginPath();
        ctx.arc(x, y, k === 17 ? 2.8 : 1.7, 0, tau);
        ctx.fill();
      }
    }
    if (!reduced.matches) wake();
  }
  function wake() {
    if (!raf && visible && !document.hidden)
      raf = requestAnimationFrame(renderField);
  }
  function fit() {
    const label = $(".byline"),
      name = $(".name");
    const start = label.offsetTop + label.offsetHeight;
    w = tile.clientWidth;
    h = Math.max(0, name.offsetTop - start - 5);
    field.hidden = h < 22;
    if (field.hidden) {
      h = 0;
      return;
    }
    const scale = Math.min(devicePixelRatio, 2);
    field.width = w * scale;
    field.height = h * scale;
    field.style.top = start + "px";
    field.style.height = h + "px";
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    wake();
  }
  new ResizeObserver(fit).observe(tile);
  new ResizeObserver(fit).observe($(".name"));
  new IntersectionObserver((entries) => {
    visible = entries.at(-1).isIntersecting;
    wake();
  }).observe(tile);
  document.addEventListener("visibilitychange", wake);
  reduced.addEventListener("change", wake);
  tile.addEventListener("pointermove", (e) => {
    if (!fine.matches || reduced.matches) return;
    const b = field.getBoundingClientRect();
    if (!b.width) return;
    cursor.x = clamp((e.clientX - b.left) / b.width);
    cursor.y = clamp((e.clientY - b.top) / b.height);
    if (!cursor.goal) wave = 0;
    cursor.goal = 1;
  });
  tile.addEventListener("pointerdown", (e) => {
    if (reduced.matches || e.target.closest("a")) return;
    const r = tile.getBoundingClientRect();
    cursor.x = clamp((e.clientX - r.left) / r.width);
    wave = 0;
    resonance.cue("study", Math.round(cursor.x * 6));
  });
  tile.addEventListener("pointerleave", () => (cursor.goal = 0));

  const mark = $(".bar-name .star");
  const symbols = all(".bar nav a");
  const nav = $(".bar nav");
  function setTab(el) {
    nav.style.setProperty("--tab-width", el ? el.offsetWidth + "px" : "0px");
    if (el) nav.style.setProperty("--tab-x", el.offsetLeft + "px");
  }
  function highlight() {
    setTab($("a:hover", nav) || $("a[aria-current]", nav));
  }
  for (const a of symbols) a.addEventListener("pointerenter", () => setTab(a));
  nav.addEventListener("pointerleave", () => setTab($("a[aria-current]", nav)));
  new MutationObserver(highlight).observe(nav, {
    attributes: true,
    attributeFilter: ["aria-current"],
    subtree: true,
  });
  addEventListener("resize", highlight);

  // Photography lives in the folder until a row is inspected.
  const lifts = all(".peek > *"),
    links = all(".collab a");
  const stack = $(".peek"),
    folder = $(".t-projects");
  for (const print of all(".print")) {
    const art = $("." + print.dataset.art).cloneNode(true);
    // Share the inline SVG resources with the matching project card.
    $("defs", art).remove();
    print.append(art);
  }
  function showPhoto(i) {
    if (
      !fine.matches ||
      reduced.matches ||
      !matchMedia("(min-width:900px)").matches
    )
      return;
    lifts.forEach((item, k) => {
      item.classList.toggle("shown", i === k);
    });
    stack.classList.add("open");
    stack.style.setProperty("--angle", (i % 2 ? 6 : -7) + "deg");
    folder.classList.add("inspecting");
  }
  function hidePhoto() {
    folder.classList.remove("inspecting");
    stack.classList.remove("open");
  }
  for (const [i, link] of links.entries()) {
    link.addEventListener("pointerenter", () => showPhoto(i));
    link.addEventListener("focus", () => showPhoto(i));
    link.addEventListener("blur", hidePhoto);
  }
  $(".collab").addEventListener("pointerleave", hidePhoto);
  folder.addEventListener("pointermove", (e) => {
    if (reduced.matches || !fine.matches) return;
    const rect = folder.getBoundingClientRect();
    folder.style.setProperty(
      "--tilt",
      ((e.clientX - rect.left) / rect.width - 0.5) * 26 + "deg",
    );
    folder.style.setProperty(
      "--lean",
      ((e.clientY - rect.top) / rect.height - 0.5) * -18 + "deg",
    );
  });
  folder.addEventListener("pointerleave", () => {
    folder.style.removeProperty("--tilt");
    folder.style.removeProperty("--lean");
  });
  for (const b of all(
    ".chips a,.cv,.stepper button,.acts a,.project-controls button",
  )) {
    b.addEventListener("pointermove", (e) => {
      if (reduced.matches || !fine.matches) return;
      const r = b.getBoundingClientRect();
      b.style.translate =
        ((e.clientX - r.left) / r.width - 0.5) * 9 +
        "px " +
        ((e.clientY - r.top) / r.height - 0.5) * 7 +
        "px";
    });
    b.addEventListener("pointerleave", () => (b.style.translate = ""));
  }
  // Split a heading into independent shutters without splitting its accessible name.
  function letters(node) {
    const label = node.textContent.trim();
    node.setAttribute("aria-label", label);
    const chars = Array.from(label, (c) => {
      const span = document.createElement("span");
      span.textContent = c;
      span.setAttribute("aria-hidden", "true");
      span.className = "fold-letter";
      return span;
    });
    node.replaceChildren(...chars);
    return chars;
  }
  const headings = all(".work h2,.papers h2,.about h2,.projects-head h2").map(
    (el) => ({ el, chars: letters(el) }),
  );
  const contact = $(".mail");
  $(".copy-mail").append(mark.cloneNode(true));
  for (const child of [...contact.childNodes]) {
    if (child.nodeType !== Node.TEXT_NODE) continue;
    const s = document.createElement("span");
    s.textContent = child.textContent.trim();
    child.replaceWith(s);
    letters(s);
  }
  const email = all(".fold-letter", contact);
  const route = $(".timeline");

  const entrance = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add("arriving");
          if (!reduced.matches && e.target === route) resonance.cue("pen");
          if (!reduced.matches)
            all(".fold-letter", e.target).forEach((el, i) => {
              el.animate(
                [
                  { transform: "translateY(32%) rotateX(-86deg)", opacity: 0 },
                  { transform: "none", opacity: 1 },
                ],
                {
                  duration: 940,
                  delay: Math.min(i * 32, 490),
                  fill: "backwards",
                  easing: ease,
                },
              );
            });
        } else e.target.classList.remove("arriving");
      }
    },
    { threshold: 0.17 },
  );
  for (const { el } of headings.slice(4)) entrance.observe(el);
  entrance.observe(contact);
  entrance.observe(route);
  for (const [i, c] of email.entries()) c.style.setProperty("--i", i);
  const videos = all(".autoplay");
  const stamp = (sec) =>
    Math.floor(sec / 60) + ":" + String(Math.floor(sec % 60)).padStart(2, "0");
  for (const v of videos) {
    const box = v.parentElement;
    const time = document.createElement("span");
    time.className = "timecode";
    const input = $("input", box);
    input.before(time);
    function updateTime() {
      time.textContent =
        stamp(v.currentTime) +
        " / " +
        (v.duration ? stamp(v.duration) : "–:––");
      input.style.setProperty(
        "--at",
        v.duration ? (v.currentTime / v.duration) * 100 + "%" : "0%",
      );
      input.setAttribute("aria-valuetext", time.textContent);
    }
    for (const type of ["timeupdate", "loadedmetadata", "seeking"])
      v.addEventListener(type, updateTime);
    updateTime();
    const full = $(".full", box);
    full.innerHTML =
      '<svg width="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
  }

  const ticks = all(".study-links a");
  function scroll(progress, index, q, pinned) {
    const hidden = q > 0.45;
    if (hidden !== faded) {
      faded = hidden;
      if (!faded) wake();
    }
    if (!reduced.matches) mark.style.rotate = progress * 540 + "deg";
    if (!reduced.matches) {
      const visual = document.querySelector(".study-links");
      const x = ticks[0].offsetLeft + ticks[0].offsetWidth / 2;
      const pitch = ticks[1].offsetLeft - ticks[0].offsetLeft;
      visual.style.setProperty("--pivot", x + pitch * index + "px");
      visual.style.setProperty(
        "--stretch",
        1 + Math.abs(Math.sin(Math.PI * index)) * 2.8,
      );
    }
    ticks.forEach((a, i) => {
      const strength = clamp(1 - Math.abs(index - i));
      a.style.setProperty("--strength", strength);
      if (Math.round(index) === i) {
        if (!a.hasAttribute("aria-current"))
          a.setAttribute("aria-current", "step");
      } else a.removeAttribute("aria-current");
    });
    if (reduced.matches || !pinned) {
      for (const { chars } of headings)
        for (const c of chars) c.style.transform = "";
      return;
    }
    for (let i = 0; i < 4; i++) {
      const d = Math.abs(index - i);
      if (d > 1.3) continue;
      const p =
        pinned && i === 0 ? Math.min(1 - d, clamp((q - 0.32) * 1.8)) : 1 - d;
      const { chars } = headings[i];
      for (const [j, char] of chars.entries()) {
        const f = clamp((p - 0.15 - (j / chars.length) * 0.32) * 2.13);
        char.style.transform =
          "translateY(" + (1 - f) * 45 + "%) rotateX(" + -86 * (1 - f) + "deg)";
      }
    }
  }

  // The opening is bounded by twelve blades. Adjacent blades share both
  // vertices so the underlying page is fully covered at the centre of a jump.
  // Three counter-rotating scales, engraved on the blades and the hub.
  function mechanism(ctx, r, t, opacity) {
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.strokeStyle = ctx.fillStyle = "#111610";
    ctx.lineWidth = 1;
    for (let j = 0; j < 3; j++) {
      ctx.save();
      ctx.rotate(t * (j === 1 ? -2.4 : 1.6) + j * 0.12);
      const radius = r * (1 + j * 0.34);
      ctx.globalAlpha = opacity * (j === 1 ? 0.5 : 0.32);
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, tau);
      ctx.stroke();
      const n = [72, 12, 120][j];
      for (let k = 0; k < n; k++) {
        ctx.rotate(tau / n);
        const major = k % 5 === 0;
        if (j === 1) {
          ctx.beginPath();
          ctx.arc(radius, 0, r * 0.029, 0, tau);
          ctx.fill();
        } else
          ctx.fillRect(radius, 0, r * (major ? 0.093 : 0.038), major ? 1.6 : 1);
      }
      ctx.globalAlpha = opacity * 0.92;
      ctx.lineWidth = j === 1 ? 2 : 3;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, 0.4 + j * 0.4);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
  function aperture(destination, point, commit, complete) {
    const canvas = $(".shutter"),
      ctx = canvas.getContext("2d");
    const colors = destination.closest("#projects")
      ? ["#d3caff", "#9584de"]
      : destination.closest("#papers")
        ? ["#f9f9f2", "#b4c2ad"]
        : ["#d0fa76", "#9aca30"];
    const w = innerWidth,
      h = innerHeight,
      scale = Math.min(devicePixelRatio, 1.5);
    canvas.width = w * scale;
    canvas.height = h * scale;
    canvas.hidden = false;
    ctx.scale(scale, scale);
    const { x, y } = point;
    const maxR = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) * 1.085;
    const started = performance.now();
    let switched = false;
    resonance.cue("iris");
    function frame(ms) {
      const t = reduced.matches ? 1 : clamp((ms - started) / 1680);
      const phase = clamp((Math.abs(t - 0.5) - 0.072) / 0.428);
      const gap = phase * phase * (3 - 2 * phase);
      const cx = w / 2 + (x - w / 2) * gap,
        cy = h / 2 + (y - h / 2) * gap;
      const r = gap * maxR;
      if (!switched && t >= 0.47) {
        switched = true;
        commit();
        resonance.cue("dock");
      }
      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((t - 0.5) * 1.72);
      if (t > 0.55 && !canvas.dataset.opening) {
        canvas.dataset.opening = "true";
        resonance.cue("open");
      }
      const slices = 12;
      // Each leading edge is tangent to the opening at one vertex.
      for (let i = 0; i < slices; i++) {
        ctx.rotate(tau / slices);
        const dy = Math.min(w, h) * 0.38;
        const fill = ctx.createLinearGradient(r, 0, r + dy, dy * 0.15);
        fill.addColorStop(0, colors[1]);
        fill.addColorStop(0.68, colors[0]);
        fill.addColorStop(1, colors[1]);
        ctx.fillStyle = ctx.strokeStyle = fill;
        ctx.beginPath();
        const dx = 0.48 * r,
          reach = maxR * 2;
        const a = tau / slices;
        ctx.moveTo(r, 0);
        ctx.lineTo(r + dx, reach);
        ctx.lineTo(
          (r + dx) * Math.cos(a) - reach * Math.sin(a),
          (r + dx) * Math.sin(a) + reach * Math.cos(a),
        );
        ctx.lineTo(r * Math.cos(a), r * Math.sin(a));
        ctx.closePath();
        ctx.lineWidth = 1.25;
        ctx.stroke();
        ctx.fill();
        ctx.strokeStyle = "#14161322";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(r, 0);
        ctx.lineTo(r + dx, reach);
        ctx.stroke();
      }
      const sizeBase = Math.min(w, h);
      if (r < sizeBase * 1.1) {
        mechanism(ctx, r + sizeBase * 0.142, t, clamp(1.15 - gap * 2.25));
      }
      const core = clamp(1 - gap * 7);
      if (core) {
        ctx.fillStyle = "#11120f";
        const size = core * Math.min(w, h) * 0.096;
        ctx.rotate(t * 3.8);
        for (let i = 0; i < 6; i++) {
          ctx.rotate(tau / 12);
          ctx.fillRect(-size, -size * 0.12, 2 * size, 0.24 * size);
        }
      }
      ctx.restore();
      if (t < 1) requestAnimationFrame(frame);
      else {
        canvas.hidden = true;
        delete canvas.dataset.opening;
        complete();
        canvas.width = canvas.height = 1;
      }
    }
    requestAnimationFrame(frame);
  }

  // Fly a figure out of its place in the layout. The enlarged view keeps the
  // point picked by the reader in the middle, including on touch screens.
  function diagrams() {
    const dialog = $("dialog"),
      bar = $(".zoom"),
      wrap = $(".loupe"),
      photo = $("img", wrap);
    let source,
      magnify,
      closing = false;
    function zoom(event) {
      const rect = photo.getBoundingClientRect();
      const [x, y] = event?.detail
        ? [
            clamp((event.clientX - rect.left) / rect.width),
            clamp((event.clientY - rect.top) / rect.height),
          ]
        : [0.5, 0.5];
      magnify?.cancel();
      const expanded = wrap.classList.toggle("zoomed");
      if (!closing) resonance.cue(expanded ? "open" : "close");
      bar.textContent = expanded ? "Zoom −" : "Zoom +";
      bar.setAttribute("aria-pressed", String(expanded));
      wrap.scrollTo({
        left: x * photo.offsetWidth - wrap.clientWidth / 2,
        top: y * photo.offsetHeight - wrap.clientHeight / 2,
        behavior: "instant",
      });
      if (closing || reduced.matches || !rect.width || !rect.height) return;
      // Hold the picked detail in place while the new image bounds settle.
      const next = photo.getBoundingClientRect();
      magnify = photo.animate(
        [
          {
            transformOrigin: "0 0",
            transform: `translate(${rect.left - next.left}px, ${rect.top - next.top}px) scale(${rect.width / next.width}, ${rect.height / next.height})`,
          },
          { transformOrigin: "0 0", transform: "none" },
        ],
        { duration: 655, easing: ease },
      );
    }
    function position() {
      const a = source.getBoundingClientRect(),
        b = dialog.getBoundingClientRect();
      return (
        "translate(" +
        (a.left + a.width / 2 - (b.left + b.width / 2)) +
        "px," +
        (a.top + a.height / 2 - (b.top + b.height / 2)) +
        "px) scale(" +
        Math.max(0.08, a.width / b.width) +
        ")"
      );
    }
    function close() {
      if (closing || !dialog.open) return;
      closing = true;
      resonance.cue("close");
      if (wrap.classList.contains("zoomed")) zoom();
      const done = () => {
        dialog.close();
        closing = false;
      };
      if (reduced.matches) {
        done();
        return;
      }
      dialog.animate(
        [
          { transform: "none", opacity: 1 },
          { transform: position(), opacity: 0 },
        ],
        { duration: 515, easing: "cubic-bezier(.55,.05,.79,.55)" },
      ).onfinish = done;
    }
    for (const link of all(".work-fig,.preview")) {
      link.onclick = (e) => {
        if (e.metaKey || e.shiftKey || e.ctrlKey) return;
        e.preventDefault();
        source = link;
        photo.src = link.href;
        photo.alt = $("img", link).alt || link.getAttribute("aria-label");
        $("a", dialog).href = link.href;
        dialog.showModal();
        resonance.cue("open");
        if (!reduced.matches) {
          dialog.animate(
            [
              { transform: position(), opacity: 0 },
              { transform: "none", opacity: 1 },
            ],
            { duration: 760, easing: ease },
          );
        }
      };
    }
    photo.onclick = zoom;
    bar.onclick = () => zoom();
    $(".close").onclick = close;
    dialog.oncancel = (e) => {
      e.preventDefault();
      close();
    };
    dialog.onclick = (e) => {
      if (e.target === dialog) close();
    };
  }
  diagrams();

  // The three photo projects pair the finished machine with engineering material.
  // Moving across a print exposes its underlying drawing.
  for (const card of all(".card")) {
    const cover = $(".card-media", card);
    card.addEventListener("pointermove", (e) => {
      if (!fine.matches || reduced.matches) return;
      const r = card.getBoundingClientRect();
      const u = clamp((e.clientX - r.left) / r.width),
        v = clamp((e.clientY - r.top) / r.height);
      cover.style.setProperty("--x", u * 100 + "%");
      cover.style.setProperty("--y", v * 100 + "%");
      cover.style.setProperty("--yaw", (u - 0.5) * 16 + "deg");
      cover.style.setProperty("--pitch", (0.5 - v) * 16 + "deg");
    });
    card.addEventListener("pointerleave", () => {
      cover.style.setProperty("--yaw", "0deg");
      cover.style.setProperty("--pitch", "0deg");
      cover.style.setProperty("--x", "48%");
    });
  }

  const copy = $(".copy-mail"),
    label = $(".copy-label");
  let resetText;
  copy.onclick = async () => {
    const value = contact.getAttribute("href").slice(7);
    clearTimeout(resetText);
    try {
      await navigator.clipboard.writeText(value);
      label.textContent = "Copied";
      resonance.cue("success");
      if (!reduced.matches) {
        const icon = $(".star", copy);
        icon.animate(
          [{ transform: "rotate(0)" }, { transform: "rotate(180deg)" }],
          { duration: 800, easing: ease },
        );
        for (let i = 0; i < 12; i++) {
          const spark = document.createElement("i");
          copy.append(spark);
          const a = (tau * i) / 12;
          spark.animate(
            [
              { transform: "scale(.5)", opacity: 1 },
              {
                transform:
                  "translate(" +
                  Math.cos(a) * 64 +
                  "px," +
                  Math.sin(a) * 38 +
                  "px) scale(.8)",
                opacity: 0,
              },
            ],
            { duration: 560, easing: ease },
          ).onfinish = () => spark.remove();
        }
      }
    } catch {
      const r = document.createRange();
      r.selectNodeContents(contact);
      getSelection().removeAllRanges();
      getSelection().addRange(r);
      label.textContent = "Selected";
    }
    resetText = setTimeout(() => (label.textContent = "Copy email"), 2200);
  };

  // Interpolating the same set of six stops gives each trajectory a unique
  // curvature, while keeping the crossings on the dates at every width.
  const svgNS = "http://www.w3.org/2000/svg";
  const rail = $(".orbit-route");
  function buildRoute() {
    rail.replaceChildren();
    const points = all("li", route).map((el) => el.offsetLeft + 8);
    const width = route.clientWidth;
    rail.setAttribute("viewBox", "0 0 " + width + " 96");
    points.push(width);
    for (let j = 0; j < 11; j++) {
      const path = document.createElementNS(svgNS, "path");
      let data = "M" + points[0] + " 72";
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1],
          b = points[i],
          dx = b - a;
        const y =
          72 -
          Math.min(78, dx * 0.55) * (0.6 + 0.4 * Math.cos(i * 2 + j * 0.36));
        data +=
          " C " +
          (a + dx * 0.27) +
          " " +
          y +
          " " +
          (b - dx * 0.26) +
          " " +
          y +
          " " +
          b +
          " 72";
      }
      path.setAttribute("d", data);
      path.setAttribute("pathLength", 1);
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", j === 5 ? "#203e2f" : "#63822e");
      path.setAttribute("opacity", j === 5 ? 1 : 0.32);
      path.setAttribute("stroke-width", j === 5 ? 1.6 : 0.8);
      rail.append(path);
      if (j !== 5) continue;
      const dot = document.createElementNS(svgNS, "circle");
      dot.setAttribute("r", "5.5");
      dot.setAttribute("stroke", "#203e2f");
      dot.setAttribute("stroke-width", "1.5");
      dot.setAttribute("fill", "#bcf449");
      const travel = document.createElementNS(svgNS, "animateMotion");
      travel.setAttribute("path", data);
      travel.setAttribute("dur", "8s");
      travel.setAttribute("calcMode", "paced");
      travel.setAttribute("repeatCount", "indefinite");
      dot.append(travel);
      rail.append(dot);
    }
  }
  new ResizeObserver(buildRoute).observe(route);

  const indexRows = all(".paper-list li");
  for (const [i, row] of indexRows.entries()) row.style.setProperty("--row", i);
  entrance.observe($(".paper-list"));
  entrance.observe($(".club"));

  return { scroll, fit, hidePhoto, aperture };
})();
