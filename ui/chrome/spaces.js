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
    plus: "M4 12h16M12 4v16",
    details: "M3 4h18v16H3ZM3 9h18",
    close: "M5 5l14 14M5 19 19 5",
    right: "M9 5l7 7-7 7",
    down: "M5 9l7 7 7-7",
    save: "M4 12l5 5L20 6",
    bookmark: "M6 4q0-1 1-1h10q1 0 1 1v17l-6-4-6 4Z",
    settings: "M21 12Q21 3 12 3a9 9 0 100 18q3 0 2-3-1-3 3-3 4 0 4-3ZM7 11h.2M11 7h.2m4.8 2h.2"
  };
  var choices = ["folder", "study", "code", "home", "book", "star", "globe", "box", "file", "terminal"];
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
    choices.forEach(function (icon, i) {
      var b = button(MB.t("axis.icon") + " " + (i + 1), icon, function () {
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
    if (create) {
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
    input.select();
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
    var changed = active !== next.spaceId;
    space = data.find(function (item) { return item.id === next.spaceId; }) || data[0];
    active = space.id;
    root.dataset.axis = "";
    if (changed) {
      details("");
      selected = null;
      position = space.scroll;
      collapsed = false;
    }
    byId("axis-name").textContent = space.name;
    byId("axis-caption").textContent = space.name;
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
  window.axisSpaces = { render: render, isolationError: function () {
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
    top.append(el("strong", "Assistant", "ax-grow"), clear, mode, close);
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
