// Short, spatialised Foley. No network requests or audio graph before opt-in.
const resonance = (() => {
  const button = document.querySelector(".sound");
  const bars = [...button.querySelectorAll("i")];
  const quietMotion = matchMedia("(prefers-reduced-motion:reduce)");
  const Audio = window.AudioContext || window.webkitAudioContext;
  let ctx,
    master,
    air,
    analyser,
    spectrum,
    meterFrame,
    until = 0;
  let on = false,
    pan = 0;
  const last = new Map();
  const notes = [293.66, 369.99, 440, 493.88, 587.33, 739.99, 880];
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const enabled = () => on && !document.hidden && ctx.state === "running";
  function setup() {
    ctx = new Audio();
    master = ctx.createGain();
    master.gain.value = 0;
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -19;
    limit.knee.value = 10;
    limit.ratio.value = 5;
    analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.63;
    spectrum = new Uint8Array(analyser.frequencyBinCount);
    master.connect(limit).connect(analyser).connect(ctx.destination);
    air = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const samples = air.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }
  // The logo reads five frequency bands and comes to rest in silence.
  function meter() {
    meterFrame = 0;
    if (!enabled() || quietMotion.matches || ctx.currentTime > until) {
      for (const bar of bars) bar.style.transform = "";
      return;
    }
    analyser.getByteFrequencyData(spectrum);
    [2, 4, 7, 14, 27].forEach((bin, i) => {
      bars[i].style.transform =
        "scaleY(" +
        (0.55 + Math.max(spectrum[bin], spectrum[bin - 1]) / 146) +
        ")";
    });
    meterFrame = requestAnimationFrame(meter);
  }
  // A filtered noise impulse for friction, or a pitched partial for contact.
  function voice(
    kind,
    hz,
    to,
    level,
    length,
    attack = 0.004,
    delay = 0,
    position = pan,
  ) {
    const t = ctx.currentTime + delay,
      end = t + length;
    const env = ctx.createGain();
    let source, pitch;
    if (kind === "air") {
      source = ctx.createBufferSource();
      source.buffer = air;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = 1.9;
      pitch = filter.frequency;
      source.connect(filter).connect(env);
    } else {
      source = ctx.createOscillator();
      source.type = kind;
      pitch = source.frequency;
      source.connect(env);
    }
    pitch.setValueAtTime(hz, t);
    pitch.exponentialRampToValueAtTime(to, end);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(level, t + attack);
    env.gain.exponentialRampToValueAtTime(0.00001, end);
    if (ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = position;
      env.connect(panner).connect(master);
    } else env.connect(master);
    if (kind === "air") source.start(t, Math.random());
    else source.start(t);
    source.stop(end + 0.01);
    until = Math.max(until, end + 0.12);
    if (!meterFrame && !quietMotion.matches)
      meterFrame = requestAnimationFrame(meter);
  }
  function cue(type, n = 0) {
    if (!enabled()) return;
    const now = ctx.currentTime;
    const cooldown = {
      hover: 0.066,
      tick: 0.049,
      letter: 0.078,
      servo: 0.07,
      slide: 0.072,
      paper: 0.12,
      scan: 0.09,
      open: 0.15,
      arrival: 0.22,
    };
    if (now - (last.get(type) ?? -1) < (cooldown[type] ?? 0.045)) return;
    last.set(type, now);
    const note = notes[Math.abs(Math.round(n)) % notes.length];
    switch (type) {
      case "power":
      case "success":
        [440, 659.25, 880].forEach((f, i) =>
          voice(
            "sine",
            f * 0.99,
            f,
            0.085 - i * 0.017,
            0.49,
            0.012,
            0.066 * i,
            (i - 1) * 0.22,
          ),
        );
        break;
      case "letter":
      case "hover":
        voice("sine", note * 2.02, note * 2, 0.036, 0.155);
        voice("air", 4300, 1450, 0.061, 0.082);
        break;
      case "tick":
        voice("triangle", 1250 + 120 * (n % 3), 550, 0.021, 0.048, 0.002);
        break;
      case "press":
        voice("air", 3500, 660, 0.17, 0.09);
        voice("sine", 264, 84, 0.091, 0.125);
        break;
      case "dock":
        voice("sine", 130, 55, 0.155, 0.24, 0.009, 0, 0);
        voice("air", 2540, 730, 0.17, 0.12, 0.004, 0.017, 0);
        voice("sine", 588, 587, 0.034, 0.32, 0.009, 0.028, 0);
        break;
      case "study":
      case "arrival":
        voice("sine", note * 0.98, note, 0.044, 0.47, 0.031, 0, 0);
        voice("sine", note * 1.5, note * 1.5, 0.018, 0.38, 0.029, 0.06, 0.21);
        break;
      case "paper":
      case "pen":
        for (let i = 0; i < 3; i++)
          voice(
            "air",
            1750 + i * 850,
            540 + i * 280,
            type === "pen" ? 0.045 : 0.12,
            0.38,
            0.056,
            i * (type === "pen" ? 0.23 : 0.066),
          );
        break;
      case "scan":
        voice("air", 1800, 4700, 0.043, 0.165, 0.026);
        voice("sine", note * 2, note * 1.5, 0.015, 0.157);
        break;
      case "servo":
      case "slide": {
        const f = 82 + clamp(n) * 155;
        voice("air", f * 4.1, f * 2, 0.025 + 0.112 * n, 0.31, 0.053, 0, 0);
        if (type === "servo") {
          voice(
            "triangle",
            f * 2,
            f * 1.91,
            0.013 + 0.012 * n,
            0.28,
            0.048,
            0,
            -0.18,
          );
          voice("sine", f * 0.55, f * 0.51, 0.049, 0.3, 0.038, 0, 0.12);
        }
        break;
      }
      case "close":
      case "open":
      case "iris": {
        const up = type !== "close",
          big = type === "iris";
        voice(
          "air",
          up ? 350 : 2350,
          up ? 3100 : 360,
          big ? 0.235 : 0.134,
          big ? 0.83 : 0.52,
          big ? 0.225 : 0.108,
          0,
          0,
        );
        voice(
          "sine",
          up ? 71 : 221,
          up ? 211 : 73,
          big ? 0.126 : 0.067,
          big ? 0.78 : 0.42,
          0.093,
          0,
          0,
        );
        if (big)
          for (let i = 0; i < 6; i++)
            voice(
              "air",
              3200 - i * 250,
              910,
              0.103,
              0.105,
              0.003,
              0.052 * i,
              (i - 3) * 0.16,
            );
        break;
      }
    }
  }
  function setSound(value) {
    on = value;
    button.setAttribute("aria-pressed", String(on));
    button.querySelector("span").textContent = on ? "Sound on" : "Sound off";
    if (ctx) master.gain.setTargetAtTime(on ? 0.68 : 0, ctx.currentTime, 0.009);
  }
  if (!Audio) button.hidden = true;
  button.onclick = async () => {
    if (on) {
      setSound(false);
      return;
    }
    try {
      if (!ctx) setup();
      setSound(true);
      await ctx.resume();
      cue("power");
    } catch {
      setSound(false);
      button.title = "Audio unavailable";
    }
  };
  document.addEventListener("visibilitychange", () => {
    if (ctx)
      master.gain.setTargetAtTime(enabled() ? 0.68 : 0, ctx.currentTime, 0.012);
  });
  const interactive =
    "a,button,input,video,.signature,.t-name .ch,.loupe img,.timeline li,.card,.club img";
  document.addEventListener(
    "pointermove",
    (e) => {
      pan = (clamp(e.clientX / innerWidth) - 0.5) * 1.24;
      if (!enabled() || e.pointerType === "touch") return;
      if (e.target.closest(".t-about,.card-media,.t-name:not(:has(.ch:hover))"))
        cue("scan", Math.floor((12 * e.clientX) / innerWidth));
      if (e.target.closest(".t-projects,.dragging"))
        cue("slide", Math.min(0.65, Math.abs(e.movementX) / 35));
    },
    { passive: true },
  );
  function focus(e) {
    const el = e.target.closest(interactive);
    if (!el || el === button || el.contains(e.relatedTarget)) return;
    if (el.matches(".ch")) cue("letter", el.textContent.charCodeAt(0));
    else if (el.matches(".t-projects,.t-about,.collab a,.card")) cue("paper");
    else cue("hover", el.textContent.trim().length);
  }
  document.addEventListener("pointerover", (e) => {
    if (e.pointerType === "mouse") focus(e);
  });
  document.addEventListener("pointerout", (e) => {
    if (!enabled() || e.pointerType !== "mouse") return;
    const item = e.target.closest(
      ".t-about,.t-projects,.card,.collab,.chips a,.bar nav a,.timeline li",
    );
    if (item && !item.contains(e.relatedTarget)) cue("tick", 1);
  });
  document.addEventListener("focusin", (e) => {
    if (e.target.matches(":focus-visible")) focus(e);
  });
  document.addEventListener(
    "pointerdown",
    (e) => {
      const el = e.target.closest(interactive);
      if (el && el !== button) cue("press");
    },
    true,
  );
  document.addEventListener(
    "click",
    (e) => {
      const el = e.target.closest(interactive);
      if (!el || el === button) return;
      if (!e.detail) cue("press");
      if (el.matches(".full,.video-toggle,video"))
        cue("study", el.textContent === "Play" ? 0 : 3);
      else cue("tick");
    },
    true,
  );
  document.addEventListener("input", (e) => {
    if (e.target.matches("input[type=range]"))
      cue("tick", Math.floor(e.target.value / 25));
  });
  document.addEventListener("fullscreenchange", () =>
    cue(document.fullscreenElement ? "open" : "close"),
  );
  let previous;
  function travel(y, index, q, side, section, cutting) {
    const time = performance.now();
    const prev = previous;
    previous = { y, index, q, side, section, time };
    if (!enabled() || !prev || cutting || quietMotion.matches) return;
    const dx = index - prev.index,
      dy = y - prev.y;
    const velocity =
      Math.max(
        Math.abs(dy),
        Math.abs(dx) * innerHeight,
        Math.abs(side - prev.side),
      ) / Math.max(16, time - prev.time);
    if (velocity > 0.016)
      cue(q !== prev.q ? "servo" : "slide", clamp(velocity / 1.2));
    if (section !== prev.section)
      cue(
        "arrival",
        ["", "research", "papers", "projects", "about"].indexOf(section),
      );
    if (
      Math.floor(index * 8) !== Math.floor(prev.index * 8) ||
      Math.floor(side / 68) !== Math.floor(prev.side / 68)
    )
      cue("tick", Math.round(index * 8 + side / 68));
    if (q > 0.61 && prev.q <= 0.61) cue("open");
    if (q <= 0.61 && prev.q > 0.61) cue("close");
  }
  return { cue, travel };
})();
