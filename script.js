// The content is static HTML; the scene and interactions progressively enhance it.
const root = document.documentElement;
const reduceQuery = matchMedia("(prefers-reduced-motion: reduce)");
let paused = reduceQuery.matches;
try {
  const saved = localStorage.getItem("naren-motion");
  if (saved !== null) paused = saved === "paused" || reduceQuery.matches;
} catch {}
let scene;
const motionButton = document.querySelector(".motion-toggle");
function syncMotion() {
  root.classList.toggle("motion-paused", paused);
  root.classList.toggle("reduced-motion", reduceQuery.matches);
  motionButton.setAttribute("aria-pressed", String(paused));
  motionButton.setAttribute(
    "aria-label",
    paused ? "Enable decorative motion" : "Pause decorative motion",
  );
  motionButton.title = paused
    ? "Enable decorative motion"
    : "Pause decorative motion";
  motionButton.querySelector(".motion-icon").textContent = paused ? "▷" : "Ⅱ";
  motionButton.querySelector(".motion-label").textContent = paused
    ? "Enable motion"
    : "Pause motion";
  scene?.setPaused(paused);
  if (paused)
    document.querySelectorAll("video").forEach((video) => video.pause());
}
syncMotion();
motionButton.addEventListener("click", () => {
  paused = !paused;
  try {
    localStorage.setItem("naren-motion", paused ? "paused" : "enabled");
  } catch {}
  syncMotion();
});
reduceQuery.addEventListener("change", () => {
  paused = reduceQuery.matches;
  syncMotion();
});

const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        revealObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.08 },
);
document
  .querySelectorAll(".reveal")
  .forEach((element) => revealObserver.observe(element));
// Fail open if observers or scene loading ever encounter an unexpected error.
window.addEventListener("error", () =>
  document
    .querySelectorAll(".reveal")
    .forEach((el) => el.classList.add("visible")),
);

const menuButton = document.querySelector(".menu-toggle");
const mobileNav = document.querySelector("#mobile-nav");
function closeMenu(returnFocus = false) {
  mobileNav.hidden = true;
  menuButton.setAttribute("aria-expanded", "false");
  menuButton.setAttribute("aria-label", "Open navigation");
  if (returnFocus) menuButton.focus();
}
menuButton.addEventListener("click", () => {
  const open = menuButton.getAttribute("aria-expanded") !== "true";
  mobileNav.hidden = !open;
  menuButton.setAttribute("aria-expanded", String(open));
  menuButton.setAttribute(
    "aria-label",
    open ? "Close navigation" : "Open navigation",
  );
});
mobileNav
  .querySelectorAll("a")
  .forEach((link) => link.addEventListener("click", () => closeMenu()));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !mobileNav.hidden) closeMenu(true);
});
document.addEventListener("click", (event) => {
  if (!mobileNav.hidden && !event.target.closest(".site-header")) closeMenu();
});
matchMedia("(min-width: 761px)").addEventListener("change", (event) => {
  if (event.matches) closeMenu();
});

const papers = [...document.querySelectorAll(".paper")];
document.querySelectorAll("[data-filter]").forEach((button) =>
  button.addEventListener("click", () => {
    const filter = button.dataset.filter;
    document.querySelectorAll("[data-filter]").forEach((item) => {
      const active = item === button;
      item.classList.toggle("active", active);
      item.setAttribute("aria-pressed", String(active));
    });
    papers.forEach((paper) => {
      paper.hidden = filter !== "all" && paper.dataset.status !== filter;
    });
    const count = papers.filter((paper) => !paper.hidden).length;
    document.querySelector("#paper-announcement").textContent =
      `${count} publication${count === 1 ? "" : "s"} shown.`;
  }),
);

const video = document.querySelector("#robust-video");
const videoButton = document.querySelector(".video-toggle");
video.controls = false;
function syncVideo() {
  videoButton.setAttribute("aria-pressed", String(!video.paused));
  videoButton.innerHTML = video.paused
    ? '<span aria-hidden="true">▷</span> Play demo'
    : '<span aria-hidden="true">Ⅱ</span> Pause demo';
}
videoButton.addEventListener("click", async () => {
  if (!video.paused) video.pause();
  else {
    try {
      await video.play();
    } catch {
      video.controls = true;
      videoButton.textContent = "Use video controls";
    }
  }
});
video.addEventListener("play", syncVideo);
video.addEventListener("pause", syncVideo);
new IntersectionObserver(
  (entries) => {
    if (!entries[0].isIntersecting) video.pause();
  },
  { threshold: 0.05 },
).observe(video);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) video.pause();
});

let scrollQueued = false;
const experience = document.querySelector("#experience");
const sceneStatus = document.querySelector("#scene-state");
const sceneProgress = document.querySelector("#scene-progress");
const statuses = [
  "READY TO REACH",
  "PERCEIVE THE SCENE",
  "RETHINK THE PLAN",
  "MAKE THE NEXT MOVE",
];
function updateScroll() {
  scrollQueued = false;
  const scrollable = document.documentElement.scrollHeight - innerHeight;
  root.style.setProperty(
    "--page-progress",
    Math.max(0, Math.min(1, scrollY / Math.max(1, scrollable))),
  );
  const progress = Math.max(
    0,
    Math.min(
      1,
      (scrollY - experience.offsetTop) /
        Math.max(1, experience.offsetHeight - innerHeight),
    ),
  );
  root.style.setProperty("--scene-progress", progress);
  sceneProgress.textContent = `${Math.round(progress * 100)}%`;
  sceneStatus.textContent = statuses[Math.min(3, Math.round(progress * 3))];
  scene?.setProgress(progress);
}
function queueScroll() {
  if (!scrollQueued) {
    scrollQueued = true;
    requestAnimationFrame(updateScroll);
  }
}
addEventListener("scroll", queueScroll, { passive: true });
addEventListener("resize", queueScroll, { passive: true });
updateScroll();
// Dynamic import keeps navigation, filtering and the resume available if WebGL fails.
import("./robot-scene.js")
  .then(({ createRobotScene }) => {
    scene = createRobotScene(document.querySelector("#robot-scene"), paused);
    updateScroll();
  })
  .catch((error) => {
    console.info(
      "The illustrated robot is shown in place of WebGL.",
      error.message,
    );
  });
