// One player for the active and parked Spaces in this window.
(function () {
  "use strict";
  const card = document.getElementById("axis-player");
  const icons = {
    site: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-8 10 0 20q8-10 0-20",
    play: "M7 4l13 8-13 8Z", pause: "M8 5v14M16 5v14",
    more: "M6 14l6-6 6 6", less: "M6 10l6 6 6-6",
    mute: "M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6 M19 6q6 6 0 12",
    unmute: "M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6",
    picture: "M3 4h18v16H3z M11 11h7v6h-7z", dismiss: "M6 6l12 12M6 18L18 6",
    back: "M5 10a8 8 0 1 1 0 6M5 4v6h6", ahead: "M19 10a8 8 0 1 0 0 6M19 4v6h-6"
  };
  let from, sources = [], selected, info = {}, tick, refresh, editing, expanded = false;
  const make = (parent, tag, cls) => {
    const el = document.createElement(tag);
    el.className = cls;
    parent.appendChild(el);
    return el;
  };
  function label(el, text, icon) {
    el.title = text;
    el.setAttribute("aria-label", text);
    if (icon && el.dataset.icon !== icon) {
      el.dataset.icon = icon;
      el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + icons[icon] + '"/></svg>';
    }
  }
  function button(parent, title, icon, fn) {
    const el = make(parent, "button", "ax-button");
    el.type = "button";
    label(el, title, icon);
    el.onclick = fn;
    return el;
  }
  function slider(parent, name, prop, max) {
    const el = make(parent, "input", "player-range");
    el.type = "range";
    el.max = max;
    el.step = "0.01";
    el.setAttribute("aria-label", name);
    el.oninput = () => {
      editing = el;
      if (prop === "seek") elapsed.textContent = clock(+el.value);
      else el.title = Math.round(el.value * 100) + "%";
    };
    el.onchange = () => { editing = null; send({ [prop]: +el.value }); };
    el.onblur = el.onpointercancel = () => { editing = null; };
    return el;
  }
  function send(command) {
    if (selected) MB.send({ cmd: "space", from, edit: { action: "media", tab: selected.tab, command } });
  }
  function clock(seconds) {
    const n = Math.max(0, Math.floor(seconds || 0));
    return Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
  }
  const head = make(card, "div", "player-head");
  const badge = make(head, "div", "player-badge");
  const fallback = make(badge, "span", "player-fallback");
  label(fallback, "Playing site", "site");
  const art = make(badge, "img", "player-art");
  art.alt = "";
  art.draggable = false;
  art.onerror = () => { art.hidden = true; };
  const mute = button(badge, "Mute tab", "mute", () => send("mute"));
  const toggle = button(head, "Play", "play", () => send(info.available ? "toggle" : "focus"));
  const link = button(head, "Go to playing tab", null, () => { if (!gesture?.moved) send("focus"); });
  head.insertBefore(link, toggle);
  link.classList.add("player-title");
  const title = make(link, "span", ""), artist = make(link, "small", "");
  const more = button(head, "More controls", "more", () => { expanded = !expanded; paint(); });
  const bar = document.getElementById("tool-row"), sidebar = document.getElementById("sidebar");
  const origin = document.createComment("media dock");
  card.before(origin);
  let collapsed = false, dock = "auto", gesture = null;
  function position() {
    const where = dock === "auto" ? (collapsed ? "right" : "sidebar") : dock;
    if (where === "sidebar") {
      if (card.parentNode !== sidebar) origin.after(card);
    } else {
      const anchor = document.getElementById(where === "left" ? "tool-spacer-left" : "tool-spacer-right");
      if (card.nextSibling !== anchor) bar.insertBefore(card, anchor);
    }
    if (where !== "sidebar" && card.dataset.dock !== where) {
      expanded = false;
      details.hidden = true;
      label(more, "More controls", "more");
      more.setAttribute("aria-expanded", "false");
    }
    card.dataset.dock = where;
    link.setAttribute("aria-keyshortcuts", "Alt+ArrowLeft Alt+ArrowRight Alt+ArrowDown");
  }
  function move(where) {
    dock = where;
    if (where === "sidebar" && collapsed) MB.send({ cmd: "toggleSidebar" });
    if (where === "sidebar") dock = "auto";
    position();
    paint();
  }
  card.onpointerdown = e => {
    if (e.button !== 0 || e.target.closest("input,button:not(.player-title)")) return;
    gesture = { x: e.clientX, y: e.clientY, moved: false };
    gesture.handle = e.target.closest(".player-title") || card;
    gesture.handle.setPointerCapture(e.pointerId);
  };
  card.onpointermove = e => {
    if (!gesture || !gesture.handle.hasPointerCapture(e.pointerId)) return;
    if (!gesture.moved && Math.hypot(e.clientX - gesture.x, e.clientY - gesture.y) < 5) return;
    gesture.moved = true;
    const bounds = sidebar.getBoundingClientRect();
    const dest = e.clientY <= bar.getBoundingClientRect().bottom + 8
      ? (e.clientX < window.innerWidth / 2 ? "left" : "right")
      : (e.clientX >= bounds.left && e.clientX <= bounds.right ? "sidebar" : "");
    gesture.dest = dest;
    document.documentElement.dataset.playerTarget = dest;
  };
  function stopMove(cancel) {
    delete document.documentElement.dataset.playerTarget;
    const current = gesture;
    if (current?.moved && current.dest && !cancel) move(current.dest);
    setTimeout(() => { if (gesture === current) gesture = null; }, 0);
  }
  card.onpointerup = () => stopMove(false);
  card.onpointercancel = () => stopMove(true);
  link.onkeydown = e => {
    if (!e.altKey) return;
    if (e.key === "ArrowDown") { e.preventDefault(); move("sidebar"); return; }
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      move(e.key === "ArrowLeft" ? "left" : "right");
    }
  };
  window.addEventListener("blur", () => { if (gesture) stopMove(true); });
  const seek = slider(card, "Playback position", "seek", 1);
  const details = make(card, "div", "player-details");
  const transport = make(details, "div", "player-line");
  const back = button(transport, "Back 10 seconds", "back", () => send({ seek: +seek.value - 10 }));
  const elapsed = make(transport, "span", "player-clock");
  const ahead = button(transport, "Forward 10 seconds", "ahead", () => send({ seek: +seek.value + 10 }));
  const rate = button(transport, "Playback speed", null, () => {
    const next = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].find(v => v > info.rate);
    send({ rate: next || 0.5 });
  });
  const sound = make(details, "div", "player-line");
  const soundLabel = make(sound, "small", "player-level");
  const volume = slider(sound, "Volume", "volume", 1);
  const pip = button(sound, "Picture in picture", "picture", () => {
    send("picture");
    clearTimeout(refresh);
    refresh = setTimeout(() => send("status"), 600);
  });
  head.insertBefore(pip, more);
  const cycle = button(sound, "Next media source", null, () => {
    manual = true;
    select(sources[(sources.indexOf(selected) + 1) % sources.length]);
    choices();
  });
  const dismiss = button(card, "Hide player for this tab", "dismiss", () => send("dismiss"));
  dismiss.classList.add("player-dismiss");
  const list = make(details, "div", "player-sources");
  let sampledAt = 0;
  function progress() {
    if (!selected || seek.hidden || editing === seek) return;
    const dt = selected.playing && !info.paused ? (performance.now() - sampledAt) / 1000 : 0;
    seek.value = Math.min(info.duration, info.time + dt * info.rate);
    elapsed.textContent = clock(+seek.value);
    seek.setAttribute("aria-valuetext", elapsed.textContent + " of " + clock(info.duration));
    seek.title = elapsed.textContent + " / " + clock(info.duration);
  }
  function paint() {
    const space = selected.spaceName;
    const name = info.title || selected.title || selected.host;
    title.textContent = name;
    card.dataset.kind = info.video ? "video" : "audio";
    const image = info.artwork || selected.favicon;
    if (image && art.getAttribute("src") !== image) {
      art.hidden = false;
      art.src = image;
    } else if (!image) {
      art.hidden = true;
      art.removeAttribute("src");
    }
    art.classList.toggle("cover", !!info.artwork);
    artist.textContent = [info.video ? (info.floating ? "Floating video" : "Video") : info.artist || selected.host,
      info.video ? selected.host : space].filter(Boolean).join(" · ");
    label(link, "Open " + name + " · " + artist.textContent);
    label(toggle, !info.available ? "Open media tab" : info.paused ? "Play" : "Pause",
      (info.available ? !info.paused : selected.playing) ? "pause" : "play");
    label(more, expanded ? "Fewer controls" : "More controls", expanded ? "less" : "more");
    more.setAttribute("aria-expanded", expanded);
    details.hidden = !expanded;
    label(mute, selected.muted ? "Unmute tab" : "Mute tab", selected.muted ? "unmute" : "mute");
    volume.hidden = soundLabel.hidden = !info.available;
    soundLabel.textContent = selected.muted ? "Muted" : Math.round((info.volume ?? 1) * 100) + "%";
    if (editing !== volume) volume.value = info.volume ?? 1;
    pip.hidden = !info.video;
    pip.disabled = !info.picture;
    label(pip, !info.picture ? "Picture in picture unavailable for this video" : info.floating ? "Exit picture in picture" : "Picture in picture", "picture");
    transport.hidden = !info.available;
    seek.hidden = back.hidden = ahead.hidden = !(info.duration > 0);
    if (!seek.hidden) seek.max = info.duration;
    else elapsed.textContent = "Live";
    rate.textContent = (info.rate || 1) + "×";
    progress();
  }
  function select(source) {
    clearInterval(tick);
    clearTimeout(refresh);
    selected = source;
    editing = null;
    info = {};
    card.hidden = !source;
    if (!source) { expanded = false; return; }
    paint();
    send("status");
    // Only the chosen playing tab is sampled. Interpolate between samples locally.
    sampledAt = performance.now();
    if (source.playing) tick = setInterval(() => {
      if (document.hidden || editing) return;
      progress();
      if (performance.now() - sampledAt >= 4000) send("status");
    }, 1000);
  }
  function choices() {
    list.replaceChildren();
    cycle.hidden = sources.length < 2;
    cycle.textContent = (sources.indexOf(selected) + 1) + "/" + sources.length;
    if (sources.length < 2) return;
    for (const s of sources) {
      const b = button(list, s.title + " · " + s.spaceName, null, () => { manual = true; select(s); choices(); });
      b.textContent = s.title || s.host;
      b.setAttribute("aria-pressed", s.tab === selected.tab);
    }
  }
  let key = "", manual = false;
  window.axisPlayer = {
    render(state) {
      from = state.spaceId;
      const rows = state.media || [];
      if (!rows.length && !selected) return;
      collapsed = !!state.appearance?.sidebarCollapsed;
      position();
      const next = rows.map(s => ({ ...s, spaceName: state.spaces.find(item => item.id === s.space)?.name || "" }));
      const signature = JSON.stringify(next);
      if (signature === key) return;
      key = signature;
      const prior = selected;
      if (!next.some(s => s.tab === prior?.tab)) manual = false;
      const chosen = next.find(s => s.tab === prior?.tab);
      const started = next.find(s => s.playing && !sources.some(old => old.tab === s.tab && old.playing));
      sources = next;
      const current = (!chosen?.playing && started) || chosen || next.find(s => s.playing) || next[0];
      if (current?.tab !== prior?.tab || current?.playing !== prior?.playing) {
        const previous = info;
        select(current);
        if (current && current.tab === prior?.tab && !current.playing) {
          info = { ...previous, paused: true };
          paint();
        }
      } else if (current) { selected = current; paint(); }
      choices();
      // Probe newly audible peers once. An existing music card must not swallow a new video.
      if (!manual && !info.video) {
        for (const s of next) if (s.playing && s.tab !== selected?.tab) {
          MB.send({cmd: "space", from, edit: {action: "media", tab: s.tab, command: "status"}});
        }
      }
    },
    receive(id, data) {
      if (id !== selected?.tab) {
        const video = sources.find(s => s.tab === id && s.playing);
        if (!video || manual || info.video || !data?.video || data.paused) return;
        select(video);
        choices();
      }
      const number = (v, fallback) => Number.isFinite(v) ? v : fallback;
      info = {
        available: data?.available === true, paused: !!data?.paused,
        video: data?.video === true,
        artwork: data?.video ? "" : typeof data?.artwork === "string"
          ? (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(data.artwork) ? data.artwork : "") : info.artwork,
        title: typeof data?.title === "string" ? data.title : "",
        artist: typeof data?.artist === "string" ? data.artist : "",
        time: number(data?.time, 0), duration: number(data?.duration, 0),
        rate: number(data?.rate, 1), volume: number(data?.volume, 1),
        picture: !!data?.picture, floating: !!data?.floating
      };
      sampledAt = performance.now();
      paint();
    }
  };
})();
