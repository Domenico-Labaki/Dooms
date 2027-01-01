// Trusted chrome. Only literal paths below become SVG. All saved text uses textContent.
(function () {
  "use strict";
  var paths = {
    folder: "M3 6q0-2 2-2h5l2.5 3H19q2 0 2 2v9q0 2-2 2H5q-2 0-2-2z",
    study: "M2 9l10-5 10 5-10 5zM6 11v5q6 5 12 0v-5M22 9v7",
    code: "m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16",
    home: "M3 10l9-8 9 8v10H3ZM10 20v-6h4v6",
    book: "M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1ZM12 6v14",
    star: "m12 2 3.1 6.4 7 .9-5 5 1.2 7-6.3-3.4-6.3 3.4 1.2-7-5-5 7-.9Z",
    globe: "M3 12h18M12 3c-6 4-6 14 0 18 6-4 6-14 0-18M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
    box: "M2 8l10-5 10 5-10 5ZM2 12l10 5 10-5M2 16l10 5 10-5",
    file: "M5 3h9l5 5v13H5ZM14 3v6h5M9 13h6m-6 4h5",
    terminal: "M4 6l6 6-6 6m9 0h7",
    work: "M3 7h18v13H3ZM9 7V4h6v3M3 12h18M12 11v3",
    mail: "M2 5h20v14H2ZM2 5l10 8L22 5",
    calendar: "M3 5h18v16H3ZM3 10h18M8 3v4m8-4v4M8 15h3",
    inbox: "M2 14l4-10h12l4 10v6H2ZM2 14h6l2 3h4l2-3h6",
    chart: "M4 20V9h4v11m2 0V4h4v16m2 0V12h4v8M2 20h20",
    wallet: "M20 8H4a2 2 0 0 1 0-4h14v4M2 6v14h18V8M21 12h-6v4h6Z",
    card: "M2 5h20v14H2ZM2 10h20M6 15h4",
    shop: "M4 7h16l1 14H3ZM8 10V6a4 4 0 0 1 8 0v4",
    gift: "M4 12v9h16v-9M2 8h20v4H2ZM12 21V8C1 8 6-4 12 8c6-12 11 0 0 0",
    tag: "M3 3h9l10 10-9 9L3 12ZM8 8h.1",
    heart: "M12 21C-9 7 7-2 12 7c5-9 21 0 0 14Z",
    music: "M9 17V6l11-3v12M9 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0M20 15a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
    play: "M6 3l15 9-15 9Z",
    film: "M3 4h18v16H3ZM7 4v16M17 4v16M3 9h4m10 0h4M3 15h4m10 0h4",
    camera: "M2 7h5l2-3h6l2 3h5v13H2ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
    photo: "M3 3h18v18H3ZM3 17l6-6 4 4 3-3 5 5M15 7h.1",
    pen: "M3 21l1-5L17 3l4 4L8 20ZM14 6l4 4",
    brush: "M8 14L19 3l2 2-9 12M8 14c-5 0-2 5-6 6 9 3 14-5 6-6Z",
    diamond: "M2 9l5-6h10l5 6-10 12ZM2 9h20M12 3L8 9l4 12 4-12Z",
    coffee: "M3 8h14v6a7 7 0 0 1-14 0ZM17 9h2a3 3 0 0 1 0 6h-2M7 3v2m5-2v2",
    moon: "M20 15A9 9 0 0 1 9 3a9.4 9.4 0 1 0 11 12Z",
    sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1",
    cloud: "M7 19a5 5 0 1 1 0-10 7 7 0 0 1 13 2 4 4 0 0 1-2 8Z",
    bolt: "M14 2L4 14h7l-1 8 10-12h-7Z",
    leaf: "M20 3C14 7 1 2 5 18c15 5 17-7 15-15ZM3 21l11-11",
    pine: "M12 2l-7 9h4l-6 7h18l-6-7h4ZM12 18v4",
    mountains: "M2 20L11 4l5 9 2-4 5 11ZM8 10l3 2 3-2",
    tent: "M2 20L14 3M10 3l12 17H2M9 20l3-5 3 5",
    boat: "M2 14l10-4 10 4-4 6H6ZM6 12V6h12v6M12 6V2",
    plane: "M2 10l20-8-8 20-3-9ZM11 13L22 2",
    flag: "M5 22V3c5-3 9 3 15 0v11c-6 3-10-3-15 0",
    map: "M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3ZM9 3v15M15 6v15",
    pin: "M12 22S4 14 4 10a8 8 0 0 1 16 0c0 4-8 12-8 12ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
    compass: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM16 8l-2 6-6 2 2-6Z",
    lab: "M8 3h8M10 3v7L3 21h18l-7-11V3M7 15h10",
    pulse: "M2 12h5l3-9 4 18 3-9h5",
    shield: "M12 2l9 4c0 9-3 13-9 16-6-3-9-7-9-16Z",
    lock: "M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3M12 14v3",
    monitor: "M2 4h20v13H2ZM12 17v4M7 21h10",
    phone: "M6 2h12v20H6ZM11 18h2",
    server: "M3 4h18v6H3ZM3 14h18v6H3ZM7 7h1M7 17h1",
    grid: "M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z",
    branch: "M6 3v18M6 15c0-6 12 1 12-8M15 4a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
    list: "M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1",
    check: "M3 3h18v18H3ZM7 12l3 3 7-7",
    clock: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v6l4 2",
    hourglass: "M5 3h14v3l-6 6 6 6v3H5v-3l6-6-6-6Z",
    crown: "M3 6l5 5 4-8 4 8 5-5-2 13H5ZM5 15h14",
    game: "M7 6h10q4 0 5 12-2 4-6-2H8q-4 6-6 2Q3 6 7 6ZM6 11h4M8 9v4M15 12h.2M18 10h.2",
    person: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 7 0 0 1 16 0Z",
    plus: "M4 12h16M12 4v16",
    details: "M3 4h18v16H3ZM3 9h18",
    close: "M5 5l14 14M5 19 19 5",
    right: "M9 5l7 7-7 7",
    down: "M5 9l7 7 7-7",
    save: "M4 12l5 5L20 6",
    bookmark: "M6 4q0-1 1-1h10q1 0 1 1v17l-6-4-6 4Z",
    settings: "M21 12Q21 3 12 3a9 9 0 100 18q3 0 2-3-1-3 3-3 4 0 4-3ZM7 11h.2M11 7h.2m4.8 2h.2"
  };
  var choices = ["folder", "study", "code", "home", "book", "star", "globe", "box", "file", "terminal", "work", "mail", "calendar", "inbox", "chart", "wallet", "card", "shop", "gift", "tag", "heart", "music", "play", "film", "camera", "photo", "pen", "brush", "diamond", "coffee", "moon", "sun", "cloud", "bolt", "leaf", "pine", "mountains", "tent", "boat", "plane", "flag", "map", "pin", "compass", "lab", "pulse", "shield", "lock", "monitor", "phone", "server", "grid", "branch", "list", "check", "clock", "hourglass", "crown", "game", "person"];
  var byId = function (id) { return document.getElementById(id); };
  var active = null, last = "", selected = null, position = null, collapsed = false;
  var state, space, renderIcon;

  function node(tag, cls, text) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  }

  function glyph(name) {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    var p = document.createElementNS(svg.namespaceURI, "path");
    p.setAttribute("d", paths[name] || paths.folder);
    svg.appendChild(p);
    return svg;
  }

  function button(label, name, fn) {
    var b = node("button", "ax-button");
    b.type = "button";
    b.title = label;
    b.setAttribute("aria-label", label);
    if (name) b.appendChild(glyph(name));
    b.addEventListener("click", fn);
    return b;
  }

  function edit(value) {
    MB.send({ cmd: "space", from: active, edit: value });
  }

  function picker(parent, value, choose) {
    var row = node("div", "ax-icons");
    choices.forEach(function (icon) {
      var b = button(MB.t("axis.icon") + " · " + icon[0].toUpperCase() + icon.slice(1), icon, function () {
        row.querySelectorAll("button").forEach(function (el) { el.setAttribute("aria-pressed", el === b); });
        choose(icon);
      });
      b.setAttribute("aria-pressed", value === icon);
      row.appendChild(b);
    });
    parent.appendChild(row);
  }

  function details(mode) {
    var box = byId("axis-edit");
    box.replaceChildren();
    box.hidden = !mode;
    if (!mode) return;
    var create = mode === "create";
    var title = node("div", "ax-row");
    title.append(node("strong", "ax-grow", MB.t(create ? "axis.create" : "axis.details")),
      button(MB.t("chrome.close"), "close", function () { details(""); }));
    var form = node("form", "ax-form");
    var line = node("div", "ax-row");
    var color = node("input");
    color.type = "color";
    color.value = space.accent;
    color.title = MB.t("axis.color");
    color.setAttribute("aria-label", color.title);
    var input = node("input", "ax-grow");
    input.maxLength = 48;
    input.required = true;
    input.placeholder = MB.t("axis.name");
    input.setAttribute("aria-label", input.placeholder);
    input.value = create ? "" : space.name;
    var name = create ? "folder" : space.icon;
    var submit = button(MB.t("axis.apply"), "save", function () {});
    submit.type = "submit";
    line.append(color, input, submit);
    form.append(line);
    var isolation = node("input");
    isolation.type = "checkbox";
    if (create && state.supportsIsolation) {
      var choice = node("label", "ax-row");
      choice.append(isolation, node("span", "", "Isolated profile · separate window"));
      form.append(choice);
    }
    picker(form, name, function (icon) { name = icon; });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!input.value.trim()) return;
      var change = { action: create ? "create" : "rename", name: input.value.trim(), icon: name, accent: color.value };
      if (create) change.isolated = isolation.checked;
      edit(change);
      details("");
    });
    form.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.stopPropagation(); details(""); }
    });
    box.append(title, form);
    if (!create && state.spaces.length < 12) {
      var add = button(MB.t("axis.create"), "plus", function () { details("create"); });
      add.append(node("span", "", MB.t("axis.create")));
      box.appendChild(add);
    }
    if (!create) {
      const remove = button("Delete Space", null, confirmDelete);
      remove.textContent = "Delete Space";
      remove.classList.add("ax-danger");
      remove.disabled = !state.spaces.some(s => !s.isolated && s.id !== active);
      if (remove.disabled) remove.title = "Keep at least one shared Space";
      box.appendChild(remove);
    }
    input.select();
  }

  function confirmDelete() {
    const box = byId("axis-edit");
    const targets = state.spaces.filter(s => !s.isolated && s.id !== active);
    if (!targets.length) return;
    const counts = { tabs: state.tabs.length, folders: state.folders.length,
      bookmarks: state.spaceBookmarkCount ?? state.bookmarksBar.length };
    const label = (n, what) => n + " " + what + (n === 1 ? "" : "s");
    const summary = node("p", "", [label(counts.tabs, "tab"), label(counts.bookmarks, "bookmark"),
      label(counts.folders, "folder")].join(" · "));
    const select = node("select");
    select.setAttribute("aria-label", "What to do with the contents");
    for (const target of targets) select.add(new Option("Move to " + target.name, String(target.id)));
    select.add(new Option("Delete contents permanently", ""));
    const notice = node("p");
    const actions = node("div", "ax-row");
    const cancel = button("Cancel", null, function () { details("edit"); });
    cancel.textContent = "Cancel";
    const submit = button("Confirm deletion", null, function () {
      submit.disabled = true;
      edit({ action: "delete", destination: select.value ? Number(select.value) : null, ...counts });
    });
    submit.classList.add("ax-danger");
    function describe() {
      submit.textContent = select.value ? "Move & delete" : "Delete forever";
      submit.setAttribute("aria-label", submit.textContent);
      submit.title = submit.textContent;
      notice.textContent = select.value
        ? "Move tabs and bookmarks first. Existing bookmarks win for duplicate URLs."
        : "The tabs, bookmarks and folders in this Space will be removed. This cannot be undone.";
    }
    select.addEventListener("change", describe);
    describe();
    actions.append(cancel, submit);
    box.replaceChildren(node("strong", "", "Delete “" + space.name + "”?"), summary, select, notice, actions);
    box.scrollTop = 0;
    select.focus({preventScroll:true});
  }

  function saved(item, compact) {
    var title = item.title || MB.hostOf(item.url) || item.url;
    var b = button(title, null, function (e) {
      MB.send({ cmd: "openLink", url: item.url, shift: e.shiftKey });
    });
    b.title = title + "\n" + item.url;
    b.classList.add(compact ? "ax-tile" : "ax-link");
    var icon = node("span", "tab-icon");
    renderIcon(icon, item, false);
    b.appendChild(icon);
    if (!compact) {
      b.dataset.url = item.url;
      b.dataset.destination = item.folderId || 0;
      b.append(node("span", "ax-grow", title));
      b.addEventListener("contextmenu", function (e) {
        e.preventDefault();
        MB.send({ cmd: "toolbarContextMenu", bookmark: item.url, x: e.clientX, y: e.clientY });
      });
    }
    return b;
  }

  function bookmarks() {
    var tree = byId("axis-saved");
    tree.replaceChildren();
    var top = node("div", "ax-row ax-label");
    var fold = button(MB.t("chrome.bookmarks"), collapsed ? "right" : "down", function () {
      collapsed = !collapsed;
      bookmarks();
      tree.querySelector("button").focus({ preventScroll: true });
    });
    fold.setAttribute("aria-expanded", !collapsed);
    fold.classList.add("ax-grow");
    fold.append(node("span", "ax-grow", MB.t("chrome.bookmarks")));
    top.append(fold, button(MB.t("chrome.bookmarks"), "bookmark", function () {
      MB.send({ cmd: "openPage", page: "bookmarks" });
    }));
    tree.appendChild(top);
    if (collapsed) return;
    var folders = new Map(), items = new Map(), seen = new Set();
    function put(map, key, row) {
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(row);
    }
    state.folders.forEach(function (f) { put(folders, f.parentId || 0, f); });
    state.bookmarksBar.forEach(function (b) { put(items, b.folderId || 0, b); });
    function branch(parent, id, depth) {
      if (depth > 32) return;
      (folders.get(id) || []).forEach(function (f) {
        if (seen.has(f.id)) return;
        seen.add(f.id);
        var open = space.expanded.indexOf(f.id) >= 0, icon = space.icons[f.id] || "folder";
        var row = node("div", "ax-row ax-folder");
        row.dataset.destination = f.id;
        var customize = button(MB.t("axis.icon"), icon, function () {
          selected = selected === f.id ? null : f.id;
          bookmarks();
          var first = tree.querySelector(".ax-icons button");
          if (first) first.focus({ preventScroll: true });
        });
        var b = button(f.name, null, function () {
          selected = null;
          edit({ action: "folder", folder: f.id, expanded: !open, icon: icon });
        });
        b.classList.add("ax-grow");
        b.dataset.folder = f.id;
        b.setAttribute("aria-expanded", open);
        b.append(node("span", "ax-grow", f.name), glyph(open ? "down" : "right"));
        row.append(customize, b);
        parent.appendChild(row);
        if (selected === f.id) picker(parent, icon, function (value) {
          selected = null;
          edit({ action: "folder", folder: f.id, expanded: open, icon: value });
          bookmarks();
        });
        if (open) {
          var sub = node("div", "ax-sub");
          sub.dataset.destination = f.id;
          branch(sub, f.id, depth + 1);
          parent.appendChild(sub);
        }
      });
      (items.get(id) || []).forEach(function (item) { parent.appendChild(saved(item, false)); });
    }
    branch(tree, 0, 0);
  }

  function render(next, renderSite) {
    if (window.axisAssistant) window.axisAssistant.update(next);
    var data = next.spaces;
    var root = document.documentElement;
    if (!data || !data.length) {
      root.removeAttribute("data-axis");
      last = "";
      active = null;
      return;
    }
    state = next;
    renderIcon = renderSite;
    var key = JSON.stringify([next.spaceId, data, next.folders, next.bookmarksBar, next.favorites]);
    if (last === key) return;
    last = key;
    var first = active === null;
    var changed = active !== next.spaceId;
    space = data.find(function (item) { return item.id === next.spaceId; }) || data[0];
    active = space.id;
    root.dataset.axis = "";
    if (changed) {
      details("");
      selected = null;
      position = first && !space.scroll ? null : space.scroll;
      collapsed = false;
    }
    byId("axis-name").textContent = space.name;
    var nav = byId("axis-switch");
    var oldFocus = document.activeElement && document.activeElement.dataset.folder;
    nav.replaceChildren();
    data.forEach(function (s) {
      var b = button(s.name + (s.isolated ? " · Isolated window" : ""), s.icon, function () {
        if (active !== s.id) edit({ action: "switch", to: s.id, scroll: Math.max(0, Math.round(byId("sidebar-scroll").scrollTop)) });
      });
      if (s.isolated) b.classList.add("ax-isolated");
      b.setAttribute("aria-pressed", active === s.id);
      nav.appendChild(b);
    });
    byId("axis-details").replaceChildren(button(MB.t("axis.details"), "details", function () {
      if (root.dataset.sidebarCollapsed) MB.send({ cmd: "toggleSidebar" });
      details(byId("axis-edit").hidden ? "edit" : "");
    }));
    var favorites = byId("axis-favorites");
    favorites.replaceChildren();
    next.favorites.forEach(function (item) { favorites.appendChild(saved(item, true)); });
    bookmarks();
    nav.onwheel = function (event) {
      if (event.ctrlKey || !event.deltaY || nav.scrollWidth <= nav.clientWidth) return;
      event.preventDefault();
      nav.scrollLeft += event.deltaY;
    };
    // Avoid forcing layout halfway through the first shell render.
    if (first) requestAnimationFrame(revealCurrent);
    else revealCurrent();
    if (oldFocus && !changed) {
      var focused = byId("axis-saved").querySelector('[data-folder="' + Number(oldFocus) + '"]');
      if (focused) focused.focus({ preventScroll: true });
    }
    if (position !== null) {
      var scroll = byId("sidebar-scroll");
      scroll.scrollTop = position;
      if (scroll.scrollTop >= position - 1) position = null;
    }
  }
  function revealCurrent() {
    const nav = byId("axis-switch");
    const current = nav.querySelector('[aria-pressed="true"]');
    if (current && nav.scrollWidth > nav.clientWidth) {
      nav.scrollLeft += current.getBoundingClientRect().left - nav.getBoundingClientRect().left -
        (nav.clientWidth - current.offsetWidth) / 2;
    }
  }
  function deleteError(message) {
    confirmDelete();
    const warning = node("p", "ax-danger", message);
    warning.setAttribute("role", "alert");
    byId("axis-edit").prepend(warning);
  }
  window.axisSpaces = { render: render, deleteError: deleteError, revealCurrent: revealCurrent, isolationError: function () {
    details("edit");
    byId("axis-edit").append(node("p", "", "Could not open an isolated window."));
  } };
})();

(function () {
  "use strict";
  const get = id => document.getElementById(id);
  const root = document.documentElement, toggle = get("axis-chat"), panel = get("axis-assistant");
  const task = get("axis-task"), drafts = new Map(), chats = new Map();
  const articles = new Map();
  let researchPanel, address, read, result, include, excerpt, takeOver, forget;
  let state, space, floating = false, external = false, review, phase = "", lastSize = "", signature = "";
  let draft, mode, recipient, send, cancel, list, history, label, approval, pairing, clear;
  function el(tag, text, cls) {
    const x = document.createElement(tag);
    if (text) x.textContent = text;
    if (cls) x.className = cls;
    return x;
  }
  function button(text, fn) {
    const b = el("button", text, "ax-button");
    b.type = "button";
    b.addEventListener("click", fn);
    return b;
  }
  function ask(request) {
    if (space) MB.send({ cmd: "assistant", from: space, request });
  }
  function resize() {
    if (!space) return;
    const width = panel.hidden ? 0 : Math.round(panel.getBoundingClientRect().width);
    const float = floating || window.innerWidth < 850;
    const size = width + "/" + float;
    if (size === lastSize) return;
    lastSize = size;
    root.style.setProperty("--axis-assistant", (float ? 0 : width) + "px");
    panel.classList.toggle("floating", float);
    ask({ action: "panel", width: width, floating: float });
  }
  function open(show) {
    if (!draft) build();
    panel.hidden = !show;
    toggle.setAttribute("aria-expanded", String(show));
    if (show) {
      options();
      (external ? pairing : draft).focus();
    }
    resize();
  }
  function options() {
    if (!draft || !state) return;
    const tabs = state.tabs.filter(t => /^https?:\/\//.test(t.url) && !t.loading);
    const key = JSON.stringify([space, state.activeId, tabs.map(t => [t.id, t.url, t.title])]);
    if (signature === key) return;
    signature = key;
    const saved = Array.from(list.querySelectorAll("input:checked")).map(x => x.dataset.url);
    list.replaceChildren();
    tabs.sort((a, b) => Number(b.id === state.activeId) - Number(a.id === state.activeId));
    for (const t of tabs) {
      const row = el("label"), check = el("input");
      check.type = "checkbox";
      check.value = String(t.id);
      check.dataset.url = t.id + "@" + t.url;
      check.checked = saved.includes(check.dataset.url);
      row.append(check, el("span", (t.id === state.activeId ? "Current · " : "") + (t.title || MB.hostOf(t.url))));
      row.title = t.url;
      list.append(row);
    }
    if (!tabs.length) list.append(el("p", "Open a web page to add context."));
  }
  function log(who, text) {
    if (!text) return;
    const entries = chats.get(space) || [];
    chats.set(space, entries.concat([[who, text]]).slice(-20));
    render();
  }
  function render() {
    if (!draft) return;
    const busy = ["review", "working", "capture", "reading"].includes(phase);
    panel.classList.toggle("busy", busy);
    const article = articles.get(space);
    address.disabled = read.disabled = include.disabled = takeOver.disabled = forget.disabled = busy;
    result.hidden = !article;
    researchPanel.hidden = !!review;
    read.textContent = phase === "reading" ? "Reading…" : "Read";
    if (excerpt.textContent !== (article?.text || "")) excerpt.textContent = article?.text || "";
    takeOver.title = article?.url || "";
    result.firstChild.textContent = article?.url || "";
    draft.disabled = pairing.disabled = recipient.disabled = clear.disabled = busy;
    list.querySelectorAll("input").forEach(c => { c.disabled = busy; });
    draft.hidden = external;
    pairing.hidden = !external;
    cancel.hidden = !busy;
    send.hidden = busy && !review;
    approval.replaceChildren();
    approval.hidden = !review;
    recipient.textContent = external ? "External" : "Codex";
    send.textContent = review ? "Allow once" : external ? "Review" : "Send";
    label.textContent = external ? "Share once with a paired local agent." : "ChatGPT via Codex · Up to four recent turns in this Space";
    history.replaceChildren();
    const entries = chats.get(space) || [];
    if (!entries.length) {
      history.append(el("strong", "What are you working on?"), el("p", "Ask a question, or select a page below to explain it. Select two pages to compare them."));
    }
    entries.forEach(([who, text]) => {
      const row = el("section");
      row.append(el("strong", who), el("p", text));
      history.append(row);
    });
    if (review) {
      const target = review.code ? "local agent " + review.code : "Codex with ChatGPT";
      approval.append(el("strong", "Share this text with " + target + "?"), el("p", "Check for personal information. Page content can be misleading."));
      for (const p of review.pages) approval.append(el("strong", p.site), el("pre", p.text));
    }
    if (phase === "working") history.append(el("p", external ? "Sharing selection…" : "Waiting for Codex…"));
    task.hidden = !busy;
    task.textContent = phase === "reading" ? "Reading public page…" : review ? "Review sharing request" : external ? "External agent" : "Codex · Working";
    history.scrollTop = history.scrollHeight;
  }
  function submit() {
    if (review) {
      ask({action:"confirm", task:review.task});
      return;
    }
    if (["working", "capture", "reading"].includes(phase)) return;
    const tabs = Array.from(list.querySelectorAll("input:checked")).map(e => Number(e.value));
    const research = articles.has(space) && include.checked;
    if (tabs.length + Number(research) > 2) return log(MB.meta.appName, "Select up to two pages.");
    if (external && (!/^[a-f0-9]{10}$/i.test(pairing.value.trim()) || !(tabs.length || research))) return log(MB.meta.appName, "Enter the ten-character pairing code and select one or two pages.");
    if (!external && !draft.value.trim()) return draft.focus();
    phase = "capture";
    render();
    ask({action:"preview", tabs, research, code:external ? pairing.value.trim() : "", prompt:external ? "" : draft.value.trim()});
  }
  function buildResearch() {
    researchPanel = el("details", "", "ax-research");
    address = el("input");
    address.placeholder = "https://…";
    address.setAttribute("aria-label", "Public page URL");
    address.maxLength = 2048;
    address.autocomplete = "off";
    read = button("Read", () => {
      include.checked = false;
      phase = "reading";
      render();
      ask({action:"research", url:address.value.trim()});
    });
    address.addEventListener("keydown", e => {
      if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); read.click(); }
    });
    const line = el("footer");
    line.append(address, read);
    result = el("div");
    excerpt = el("pre");
    include = el("input");
    include.type = "checkbox";
    const attach = el("label");
    attach.append(include, el("span", "Include in next question or share"));
    takeOver = button("Open in my profile", () => {
      const url = articles.get(space)?.url;
      if (url) MB.send({cmd:"openLink", url, shift:false});
    });
    forget = button("Discard", () => {
      articles.delete(space);
      address.value = "";
      include.checked = false;
      ask({action:"forgetResearch"});
      render();
    });
    result.append(el("strong"), excerpt, attach, takeOver, forget);
    researchPanel.append(el("summary", "Public research"), el("p", "Read one HTTPS page without sign-in or scripts. Use a direct link without a query."), line, result);
    return researchPanel;
  }
  function build() {
    const top = el("header"), form = el("div", "", "ax-composer"), toolbar = el("footer");
    mode = button("Float", () => {
      floating = !floating;
      mode.textContent = floating ? "Dock" : "Float";
      resize();
    });
    const close = button("×", () => open(false));
    close.setAttribute("aria-label", "Close assistant");
    clear = button("Clear", () => {
      chats.delete(space); draft.value = pairing.value = "";
      articles.delete(space); address.value = ""; include.checked = false;
      list.querySelectorAll("input").forEach(c => { c.checked = false; });
      list.parentNode.firstChild.textContent = "Page context · Choose up to two";
      ask({ action:"clear" }); render();
    });
    top.append(toggle.querySelector("svg").cloneNode(true), el("strong", "Pip · Assistant", "ax-grow"), clear, mode, close);
    history = el("div", "", "ax-history");
    history.setAttribute("aria-live", "polite");
    list = el("div", "", "ax-sources");
    const details = el("details");
    details.append(el("summary", "Page context · Choose up to two"), list);
    details.addEventListener("change", () => {
      const count = list.querySelectorAll("input:checked").length;
      details.firstChild.textContent = count ? "Page context · " + count + " selected" : "Page context · Choose up to two";
    });
    pairing = el("input");
    pairing.placeholder = "Code from axis-agent";
    pairing.maxLength = 10;
    pairing.setAttribute("aria-label", pairing.placeholder);
    recipient = button("Codex", () => { external = !external; render(); });
    recipient.title = "Switch between Codex and an external agent";
    draft = el("textarea");
    draft.placeholder = "Ask about your work…";
    draft.rows = 3;
    draft.maxLength = 4000;
    draft.setAttribute("aria-label", "Message to Codex");
    draft.addEventListener("keydown", e => {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); }
      e.stopPropagation();
    });
    label = el("small");
    send = button("Send", submit);
    send.classList.add("ax-primary");
    cancel = button("Stop", () => ask({ action:"stop" }));
    toolbar.append(recipient, el("span", "", "ax-grow"), cancel, send);
    form.append(details, draft, pairing, toolbar);
    approval = el("div", "", "ax-review");
    panel.append(top, history, buildResearch(), approval, form, label);
    panel.addEventListener("keydown", e => e.stopPropagation());
    new ResizeObserver(resize).observe(panel);
    render();
  }
  toggle.addEventListener("click", () => open(panel.hidden));
  task.addEventListener("click", () => open(true));
  window.addEventListener("resize", () => { if (!panel.hidden) resize(); });
  window.axisAssistant = {
    update(next) {
      state = next;
      if (!next.spaces?.length || next.isPrivate) {
        if (!panel.hidden) open(false);
        return;
      }
      if (space !== next.spaceId) {
        if (draft) drafts.set(space, draft.value);
        space = next.spaceId;
        phase = ""; review = null;
        if (draft) {
          draft.value = drafts.get(space) || "";
          address.value = articles.get(space)?.url || "";
          include.checked = researchPanel.open = false;
          signature = "";
          pairing.value = "";
          list.replaceChildren();
          list.parentNode.firstChild.textContent = "Page context · Choose up to two";
          render();
        }
      }
      if (!panel.hidden) options();
    },
    event(id, msg) {
      if (id !== space || !draft) return;
      phase = msg.state;
      review = phase === "review" ? msg : null;
      if (phase === "article") {
        articles.set(space, {url:msg.url, text:msg.text});
        address.value = msg.url;
        include.checked = false;
      }
      if (phase === "working") {
        include.checked = false;
        log("You", msg.text);
        if (!external) draft.value = "";
      }
      if (phase === "error" || phase === "done") {
        log(phase === "error" || external ? MB.meta.appName : "Codex", msg.text);
        if (external) pairing.value = "";
      }
      render();
    },
    compose(text) { open(true); external = false; draft.value = text; render(); draft.focus(); }
  };
})();

/** Keycaps live outside buttons so showing them never shifts browser controls. */
(function () {
  let held = 0;
  const badges = [];
  let frame = 0;
  // Layout updates can arrive from Rust after the modifier event. Measure after paint
  // has been scheduled, including scroll and the end of CSS transitions.
  window.axisRefreshHints = function () {
    if (!held || frame) return;
    frame = requestAnimationFrame(function () {
      frame = 0;
      if (held) draw(held);
    });
  };
  window.addEventListener("resize", window.axisRefreshHints);
  document.addEventListener("scroll", window.axisRefreshHints, true);
  document.addEventListener("transitionend", window.axisRefreshHints);
  const mods = [["Ctrl", 1, "⌃"], ["Alt", 2, "⌥"], ["Shift", 4, "⇧"], ["Meta", 8, "⌘"]];
  function remaining(label, mask) {
    let required = 0;
    let key = label;
    for (const [name, bit, symbol] of mods) {
      if (key.includes(name + "+") || key.includes(symbol)) {
        required |= bit;
        key = key.replace(name + "+", "").replace(symbol, "");
      }
    }
    if ((required & mask) !== mask) return "";
    return mods.filter(([, bit]) => (required & bit) && !(mask & bit))
      .map(([, , symbol]) => symbol).join("") + key;
  }
  window.axisHints = function (mask) {
    if (mask === held) return;
    held = mask;
    draw(mask);
  };
  function draw(mask) {
    badges.splice(0).forEach(b => b.remove());
    const search = document.getElementById("ntp-kbd");
    if (search && search.textContent) {
      const primary = MB.isMac ? 8 : 1;
      search.textContent = mask === primary ? "K" : MB.isMac ? "⌘K" : "Ctrl+K";
      search.classList.toggle("ax-keycap-search", mask === primary);
    }
    if (!mask || !MB.meta.keys) return;
    // Count only open, unpinned tabs. Hidden group members retain their
    // positions just as they do in TabManager. Only paint visible rows.
    let number = 0;
    const controls = document.querySelectorAll("[data-keys], .tab:not(.pinned), .tab.active .tab-close");
    const scroller = document.getElementById("sidebar-scroll")?.getBoundingClientRect();
    for (const control of controls) {
      const tab = control.classList.contains("tab");
      if (tab && ++number > 9) continue;
      const command = tab ? "tab-" + number : control.dataset.keys || "close-tab";
      const key = remaining(MB.meta.keys[command] || "", mask);
      if (!key || control.disabled) continue;
      const anchor = command === "close-tab" && control.closest("#sidebar") &&
        document.documentElement.matches("[data-sidebar-rail]:not([data-sidebar-open]),[data-sidebar-collapsed]")
        ? control.closest(".tab") : control;
      const r = anchor.getBoundingClientRect();
      if (!r.width || r.bottom < 0 || r.top > innerHeight || getComputedStyle(anchor).visibility === "hidden") continue;
      if (scroller && anchor.closest("#sidebar-scroll") &&
          (r.top + r.height / 2 < scroller.top || r.top + r.height / 2 > scroller.bottom)) continue;
      const badge = document.createElement("kbd");
      if (tab) badge.dataset.tabId = control.dataset.id;
      badge.className = "ax-keycap";
      badge.textContent = key;
      badge.setAttribute("aria-hidden", "true");
      const wide = r.width > 80;
      const offset = tab && control.classList.contains("active") && MB.meta.keys["close-tab"] &&
        remaining(MB.meta.keys["close-tab"], mask) ? (wide ? 33 : 17) : (wide ? 7 : -2);
      badge.style.right = Math.max(2, innerWidth - r.right + offset) + "px";
      badge.style.top = Math.min(innerHeight - 18, wide ? r.top + r.height / 2 - 8 : r.bottom - 13) + "px";
      badges.push(badge);
    }
    document.body.append(...badges);
  }
  function update(e) {
    if (e.repeat || !["Control", "Meta", "Alt", "Shift"].includes(e.key)) return;
    window.axisHints(+e.ctrlKey | (+e.altKey << 1) | (+e.shiftKey << 2) | (+e.metaKey << 3));
  }
  window.addEventListener("keydown", update, true);
  window.addEventListener("keyup", update, true);
  window.addEventListener("blur", () => window.axisHints(0));
  document.addEventListener("visibilitychange", () => window.axisHints(0));
})();
