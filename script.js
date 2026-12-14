document.documentElement.classList.add("js");
const $ = (s, root = document) => root.querySelector(s);
const all = (s, root = document) => [...root.querySelectorAll(s)];
const reduced = matchMedia("(prefers-reduced-motion:reduce)");
const wide = matchMedia("(min-width:901px) and (min-height:640px)");
const clamp = (x, max = 1) => Math.max(0, Math.min(x, max));
const root = document.documentElement;
const bh = () => $(".bar").offsetHeight;
const yOf = (el) => el.getBoundingClientRect().top + scrollY;
const behavior = () => (reduced.matches ? "instant" : "smooth");
const clock = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});
function tick() {
  const time = clock.format(new Date()),
    [h, m] = time.split(":").map(Number);
  $(".local time").textContent = time;
  $(".clock").style.cssText =
    "--hour:" + (h * 30 + m / 2) + "deg;--minute:" + m * 6 + "deg";
}
tick();
setInterval(tick, 15000);
$("#marks").innerHTML = Array.from(
  { length: 120 },
  (_, i) =>
    '<path d="M300 45v' +
    (i % 5 ? 5 : 12) +
    '" transform="rotate(' +
    i * 3 +
    ' 300 300)"/>',
).join("");
import("./panda.js")
  .then(({ mount }) => mount($("#robot")))
  .then(() => {
    const view = $(".viewer");
    view.tabIndex = 0;
    view.setAttribute(
      "aria-label",
      "Franka Panda. Drag or use left and right arrow keys to rotate. Home resets the angle.",
    );
  })
  .catch(() => {
    $("#robot").classList.add("fallback");
    console.info("Using the rendered Panda illustration.");
  });

// Trace the supplied handwriting in pen order, then resolve to the original mark.
if (window.SIGNATURE_REVEAL_PATHS && !reduced.matches) {
  const mark = $(".sign");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "355 126 2401 894");
  svg.setAttribute("aria-hidden", "true");
  mark.append(svg);
  for (const { d, delay, duration } of window.SIGNATURE_REVEAL_PATHS) {
    const stroke = document.createElementNS(svg.namespaceURI, "path");
    stroke.setAttribute("d", d);
    stroke.setAttribute("pathLength", "1");
    svg.append(stroke);
    stroke.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
      duration: duration * 560,
      delay: delay * 560,
      fill: "both",
    });
  }
  mark.classList.add("signing");
  setTimeout(() => {
    mark.classList.remove("signing");
    svg.remove();
  }, 1550);
}

const rails = all(".rail").map((el) => {
  const port = $(".port", el),
    track = $(".track", el);
  const r = { el, port, track, items: [...track.children], stops: [] };
  const dial = $(".ruler input", el);
  dial.oninput = () => {
    if (r.pinned)
      scrollTo({
        top: r.start + (r.travel * dial.value) / 1000,
        behavior: "instant",
      });
    else port.scrollLeft = (r.width * dial.value) / 1000;
  };
  dial.onkeydown = (e) => {
    if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    seek(r, r.index + (e.key === "ArrowLeft" ? -1 : 1), "instant");
  };
  track.addEventListener("keydown", (event) => {
    if (
      event.target.matches("input,video") ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    )
      return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const i = r.items.findIndex((node) => node.contains(event.target));
    const next =
      r.items[
        clamp(i + (event.key === "ArrowLeft" ? -1 : 1), r.items.length - 1)
      ];
    const control = next.matches("a") ? next : $("button,a", next);
    control.focus({ preventScroll: true });
    seek(r, r.items.indexOf(next));
  });
  for (const direction of [-1, 1]) {
    $(direction === 1 ? ".next" : ".prev", el).onclick = () =>
      seek(r, r.index + direction);
  }
  port.addEventListener(
    "scroll",
    () => {
      if (!r.pinned) paint(r, port.scrollLeft);
    },
    { passive: true },
  );
  // A sideways trackpad gesture advances the same track. Never intercept vertical scrolling.
  port.addEventListener(
    "wheel",
    (e) => {
      if (!r.pinned || e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY))
        return;
      const y = scrollY - r.start;
      if (y < -1 || y > r.travel + 1) return;
      e.preventDefault();
      scrollBy({ top: (e.deltaX * r.travel) / r.width, behavior: "instant" });
    },
    { passive: false },
  );
  port.addEventListener("focusin", (e) => {
    if (
      !r.pinned ||
      !e.target.matches(":focus-visible") ||
      e.target.matches("article")
    )
      return;
    const i = r.items.findIndex((el) => el.contains(e.target));
    const rect = e.target.getBoundingClientRect();
    if (
      i >= 0 &&
      (rect.left < 0 ||
        rect.right > innerWidth ||
        rect.top < bh() ||
        rect.bottom > innerHeight)
    )
      seek(r, i, "instant");
  });
  return r;
});
function seek(r, i, motion = behavior()) {
  i = clamp(i, r.stops.length - 1);
  if (r.pinned)
    scrollTo({
      top: r.start + (r.stops[i] / r.width) * r.travel,
      behavior: motion,
    });
  else r.port.scrollTo({ left: r.stops[i], behavior: motion });
}
function paint(r, x) {
  const p = r.width ? x / r.width : 0;
  if (r.pinned) r.track.style.transform = "translate3d(" + -x + "px,0,0)";
  r.el.style.setProperty("--position", p);
  const dial = $(".ruler input", r.el);
  dial.value = Math.round(p * 1000);
  dial.setAttribute("aria-valuetext", Math.round(p * 100) + "%");
  let closest = 0;
  r.stops.forEach((stop, i) => {
    if (Math.abs(stop - x) < Math.abs(r.stops[closest] - x)) closest = i;
  });
  if (r.index !== closest) {
    r.index = closest;
    $("output", r.el).textContent =
      String(closest + 1).padStart(2, "0") +
      " / " +
      String(r.stops.length).padStart(2, "0");
  }
  $(".prev", r.el).disabled = x < 2;
  $(".next", r.el).disabled = x >= r.width - 2;
  if (!r.pinned) return;
  r.items.forEach((el, i) => {
    const offset = clamp(
      Math.abs(x - r.stops[Math.min(i, r.stops.length - 1)]) / r.step,
    );
    el.style.setProperty("--opacity", 1 - 0.53 * offset * offset);
    el.style.setProperty("--scale", 1 - offset * 0.038);
    el.style.setProperty("--trim", offset * 1.4 + "%");
  });
}
let queued = false;
function update() {
  queued = false;
  for (const r of rails)
    if (r.pinned) paint(r, clamp((scrollY - r.start) / r.travel) * r.width);
  root.style.setProperty(
    "--progress",
    clamp(scrollY / Math.max(1, root.scrollHeight - innerHeight)),
  );
  if (!reduced.matches) {
    const reveal = clamp(
      (innerHeight - $("#projects").getBoundingClientRect().top) /
        (innerHeight * 0.74),
    );
    $("#projects").style.setProperty("--draw", reveal);
    const items = all(".gait-art > g:last-child > g");
    items.forEach((step, i) =>
      step.style.setProperty("--appear", clamp(reveal * 2.1 - i * 0.24)),
    );
    const papers = $(".papers");
    const paperFill = clamp(
      (innerHeight - papers.getBoundingClientRect().top) / (innerHeight * 0.56),
    );
    papers.style.setProperty("--inset", (1 - paperFill) * 4 + "%");
  }
  const nav = all(".bar nav a");
  const section =
    root.scrollHeight - innerHeight - scrollY < 4
      ? nav.at(-1)
      : nav
          .filter((a) => {
            const target = $(a.hash);
            return (
              (target.closest(".rail") || target).getBoundingClientRect().top <=
              innerHeight * 0.46
            );
          })
          .pop();
  for (const link of all(".bar nav a")) {
    if (link === section) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}
function layout() {
  for (const r of rails) {
    const { el, track, port, items } = r;
    el.style.height = "";
    el.classList.remove("is-pinned");
    track.style.transform = "";
    r.width = Math.max(0, track.offsetWidth - port.clientWidth);
    r.step = items[1].offsetLeft - items[0].offsetLeft;
    r.stops = [
      ...new Set(
        items.map((item) =>
          clamp(item.offsetLeft - items[0].offsetLeft, r.width),
        ),
      ),
    ];
    r.pinned =
      wide.matches &&
      !reduced.matches &&
      r.width > 0 &&
      port.offsetHeight + $(".rail-bar", el).offsetHeight + 55 <=
        innerHeight - bh();
    r.index = -1;
    if (r.pinned) {
      port.scrollLeft = 0;
      el.classList.add("is-pinned");
      r.travel = Math.round(
        Math.min(
          r.width * 0.78,
          innerHeight * (el.id === "projects" ? 1.1 : 1.95),
        ),
      );
      el.style.height = r.travel + innerHeight - bh() + "px";
      r.start = yOf(el) - bh();
    } else paint(r, port.scrollLeft);
  }
  update();
}
function visit(el, motion = behavior()) {
  const r = rails.find((r) => r.el.contains(el));
  if (r) {
    const i = r.items.findIndex((node) => node === el || node.contains(el));
    seek(r, Math.max(0, i), motion);
    if (!r.pinned) scrollTo({ top: yOf(r.el) - bh(), behavior: motion });
  } else scrollTo({ top: yOf(el) - bh(), behavior: motion });
}
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a?.hash || e.ctrlKey || e.metaKey || e.shiftKey) return;
  const el = document.getElementById(a.hash.slice(1));
  if (!el) return;
  e.preventDefault();
  history.pushState(null, "", a.hash);
  visit(el);
  if (e.detail === 0 && a.matches(":focus-visible")) {
    el.tabIndex = -1;
    el.focus({ preventScroll: true });
  }
});
function restore() {
  const el = document.getElementById(location.hash.slice(1));
  if (el) visit(el, "instant");
}
addEventListener("hashchange", restore);
addEventListener(
  "scroll",
  () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(update);
    }
  },
  { passive: true },
);
addEventListener("resize", layout);
reduced.addEventListener("change", layout);
layout();
Promise.all([
  document.fonts.ready,
  new Promise((resolve) => addEventListener("load", resolve, { once: true })),
]).then(() => {
  layout();
  restore();
});

const dialog = $("dialog");
for (const row of all(".paper-list li")) {
  function preview() {
    const image = $(".preview img");
    if (image.getAttribute("src") === row.dataset.thumb) return;
    image.src = row.dataset.thumb;
    $(".preview").href = row.dataset.thumb.replace("-sm.", ".");
    $(".preview").dataset.caption = $(".p-title", row).textContent;
    if (!reduced.matches)
      image.animate(
        [
          { opacity: 0.2, transform: "translateY(6px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 240 },
      );
  }
  row.onpointerenter = preview;
  row.onfocusin = preview;
}
for (const link of all(".figure")) {
  link.onclick = (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    $("img", dialog).src = link.href;
    $("a", dialog).href = link.href;
    $("p", dialog).textContent =
      link.dataset.caption || $(".p-title").textContent;
    dialog.showModal();
    if (!reduced.matches)
      dialog.animate(
        [
          { opacity: 0, transform: "scale(.96)" },
          { opacity: 1, transform: "scale(1)" },
        ],
        { duration: 240, easing: "ease-out" },
      );
  };
}
$("button", dialog).onclick = () => dialog.close();
dialog.onclick = (e) => {
  if (e.target === dialog) dialog.close();
};
const stamp = (t) =>
  Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
for (const video of all("video")) {
  const frame = video.parentElement,
    button = $(".play", frame),
    slider = $("input", frame);
  const name = $("h3", frame.parentElement).textContent;
  let blocked = false,
    visible = false;
  video.controls = false;
  function sync() {
    $("use", button).setAttribute("href", video.paused ? "#play" : "#pause");
    button.setAttribute(
      "aria-label",
      (video.paused ? "Play " : "Pause ") + name,
    );
  }
  function play() {
    video.play().catch((e) => {
      if (e.name === "NotSupportedError") {
        video.controls = true;
        $(".transport", frame).style.display = "none";
      }
    });
  }
  function manage() {
    if (!visible || document.hidden || reduced.matches) video.pause();
    else if (!blocked) play();
  }
  button.onclick = () => {
    blocked = !video.paused;
    if (blocked) video.pause();
    else play();
  };
  video.onclick = button.onclick;
  video.onplay = sync;
  video.onpause = sync;
  video.ontimeupdate = () => {
    $("time", frame).textContent = stamp(video.currentTime);
    if (video.duration)
      slider.value = Math.round((1000 * video.currentTime) / video.duration);
    slider.setAttribute("aria-valuetext", stamp(video.currentTime));
  };
  slider.oninput = () => {
    if (video.duration)
      video.currentTime = Number(slider.value) * 0.001 * video.duration;
  };
  $(".full", frame).onclick = async () => {
    video.controls = true;
    try {
      if (video.requestFullscreen) await video.requestFullscreen();
      else video.webkitEnterFullscreen();
    } catch {
      window.open(video.src, "_blank", "noopener");
      video.controls = false;
    }
  };
  video.addEventListener("fullscreenchange", () => {
    video.controls = !!document.fullscreenElement;
  });
  video.addEventListener("webkitendfullscreen", () => {
    video.controls = false;
  });
  document.addEventListener("visibilitychange", manage);
  reduced.addEventListener("change", manage);
  new IntersectionObserver(
    (entries) => {
      visible = entries.at(-1).intersectionRatio >= 0.58;
      manage();
    },
    { threshold: [0, 0.58] },
  ).observe(video);
}
$("#copy-email").onclick = async function () {
  const email = $(".email a").textContent.trim();
  try {
    await navigator.clipboard.writeText(email);
    $("use", this).setAttribute("href", "#tick");
    $(".email [role=status]").textContent = "Email copied";
    setTimeout(() => $("use", this).setAttribute("href", "#copy"), 1600);
  } catch {
    const r = document.createRange();
    r.selectNodeContents($(".email a"));
    getSelection().removeAllRanges();
    getSelection().addRange(r);
    $(".email [role=status]").textContent = "Email selected. Use Copy.";
  }
};
