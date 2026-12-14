(function () {
  var DATA = window.APPLEFX_DATA;
  var BRIDGE = window.AppleFXBridge;

  function loadFavsSafe() {
    try {
      var raw = localStorage.getItem("applefx_favs");
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function saveFavsSafe(favSet) {
    try {
      localStorage.setItem("applefx_favs", JSON.stringify(Array.from(favSet)));
    } catch (e) {}
  }

  function copyTextSafe(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(text).catch(function () {
        fallbackExecCopy(text);
      });
      return;
    }
    fallbackExecCopy(text);
  }

  function fallbackExecCopy(text) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    } catch (e) {}
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    var radius = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function reverseKeyframesSafe(frames) {
    var out = [];
    for (var i = frames.length - 1; i >= 0; i--) {
      var src = frames[i];
      var copy = {};
      var keys = Object.keys(src);
      for (var k = 0; k < keys.length; k++) {
        var key = keys[k];
        if (key === "offset" && typeof src.offset === "number") {
          copy.offset = Number((1 - src.offset).toFixed(4));
        } else {
          copy[key] = src[key];
        }
      }
      out.push(copy);
    }
    return out;
  }

  var state = {
    category: "text",
    selectedByCat: {
      easing: "apple-standard",
      text: "wave",
      transitions: "pop-in",
      glass: "liquid-glass",
      styles: "soft-shadow",
      shakes: "bump",
      expressions: "exp-wiggle"
    },
    favorites: new Set(loadFavsSafe()),
    saved: new Set(),
    colorwayId: "blue",
    theme: "dark",
    text: { direction: "in", duration: 0.8, blur: 12, scaleStart: 60 },
    transitions: { duration: 0.6 },
    glass: { width: 790, height: 390, radius: 150, strength: 50, glassHeight: 21, frostBlur: 28, glow: 55, glowColor: "#5ac8fa" },
    styles: { distance: 12, softness: 35, opacity: 30 },
    shakes: { intensity: 55, rotation: 2, frequency: 3, settle: 6 },
    expressions: { target: "Auto", frequency: 2, amplitude: 30, octaves: 1 },
    easingP: [0.4, 0, 0.2, 1],
    easingCustom: false,
    aeContext: {
      inAE: false,
      connected: true,
      compName: "Main Comp",
      compWidth: 1920,
      compHeight: 1080,
      selectedLayers: 2,
      selectedTextLayers: 2,
      selectedKeys: 4
    },
    expRaf: null,
    textRaf: null,
    easingRaf: null,
    transAnim: null
  };

  var sidebarCategoryEl = document.getElementById("sidebarCategory");
  var sidebarCountEl = document.getElementById("sidebarCount");
  var sidebarScrollEl = document.getElementById("sidebarScroll");
  var mainPanelEl = document.getElementById("mainPanel");
  var settingsBtn = document.getElementById("settingsBtn");
  var accentPopover = document.getElementById("accentPopover");
  var accentSwatchesEl = document.getElementById("accentSwatches");
  var accentLabelEl = document.getElementById("accentLabel");
  var themeToggleBtn = document.getElementById("themeToggle");
  var themeIconSun = document.getElementById("themeIconSun");
  var themeIconMoon = document.getElementById("themeIconMoon");
  var statusCompNameEl = document.getElementById("statusCompName");
  var toastEl = document.getElementById("toast");

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function () {
      toastEl.classList.remove("show");
    }, 2300);
  }

  function getActiveCategory() {
    return DATA.categories[state.category];
  }

  function getActiveItem() {
    var cat = getActiveCategory();
    var id = state.selectedByCat[state.category];
    for (var s = 0; s < cat.sections.length; s++) {
      var items = cat.sections[s].items;
      for (var i = 0; i < items.length; i++) {
        if (items[i].id === id) return items[i];
      }
    }
    return cat.sections[0].items[0];
  }

  function hexToRgba(hex, alpha) {
    var clean = String(hex || "#0a84ff").replace("#", "");
    if (clean.length !== 6) clean = "0a84ff";
    var n = parseInt(clean, 16);
    var r = (n >> 16) & 255;
    var g = (n >> 8) & 255;
    var b = n & 255;
    return "rgba(" + r + ", " + g + ", " + b + ", " + alpha + ")";
  }

  /* ---------- AE Context Polling ---------- */
  function refreshAEContext() {
    if (!BRIDGE) return;
    BRIDGE.getContext(function (ctx) {
      if (!ctx) return;
      state.aeContext = ctx;
      if (statusCompNameEl && ctx.compName) {
        statusCompNameEl.textContent = ctx.compName;
      }
      updateFooterSelectionText();
    });
  }

  function getDynamicFooterText() {
    var cat = getActiveCategory();
    var ctx = state.aeContext;
    if (cat.id === "expressions") {
      var tgt = state.expressions.target === "Auto" ? "Position" : state.expressions.target;
      return "Applies to " + tgt + ".";
    }
    if (cat.id === "text") {
      return ctx.selectedTextLayers + " text layer" + (ctx.selectedTextLayers === 1 ? "" : "s") + " selected";
    }
    if (cat.id === "glass") {
      return (ctx.compName || "Main Comp") + " · " + (ctx.compWidth || 1920) + "×" + (ctx.compHeight || 1080);
    }
    if (cat.id === "easing" && ctx.inAE) {
      return ctx.selectedKeys > 0
        ? ctx.selectedKeys + " keyframe(s) selected."
        : "Applies to the selected keyframes.";
    }
    return cat.footerText;
  }

  function updateFooterSelectionText() {
    var el = document.getElementById("footerStatus");
    if (el) el.textContent = getDynamicFooterText();
  }

  /* ---------- Colorways & Theme ---------- */
  function applyColorwayAndTheme() {
    var cw = DATA.colorways.find(function (c) { return c.id === state.colorwayId; }) || DATA.colorways[0];
    if (cw.darkOnly) {
      state.theme = "dark";
    }
    document.body.classList.toggle("theme-light", state.theme === "light");
    document.documentElement.style.setProperty("--accent", cw.color);
    document.documentElement.style.setProperty("--bg-active-item", hexToRgba(cw.color, 0.16));
    if (cw.tint) {
      document.documentElement.style.setProperty("--bg-window", cw.tint);
    } else {
      document.documentElement.style.removeProperty("--bg-window");
    }

    themeToggleBtn.disabled = cw.darkOnly;
    themeIconSun.style.display = state.theme === "dark" ? "block" : "none";
    themeIconMoon.style.display = state.theme === "light" ? "block" : "none";

    accentLabelEl.textContent = cw.label;
    renderSwatches();
    refreshRangeFills();
  }

  function renderSwatches() {
    accentSwatchesEl.innerHTML = "";
    DATA.colorways.forEach(function (cw) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "swatch-btn" + (cw.id === state.colorwayId ? " active" : "");
      btn.style.background = cw.color;
      btn.title = cw.name;
      btn.setAttribute("aria-label", cw.name);
      btn.addEventListener("click", function () {
        state.colorwayId = cw.id;
        applyColorwayAndTheme();
      });
      accentSwatchesEl.appendChild(btn);
    });
  }

  /* ---------- Sidebar Rendering ---------- */
  function renderSidebar() {
    var cat = getActiveCategory();
    var activeId = state.selectedByCat[state.category];
    sidebarCategoryEl.textContent = cat.title;
    sidebarCountEl.textContent = cat.count;
    sidebarScrollEl.innerHTML = "";

    cat.sections.forEach(function (sec) {
      if (sec.header) {
        var div = document.createElement("div");
        div.className = "section-divider";
        div.innerHTML = "<span>" + sec.header + "</span>";
        sidebarScrollEl.appendChild(div);
      }
      var ul = document.createElement("ul");
      ul.className = "preset-list";
      ul.setAttribute("role", "listbox");

      sec.items.forEach(function (item) {
        var li = document.createElement("li");
        li.className = "preset-item" + (item.id === activeId ? " active" : "");
        li.setAttribute("role", "option");
        li.setAttribute("aria-selected", String(item.id === activeId));

        var isFav = state.favorites.has(item.id);
        li.innerHTML =
          '<span class="preset-dot"></span>' +
          '<div class="preset-meta">' +
            '<div class="preset-name">' + item.name + "</div>" +
            '<div class="preset-desc">' + item.desc + "</div>" +
          "</div>" +
          '<button type="button" class="fav-btn ' + (isFav ? "is-fav" : "") + '" aria-label="Add to favorites" title="Add to favorites">' +
            (isFav ? "★" : "☆") +
          "</button>";

        li.addEventListener("click", function (e) {
          if (e.target.closest(".fav-btn")) return;
          state.selectedByCat[state.category] = item.id;
          if (state.category === "easing") {
            state.easingP = item.p.slice();
            state.easingCustom = false;
          }
          renderSidebar();
          renderMainPanel();
        });

        li.querySelector(".fav-btn").addEventListener("click", function (e) {
          e.stopPropagation();
          if (state.favorites.has(item.id)) {
            state.favorites.delete(item.id);
          } else {
            state.favorites.add(item.id);
          }
          saveFavsSafe(state.favorites);
          renderSidebar();
        });

        ul.appendChild(li);
      });

      sidebarScrollEl.appendChild(ul);
    });
  }

  /* ---------- Helper: Slider Row (Separates live onInput vs release onCommit) ---------- */
  function createSliderControl(opts) {
    var id = opts.id;
    var label = opts.label;
    var min = opts.min;
    var max = opts.max;
    var step = opts.step;
    var value = opts.value;
    var unit = opts.unit || "";
    var decimals = typeof opts.decimals === "number" ? opts.decimals : 0;
    var onInput = opts.onInput || function () {};
    var onCommit = opts.onCommit || null;

    var wrap = document.createElement("div");
    wrap.className = "slider-group";
    wrap.innerHTML =
      '<div class="slider-header">' +
        '<label for="' + id + '">' + label + "</label>" +
        '<div class="slider-num-wrap">' +
          '<input type="number" class="slider-num-input" id="' + id + '-num" min="' + min + '" max="' + max + '" step="' + step + '" value="' + Number(value).toFixed(decimals) + '" />' +
          (unit ? '<span class="slider-unit">' + unit + "</span>" : "") +
        "</div>" +
      "</div>" +
      '<input type="range" id="' + id + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + value + '" />';

    var range = wrap.querySelector("#" + id);
    var num = wrap.querySelector("#" + id + "-num");

    function applyValue(val, isCommit) {
      var clamped = Math.min(max, Math.max(min, val));
      range.value = clamped;
      num.value = Number(clamped).toFixed(decimals);
      updateRangeFill(range);
      onInput(clamped);
      if (isCommit && onCommit) onCommit(clamped);
    }

    range.addEventListener("input", function () {
      applyValue(parseFloat(range.value), false);
    });
    range.addEventListener("change", function () {
      if (onCommit) onCommit(parseFloat(range.value));
    });
    num.addEventListener("change", function () {
      var parsed = parseFloat(num.value);
      if (!Number.isNaN(parsed)) {
        applyValue(parsed, true);
      } else {
        num.value = Number(range.value).toFixed(decimals);
      }
    });

    updateRangeFill(range);
    return wrap;
  }

  function updateRangeFill(slider) {
    var min = Number(slider.min);
    var max = Number(slider.max);
    var val = Number(slider.value);
    var pct = max === min ? 0 : ((val - min) / (max - min)) * 100;
    slider.style.background =
      "linear-gradient(to right, var(--accent) 0%, var(--accent) " + pct + "%, var(--track-bg) " + pct + "%, var(--track-bg) 100%)";
  }

  function refreshRangeFills() {
    mainPanelEl.querySelectorAll('input[type="range"]').forEach(updateRangeFill);
  }

  function stopLoops() {
    if (state.expRaf) {
      cancelAnimationFrame(state.expRaf);
      state.expRaf = null;
    }
    if (state.textRaf) {
      cancelAnimationFrame(state.textRaf);
      state.textRaf = null;
    }
    if (state.easingRaf) {
      cancelAnimationFrame(state.easingRaf);
      state.easingRaf = null;
    }
    if (state.transAnim) {
      try { state.transAnim.cancel(); } catch (e) {}
      state.transAnim = null;
    }
  }

  function buildActiveParams() {
    var cat = state.category;
    if (cat === "easing") return { easingP: state.easingP.slice() };
    if (cat === "text") return Object.assign({}, state.text);
    if (cat === "transitions") return Object.assign({}, state.transitions);
    if (cat === "glass") return Object.assign({}, state.glass);
    if (cat === "styles") return Object.assign({}, state.styles);
    if (cat === "shakes") return Object.assign({}, state.shakes);
    if (cat === "expressions") return Object.assign({}, state.expressions);
    return {};
  }

  /* ---------- Main Panel Renderer ---------- */
  function renderMainPanel() {
    stopLoops();
    var cat = getActiveCategory();
    var item = getActiveItem();
    mainPanelEl.innerHTML = "";

    var header = document.createElement("div");
    header.className = "panel-header";
    var isSaved = state.saved.has(item.id);

    var rightButtons = "";
    if (cat.id === "text") {
      rightButtons = '<button class="pill-action-btn" id="replayBtn" type="button">Replay ↻</button>';
    } else if (cat.id === "transitions" || cat.id === "shakes") {
      rightButtons =
        '<button class="pill-action-btn ' + (isSaved ? "saved" : "") + '" id="saveBtn" type="button">' + (isSaved ? "Saved" : "Save") + "</button>" +
        '<button class="pill-action-btn" id="replayBtn" type="button">Replay ↻</button>';
    }

    var badge = cat.id === "expressions" ? '<span class="header-badge">' + item.badge + "</span>" : "";

    header.innerHTML =
      '<div class="panel-title-group">' +
        '<h1 class="preset-title">' + item.name + "</h1>" +
        badge +
      "</div>" +
      '<div class="header-actions">' + rightButtons + "</div>";
    mainPanelEl.appendChild(header);

    if (cat.id === "easing") renderEasingBody(item);
    else if (cat.id === "text") renderTextBody(item);
    else if (cat.id === "transitions") renderTransitionsBody(item);
    else if (cat.id === "glass") renderGlassBody(item);
    else if (cat.id === "styles") renderStylesBody(item);
    else if (cat.id === "shakes") renderShakesBody(item);
    else if (cat.id === "expressions") renderExpressionsBody(item);

    var actionBar = document.createElement("div");
    actionBar.className = "action-bar";
    actionBar.innerHTML =
      '<span class="selection-status" id="footerStatus">' + getDynamicFooterText() + "</span>" +
      '<button class="apply-btn" id="applyBtn" type="button">' + cat.applyLabel + "</button>";
    mainPanelEl.appendChild(actionBar);

    actionBar.querySelector("#applyBtn").addEventListener("click", function () {
      var payload = {
        category: cat.id,
        presetId: item.id,
        presetName: item.name,
        actionLabel: cat.applyLabel === "Insert" ? "Inserted" : "Applied",
        params: buildActiveParams()
      };
      if (BRIDGE) {
        BRIDGE.applyPreset(payload, function (res) {
          showToast(res && res.message ? res.message : payload.actionLabel + ' "' + item.name + '"');
          refreshAEContext();
        });
      } else {
        showToast(payload.actionLabel + ' "' + item.name + '"');
      }
    });

    var saveBtn = header.querySelector("#saveBtn");
    if (saveBtn) {
      saveBtn.addEventListener("click", function () {
        if (state.saved.has(item.id)) state.saved.delete(item.id);
        else state.saved.add(item.id);
        renderMainPanel();
      });
    }
  }

  /* 1. EASING (Persistent SVG elements — no DOM rebuild mid-drag) */
  function renderEasingBody(item) {
    var stage = document.createElement("section");
    stage.className = "preview-stage";

    var X0 = 40, X1 = 320, Y0 = 172, Y1 = 28;
    var W = X1 - X0, H = Y0 - Y1;
    var gridLines = "";
    for (var i = 0; i <= 4; i++) {
      var gx = X0 + (W / 4) * i;
      var gy = Y1 + (H / 4) * i;
      gridLines += '<line x1="' + gx + '" y1="' + Y1 + '" x2="' + gx + '" y2="' + Y0 + '" stroke="var(--border-subtle)" stroke-width="1"/>';
      gridLines += '<line x1="' + X0 + '" y1="' + gy + '" x2="' + X1 + '" y2="' + gy + '" stroke="var(--border-subtle)" stroke-width="1"/>';
    }

    stage.innerHTML =
      '<svg class="easing-svg" viewBox="0 0 360 200" id="easingSvg">' +
        gridLines +
        '<line id="easeTan1" stroke="var(--text-muted)" stroke-dasharray="4 4" stroke-width="1.2"/>' +
        '<line id="easeTan2" stroke="var(--text-muted)" stroke-dasharray="4 4" stroke-width="1.2"/>' +
        '<path id="easePath" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round"/>' +
        '<circle cx="' + X0 + '" cy="' + Y0 + '" r="4.5" fill="var(--text-primary)"/>' +
        '<circle cx="' + X1 + '" cy="' + Y1 + '" r="4.5" fill="var(--text-primary)"/>' +
        '<circle id="easeProgressDot" r="4" fill="var(--text-primary)" opacity="0.85"/>' +
        '<circle class="easing-handle" id="easeH1" data-handle="1" r="6.5" fill="var(--accent)" stroke="#ffffff" stroke-width="1.5"/>' +
        '<circle class="easing-handle" id="easeH2" data-handle="2" r="6.5" fill="var(--accent)" stroke="#ffffff" stroke-width="1.5"/>' +
      "</svg>";
    mainPanelEl.appendChild(stage);

    var formulaBox = document.createElement("div");
    formulaBox.className = "formula-box";
    formulaBox.id = "easingFormula";
    formulaBox.textContent = state.easingCustom ? "cubic-bezier(" + state.easingP.join(", ") + ")" : item.formula;
    mainPanelEl.appendChild(formulaBox);

    var note = document.createElement("p");
    note.className = "helper-note";
    note.textContent = "Drag the handles on the curve to shape your own ease.";
    mainPanelEl.appendChild(note);

    var svg = stage.querySelector("#easingSvg");
    var tan1 = svg.querySelector("#easeTan1");
    var tan2 = svg.querySelector("#easeTan2");
    var pathEl = svg.querySelector("#easePath");
    var h1 = svg.querySelector("#easeH1");
    var h2 = svg.querySelector("#easeH2");
    var progDot = svg.querySelector("#easeProgressDot");

    function updateCurveAttrs() {
      var p1x = state.easingP[0], p1y = state.easingP[1], p2x = state.easingP[2], p2y = state.easingP[3];
      var cx1 = X0 + p1x * W;
      var cy1 = Y0 - p1y * H;
      var cx2 = X0 + p2x * W;
      var cy2 = Y0 - p2y * H;

      tan1.setAttribute("x1", X0); tan1.setAttribute("y1", Y0);
      tan1.setAttribute("x2", cx1); tan1.setAttribute("y2", cy1);

      tan2.setAttribute("x1", X1); tan2.setAttribute("y1", Y1);
      tan2.setAttribute("x2", cx2); tan2.setAttribute("y2", cy2);

      pathEl.setAttribute("d", "M " + X0 + " " + Y0 + " C " + cx1 + " " + cy1 + ", " + cx2 + " " + cy2 + ", " + X1 + " " + Y1);

      h1.setAttribute("cx", cx1); h1.setAttribute("cy", cy1);
      h2.setAttribute("cx", cx2); h2.setAttribute("cy", cy2);
    }

    function attachDrag(handleEl, idx) {
      handleEl.addEventListener("pointerdown", function (ev) {
        if (handleEl.setPointerCapture) {
          try { handleEl.setPointerCapture(ev.pointerId); } catch (e) {}
        }
        function onMove(moveEv) {
          var rect = svg.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          var sx = ((moveEv.clientX - rect.left) / rect.width) * 360;
          var sy = ((moveEv.clientY - rect.top) / rect.height) * 200;
          var nx = Math.min(1, Math.max(0, (sx - X0) / W));
          var ny = Math.min(1.6, Math.max(-0.5, (Y0 - sy) / H));
          state.easingP[idx] = Number(nx.toFixed(2));
          state.easingP[idx + 1] = Number(ny.toFixed(2));
          state.easingCustom = true;
          formulaBox.textContent = "cubic-bezier(" + state.easingP.join(", ") + ")";
          updateCurveAttrs();
        }
        function onUp(upEv) {
          if (handleEl.releasePointerCapture) {
            try { handleEl.releasePointerCapture(upEv.pointerId); } catch (e) {}
          }
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
        }
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
        ev.preventDefault();
      });
    }

    attachDrag(h1, 0);
    attachDrag(h2, 2);
    updateCurveAttrs();

    // Animated curve rider dot
    function bezierCoord(t, a, b, c, d) {
      var mt = 1 - t;
      return mt * mt * mt * a + 3 * mt * mt * t * b + 3 * mt * t * t * c + t * t * t * d;
    }
    var startT = performance.now();
    function tickDot(now) {
      var cycle = ((now - startT) % 1800) / 1800;
      var t = Math.min(1, cycle / 0.72);
      var cx1 = X0 + state.easingP[0] * W;
      var cy1 = Y0 - state.easingP[1] * H;
      var cx2 = X0 + state.easingP[2] * W;
      var cy2 = Y0 - state.easingP[3] * H;
      progDot.setAttribute("cx", bezierCoord(t, X0, cx1, cx2, X1).toFixed(1));
      progDot.setAttribute("cy", bezierCoord(t, Y0, cy1, cy2, Y1).toFixed(1));
      state.easingRaf = requestAnimationFrame(tickDot);
    }
    state.easingRaf = requestAnimationFrame(tickDot);
  }

  /* 2. TEXT (All 24 Presets — Safe In/Out Keyframe Reversal & Commit-on-Release Sliders) */
  function renderTextBody(item) {
    var stage = document.createElement("section");
    stage.className = "preview-stage";
    stage.innerHTML = '<div class="preview-word" id="previewWord">AppleFX</div>';
    mainPanelEl.appendChild(stage);

    var card = document.createElement("section");
    card.className = "controls-card";
    card.innerHTML =
      '<div class="control-row">' +
        '<span class="control-label">Direction</span>' +
        '<div class="segmented-control">' +
          '<button type="button" class="seg-btn ' + (state.text.direction === "in" ? "active" : "") + '" data-dir="in">in</button>' +
          '<button type="button" class="seg-btn ' + (state.text.direction === "out" ? "active" : "") + '" data-dir="out">out</button>' +
        "</div>" +
      "</div>";

    card.querySelectorAll(".seg-btn").forEach(function (b) {
      b.addEventListener("click", function () {
        state.text.direction = b.dataset.dir;
        card.querySelectorAll(".seg-btn").forEach(function (x) { x.classList.toggle("active", x === b); });
        playTextAnim();
      });
    });

    card.appendChild(createSliderControl({
      id: "txtDur", label: "Duration", min: 0.2, max: 3.0, step: 0.1, value: state.text.duration, unit: "s", decimals: 2,
      onInput: function (v) { state.text.duration = v; },
      onCommit: function () { playTextAnim(); }
    }));
    card.appendChild(createSliderControl({
      id: "txtBlur", label: "Blur", min: 0, max: 40, step: 1, value: state.text.blur, unit: "px", decimals: 0,
      onInput: function (v) { state.text.blur = v; },
      onCommit: function () { playTextAnim(); }
    }));
    card.appendChild(createSliderControl({
      id: "txtScale", label: "Scale start", min: 10, max: 100, step: 1, value: state.text.scaleStart, unit: "%", decimals: 0,
      onInput: function (v) { state.text.scaleStart = v; },
      onCommit: function () { playTextAnim(); }
    }));

    mainPanelEl.appendChild(card);

    var replayBtn = document.getElementById("replayBtn");
    replayBtn.addEventListener("click", playTextAnim);

    function playTextAnim() {
      if (state.textRaf) {
        cancelAnimationFrame(state.textRaf);
        state.textRaf = null;
      }
      var wordEl = document.getElementById("previewWord");
      if (!wordEl) return;

      wordEl.getAnimations().forEach(function (a) { a.cancel(); });
      wordEl.style.transform = "";
      wordEl.style.opacity = "";
      wordEl.style.filter = "";

      var id = item.id;
      var durMs = Math.max(200, state.text.duration * 1000);
      var scaleF = state.text.scaleStart / 100;
      var blurPx = state.text.blur;
      var isOut = state.text.direction === "out";

      // 1. Number Counter
      if (id === "number-counter") {
        var start = performance.now();
        var target = 2400;
        var stepCounter = function (now) {
          var t = Math.min(1, (now - start) / durMs);
          var eased = 1 - Math.pow(1 - t, 3);
          var val = Math.round((isOut ? 1 - eased : eased) * target);
          wordEl.textContent = val.toLocaleString();
          if (t < 1) state.textRaf = requestAnimationFrame(stepCounter);
        };
        state.textRaf = requestAnimationFrame(stepCounter);
        return;
      }

      // 2. Scramble
      if (id === "scramble") {
        var finalTxt = "AppleFX";
        var glyphs = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#@%";
        var startScr = performance.now();
        var stepScr = function (now) {
          var t = Math.min(1, (now - startScr) / durMs);
          var locked = Math.floor(t * finalTxt.length);
          var out = "";
          for (var i = 0; i < finalTxt.length; i++) {
            if (isOut) {
              out += i < finalTxt.length - locked ? finalTxt[i] : glyphs[Math.floor(Math.random() * glyphs.length)];
            } else {
              out += i < locked ? finalTxt[i] : glyphs[Math.floor(Math.random() * glyphs.length)];
            }
          }
          wordEl.textContent = out;
          if (t < 1) {
            state.textRaf = requestAnimationFrame(stepScr);
          } else {
            wordEl.textContent = isOut ? "" : finalTxt;
          }
        };
        state.textRaf = requestAnimationFrame(stepScr);
        return;
      }

      // 3. Whole-word animations
      var wholeWordIds = new Set([
        "hero-reveal", "slide-up", "slide", "scale-bounce", "color-scale",
        "skew-color", "word-stagger", "word-bounce", "soft-bounce", "elastic-in",
        "drift", "hover", "breathe", "sway"
      ]);

      if (wholeWordIds.has(id)) {
        wordEl.textContent = "AppleFX";

        if (id === "drift") {
          wordEl.animate(
            [
              { transform: "translate3d(0px, 0px, 0px)" },
              { transform: "translate3d(10px, -6px, 0px)" },
              { transform: "translate3d(-8px, 5px, 0px)" },
              { transform: "translate3d(6px, 4px, 0px)" },
              { transform: "translate3d(0px, 0px, 0px)" }
            ],
            { duration: Math.max(2400, durMs * 3.5), iterations: Infinity, easing: "ease-in-out" }
          );
          return;
        }
        if (id === "hover") {
          wordEl.animate(
            [
              { transform: "translate3d(0px, 0px, 0px)" },
              { transform: "translate3d(0px, -8px, 0px)" },
              { transform: "translate3d(0px, 0px, 0px)" }
            ],
            { duration: Math.max(1400, durMs * 2), iterations: Infinity, easing: "ease-in-out" }
          );
          return;
        }
        if (id === "breathe") {
          wordEl.animate(
            [
              { transform: "scale(1)" },
              { transform: "scale(1.07)" },
              { transform: "scale(1)" }
            ],
            { duration: Math.max(1400, durMs * 2), iterations: Infinity, easing: "ease-in-out" }
          );
          return;
        }
        if (id === "sway") {
          wordEl.animate(
            [
              { transform: "rotate(-5deg)" },
              { transform: "rotate(5deg)" },
              { transform: "rotate(-5deg)" }
            ],
            { duration: Math.max(1500, durMs * 2.2), iterations: Infinity, easing: "ease-in-out" }
          );
          return;
        }

        var frames;
        var easing = "cubic-bezier(0.4, 0, 0.2, 1)";

        if (id === "hero-reveal") {
          frames = [
            { opacity: 0, transform: "scale(" + scaleF + ")", filter: "blur(" + blurPx + "px)" },
            { opacity: 1, transform: "scale(1)", filter: "blur(0px)" }
          ];
        } else if (id === "slide-up") {
          frames = [
            { opacity: 0, transform: "translate3d(0, 34px, 0)" },
            { opacity: 1, transform: "translate3d(0, 0, 0)" }
          ];
        } else if (id === "slide") {
          frames = [
            { opacity: 0, transform: "translate3d(-46px, 0, 0)" },
            { opacity: 1, transform: "translate3d(0, 0, 0)" }
          ];
        } else if (id === "scale-bounce" || id === "word-bounce") {
          frames = [
            { opacity: 0, transform: "scale(0.3)", offset: 0 },
            { opacity: 1, transform: "scale(1.12)", offset: 0.6 },
            { opacity: 1, transform: "scale(0.96)", offset: 0.8 },
            { opacity: 1, transform: "scale(1)", offset: 1 }
          ];
        } else if (id === "color-scale") {
          frames = [
            { opacity: 0, transform: "scale(1.6)", filter: "blur(" + blurPx + "px)", color: "#0071e3", offset: 0 },
            { opacity: 0.9, transform: "scale(1.12)", filter: "blur(" + Math.round(blurPx * 0.35) + "px)", color: "#0071e3", offset: 0.7 },
            { opacity: 1, transform: "scale(1)", filter: "blur(0px)", color: "inherit", offset: 1 }
          ];
        } else if (id === "skew-color") {
          frames = [
            { opacity: 0, transform: "translate3d(0, 64px, 0) skewX(16deg)", filter: "blur(" + blurPx + "px)", color: "#0071e3" },
            { opacity: 1, transform: "translate3d(0, 0, 0) skewX(0deg)", filter: "blur(0px)", color: "inherit" }
          ];
        } else if (id === "word-stagger") {
          frames = [
            { opacity: 0, transform: "translate3d(0, 40px, 0) scale(" + scaleF + ")", filter: "blur(" + blurPx + "px)" },
            { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)", filter: "blur(0px)" }
          ];
        } else if (id === "soft-bounce") {
          frames = [
            { opacity: 0, transform: "translate3d(0, 60px, 0)", offset: 0 },
            { opacity: 1, transform: "translate3d(0, -10px, 0)", offset: 0.4 },
            { opacity: 1, transform: "translate3d(0, 5px, 0)", offset: 0.6 },
            { opacity: 1, transform: "translate3d(0, -3px, 0)", offset: 0.78 },
            { opacity: 1, transform: "translate3d(0, 0, 0)", offset: 1 }
          ];
        } else if (id === "elastic-in") {
          frames = [
            { opacity: 0, transform: "scale(" + scaleF + ")" },
            { opacity: 1, transform: "scale(1)" }
          ];
          easing = "cubic-bezier(0.34, 1.56, 0.64, 1)";
        }

        if (isOut) {
          frames = reverseKeyframesSafe(frames);
        }

        wordEl.animate(frames, { duration: durMs, easing: easing, fill: "both" });
        return;
      }

      // 4. Per-letter animations
      wordEl.innerHTML = "";
      var chars = "AppleFX".split("").map(function (ch) {
        var s = document.createElement("span");
        s.className = "preview-char";
        s.textContent = ch;
        wordEl.appendChild(s);
        return s;
      });

      if (id === "wave") {
        chars.forEach(function (el, i) {
          el.animate(
            [
              { transform: "translate3d(0, 0px, 0)" },
              { transform: "translate3d(0, -6px, 0)" },
              { transform: "translate3d(0, 5px, 0)" },
              { transform: "translate3d(0, 0px, 0)" }
            ],
            {
              duration: Math.max(900, durMs * 1.3),
              delay: i * 95,
              iterations: Infinity,
              easing: "ease-in-out"
            }
          );
        });
        return;
      }

      if (id === "wiggle-letters") {
        var startWig = performance.now();
        var stepWig = function (now) {
          var t = (now - startWig) / 1000;
          chars.forEach(function (el, i) {
            var x = Math.sin(t * 14 + i * 2.1) * 1.8;
            var y = Math.cos(t * 17 + i * 3.4) * 2.2;
            var r = Math.sin(t * 11 + i * 1.7) * 5;
            el.style.transform = "translate3d(" + x.toFixed(2) + "px, " + y.toFixed(2) + "px, 0) rotate(" + r.toFixed(2) + "deg)";
          });
          state.textRaf = requestAnimationFrame(stepWig);
        };
        state.textRaf = requestAnimationFrame(stepWig);
        return;
      }

      var stagger = Math.min(60, (durMs * 0.45) / chars.length);
      var letterDur = Math.max(160, durMs - stagger * (chars.length - 1));

      chars.forEach(function (el, i) {
        var frames;
        var easing = "cubic-bezier(0.4, 0, 0.2, 1)";
        var d = isOut ? (chars.length - 1 - i) * stagger : i * stagger;
        var thisDur = letterDur;

        if (id === "letter-stagger") {
          frames = [
            { opacity: 0, transform: "translate3d(0, 40px, 0) scale(" + scaleF + ")", filter: "blur(" + blurPx + "px)" },
            { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)", filter: "blur(0px)" }
          ];
        } else if (id === "burst") {
          frames = [
            { opacity: 0, transform: "translate3d(0, 24px, 0) scale(0.7)", filter: "blur(" + blurPx + "px)" },
            { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)", filter: "blur(0px)" }
          ];
        } else if (id === "typewriter") {
          frames = [{ opacity: 0 }, { opacity: 1 }];
          thisDur = 40;
          easing = "steps(1, end)";
        } else if (id === "bounce-up") {
          frames = [
            { opacity: 0, transform: "translate3d(0, 52px, 0)", offset: 0 },
            { opacity: 1, transform: "translate3d(0, -10px, 0)", offset: 0.3 },
            { opacity: 1, transform: "translate3d(0, 4px, 0)", offset: 0.5 },
            { opacity: 1, transform: "translate3d(0, -2px, 0)", offset: 0.68 },
            { opacity: 1, transform: "translate3d(0, 0, 0)", offset: 1 }
          ];
        } else if (id === "bounce-rotate") {
          frames = [
            { opacity: 0, transform: "rotate(-35deg) scale(0.8)", offset: 0 },
            { opacity: 1, transform: "rotate(10deg) scale(1.03)", offset: 0.55 },
            { opacity: 1, transform: "rotate(-4deg) scale(1)", offset: 0.75 },
            { opacity: 1, transform: "rotate(0deg) scale(1)", offset: 1 }
          ];
        } else if (id === "iris") {
          frames = [
            { opacity: 0, transform: "scale(1.08)", filter: "blur(" + blurPx + "px)" },
            { opacity: 1, transform: "scale(1)", filter: "blur(0px)" }
          ];
        }

        if (isOut) {
          frames = reverseKeyframesSafe(frames);
        }

        el.animate(frames, {
          duration: thisDur,
          delay: d,
          easing: easing,
          fill: "both"
        });
      });
    }

    playTextAnim();
  }

  /* 3. TRANSITIONS */
  function renderTransitionsBody(item) {
    var stage = document.createElement("section");
    stage.className = "preview-stage stage-gradient";
    stage.innerHTML =
      '<div class="trans-card" id="transCard">' +
        '<svg width="104" height="72" viewBox="0 0 104 72" fill="none" aria-hidden="true">' +
          '<circle cx="76" cy="22" r="8" fill="rgba(255,255,255,0.92)"/>' +
          '<path d="M0 54 L32 30 L56 48 L76 34 L104 56 L104 72 L0 72 Z" fill="rgba(20, 38, 102, 0.85)"/>' +
          '<path d="M26 72 L60 40 L94 72 Z" fill="rgba(14, 28, 82, 0.92)"/>' +
        "</svg>" +
      "</div>";
    mainPanelEl.appendChild(stage);

    var card = document.createElement("section");
    card.className = "controls-card";
    card.appendChild(createSliderControl({
      id: "transDur", label: "Duration", min: 0.2, max: 2.0, step: 0.05, value: state.transitions.duration, unit: "s", decimals: 2,
      onInput: function (v) { state.transitions.duration = v; },
      onCommit: function () { playTrans(); }
    }));
    mainPanelEl.appendChild(card);

    document.getElementById("replayBtn").addEventListener("click", playTrans);

    function playTrans() {
      var el = document.getElementById("transCard");
      if (!el) return;
      if (state.transAnim) {
        try { state.transAnim.cancel(); } catch (e) {}
      }
      var dur = Math.max(450, state.transitions.duration * 1000 + 600);
      var map = {
        popIn: [
          { transform: "scale(0)", opacity: 0, offset: 0 },
          { transform: "scale(1.08)", opacity: 1, offset: 0.45 },
          { transform: "scale(1)", opacity: 1, offset: 0.65 },
          { transform: "scale(1)", opacity: 1, offset: 1 }
        ],
        zoom: [
          { transform: "scale(1.8)", opacity: 0, filter: "blur(10px)", offset: 0 },
          { transform: "scale(1)", opacity: 1, filter: "blur(0px)", offset: 0.55 },
          { transform: "scale(1)", opacity: 1, filter: "blur(0px)", offset: 1 }
        ],
        whipPan: [
          { transform: "translateX(-110px) skewX(-12deg)", opacity: 0, filter: "blur(14px)", offset: 0 },
          { transform: "translateX(0) skewX(0)", opacity: 1, filter: "blur(0px)", offset: 0.55 },
          { transform: "translateX(0) skewX(0)", opacity: 1, filter: "blur(0px)", offset: 1 }
        ],
        spinIn: [
          { transform: "scale(0.4) rotate(-180deg)", opacity: 0, offset: 0 },
          { transform: "scale(1.08) rotate(14deg)", opacity: 1, offset: 0.48 },
          { transform: "scale(1) rotate(0deg)", opacity: 1, offset: 0.68 },
          { transform: "scale(1) rotate(0deg)", opacity: 1, offset: 1 }
        ],
        blurTrans: [
          { filter: "blur(20px)", opacity: 0, offset: 0 },
          { filter: "blur(0px)", opacity: 1, offset: 0.55 },
          { filter: "blur(0px)", opacity: 1, offset: 1 }
        ],
        iris: [
          { clipPath: "circle(0% at 50% 50%)", opacity: 0.4, offset: 0 },
          { clipPath: "circle(80% at 50% 50%)", opacity: 1, offset: 0.6 },
          { clipPath: "circle(80% at 50% 50%)", opacity: 1, offset: 1 }
        ],
        rise: [
          { transform: "translateY(120%)", opacity: 0, offset: 0 },
          { transform: "translateY(-8%)", opacity: 1, offset: 0.48 },
          { transform: "translateY(0%)", opacity: 1, offset: 0.66 },
          { transform: "translateY(0%)", opacity: 1, offset: 1 }
        ],
        drop: [
          { transform: "translateY(-180%)", opacity: 0, offset: 0 },
          { transform: "translateY(0%)", opacity: 1, offset: 0.36 },
          { transform: "translateY(-22%)", opacity: 1, offset: 0.48 },
          { transform: "translateY(0%)", opacity: 1, offset: 0.6 },
          { transform: "translateY(-6%)", opacity: 1, offset: 0.68 },
          { transform: "translateY(0%)", opacity: 1, offset: 1 }
        ],
        carousel: [
          { transform: "rotate(-180deg) scale(0.5)", opacity: 0, offset: 0 },
          { transform: "rotate(14deg) scale(1.08)", opacity: 1, offset: 0.48 },
          { transform: "rotate(0deg) scale(1)", opacity: 1, offset: 0.68 },
          { transform: "rotate(0deg) scale(1)", opacity: 1, offset: 1 }
        ]
      };
      state.transAnim = el.animate(map[item.anim] || map.popIn, {
        duration: dur,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        iterations: Infinity
      });
    }
    playTrans();
  }

  /* 4. GLASS */
  function renderGlassBody(item) {
    var stage = document.createElement("section");
    stage.className = "preview-stage stage-gradient";
    stage.innerHTML =
      '<div class="glass-card-preview" id="glassPreview">' +
        '<div class="glass-card-title">' + item.name + "</div>" +
        '<div class="glass-card-dims" id="glassDims">' + state.glass.width + " × " + state.glass.height + "</div>" +
      "</div>";
    mainPanelEl.appendChild(stage);

    var card = document.createElement("section");
    card.className = "controls-card";
    card.innerHTML = '<div class="controls-caption">tweak after insert in AE</div>';

    var g = state.glass;
    function updateGlass() {
      var el = document.getElementById("glassPreview");
      var dims = document.getElementById("glassDims");
      if (!el) return;
      var scaleW = Math.max(100, Math.min(280, (g.width / 1200) * 280));
      var scaleH = Math.max(60, Math.min(165, (g.height / 800) * 165));
      el.style.width = scaleW + "px";
      el.style.height = scaleH + "px";
      el.style.borderRadius = Math.min(g.radius / 2, 85) + "px";
      el.style.backdropFilter = "blur(" + (g.frostBlur * 0.45).toFixed(1) + "px) saturate(165%)";
      el.style.webkitBackdropFilter = el.style.backdropFilter;

      var alpha = 0.1 + (g.strength / 100) * 0.24;
      if (item.id === "colored-glass") {
        el.style.background = "linear-gradient(135deg, " + hexToRgba(g.glowColor, alpha + 0.12) + ", rgba(255,255,255," + alpha.toFixed(2) + "))";
      } else {
        el.style.background = hexToRgba("#ffffff", alpha);
      }
      el.style.boxShadow =
        "inset 0 1px 1px rgba(255,255,255,0.6), 0 " +
        Math.round(g.glassHeight * 0.35) + "px " +
        Math.max(8, Math.round(g.glow * 0.65)) + "px " +
        hexToRgba(g.glowColor, g.glow / 135);
      dims.textContent = g.width + " × " + g.height;
    }

    card.appendChild(createSliderControl({ id: "glW", label: "Width", min: 80, max: 1200, step: 5, value: g.width, unit: "px", onInput: function (v) { g.width = v; updateGlass(); } }));
    card.appendChild(createSliderControl({ id: "glH", label: "Height", min: 40, max: 800, step: 5, value: g.height, unit: "px", onInput: function (v) { g.height = v; updateGlass(); } }));
    card.appendChild(createSliderControl({ id: "glR", label: "Corner Radius", min: 0, max: 400, step: 1, value: g.radius, unit: "px", onInput: function (v) { g.radius = v; updateGlass(); } }));
    card.appendChild(createSliderControl({ id: "glS", label: "Glass Strength", min: 0, max: 100, step: 1, value: g.strength, unit: "%", onInput: function (v) { g.strength = v; updateGlass(); } }));
    card.appendChild(createSliderControl({ id: "glGh", label: "Glass Height", min: -100, max: 100, step: 1, value: g.glassHeight, unit: "", onInput: function (v) { g.glassHeight = v; updateGlass(); } }));
    card.appendChild(createSliderControl({ id: "glFb", label: "Frost Blur", min: 0, max: 100, step: 1, value: g.frostBlur, unit: "px", onInput: function (v) { g.frostBlur = v; updateGlass(); } }));
    card.appendChild(createSliderControl({ id: "glGw", label: "Glow", min: 0, max: 100, step: 1, value: g.glow, unit: "%", onInput: function (v) { g.glow = v; updateGlass(); } }));

    var colorRow = document.createElement("div");
    colorRow.className = "control-row";
    colorRow.innerHTML =
      '<span class="control-label">Glow Color</span>' +
      '<input type="color" class="color-input-btn" id="glassColorPicker" value="' + g.glowColor + '" aria-label="Click to pick a color" />';
    colorRow.querySelector("#glassColorPicker").addEventListener("input", function (e) {
      g.glowColor = e.target.value;
      updateGlass();
    });
    card.appendChild(colorRow);

    mainPanelEl.appendChild(card);
    updateGlass();
  }

  /* 5. STYLES (Live Visual Preview for all 9 Presets) */
  function renderStylesBody(item) {
    var stage = document.createElement("section");
    stage.className = "preview-stage stage-gradient";
    stage.innerHTML =
      '<div class="style-card-preview" id="stylePreview">' + item.name + "</div>" +
      (item.id === "anamorphic-streak" ? '<div class="style-streak-line" id="streakLine"></div>' : "");
    mainPanelEl.appendChild(stage);

    var card = document.createElement("section");
    card.className = "controls-card";
    var s = state.styles;

    function updateStyle() {
      var el = document.getElementById("stylePreview");
      if (!el) return;
      var alpha = s.opacity / 100;
      el.classList.toggle("has-sweep", item.id === "light-sweep");
      el.style.background = "#ffffff";
      el.style.color = "#1c1c1e";
      el.style.border = "none";
      el.style.letterSpacing = "normal";
      el.style.fontSize = "13px";

      if (item.id === "glow") {
        el.style.boxShadow = "0 0 " + Math.max(4, s.softness) + "px " + hexToRgba("#0a84ff", Math.min(1, alpha + 0.25));
      } else if (item.id === "hairline") {
        el.style.border = "1.5px solid rgba(28, 28, 30, " + Math.max(0.2, alpha) + ")";
        el.style.boxShadow = "0 " + Math.round(s.distance * 0.4) + "px " + Math.round(s.softness * 0.5) + "px rgba(0,0,0,0.12)";
      } else if (item.id === "inner-highlight") {
        el.style.background = "linear-gradient(180deg, #ffffff 0%, #ededf2 100%)";
        el.style.boxShadow = "inset 0 2px 3px rgba(255,255,255,0.95), 0 " + s.distance + "px " + s.softness + "px rgba(0,0,0," + alpha + ")";
      } else if (item.id === "display") {
        el.style.fontSize = "17px";
        el.style.letterSpacing = "-0.03em";
        el.style.boxShadow = "0 " + s.distance + "px " + s.softness + "px rgba(0,0,0," + alpha + ")";
      } else if (item.id === "chrome") {
        el.style.background = "linear-gradient(145deg, #ffffff 0%, #d2d2d9 48%, #f8f8fa 52%, #b0b0ba 100%)";
        el.style.boxShadow = "0 " + s.distance + "px " + s.softness + "px rgba(0,0,0," + alpha + ")";
      } else if (item.id === "liquid-color") {
        el.style.background = "linear-gradient(135deg, #5ac8fa 0%, #6e8efb 50%, #af52de 100%)";
        el.style.color = "#ffffff";
        el.style.boxShadow = "0 " + s.distance + "px " + s.softness + "px rgba(110, 142, 251, " + Math.min(0.85, alpha + 0.15) + ")";
      } else if (item.id === "anamorphic-streak") {
        el.style.boxShadow = "0 0 " + Math.max(12, s.softness) + "px rgba(58, 160, 255, " + Math.min(0.9, alpha + 0.25) + ")";
        var streak = document.getElementById("streakLine");
        if (streak) {
          streak.style.opacity = String(Math.max(0.25, Math.min(1, alpha + 0.35)));
          streak.style.boxShadow = "0 0 " + Math.max(8, s.softness * 0.5) + "px #3aa0ff";
        }
      } else {
        el.style.boxShadow = "0 " + s.distance + "px " + s.softness + "px rgba(0, 0, 0, " + alpha + ")";
      }
    }

    card.appendChild(createSliderControl({ id: "stDist", label: "Distance", min: 0, max: 80, step: 1, value: s.distance, unit: "px", onInput: function (v) { s.distance = v; updateStyle(); } }));
    card.appendChild(createSliderControl({ id: "stSoft", label: "Softness", min: 0, max: 100, step: 1, value: s.softness, unit: "px", onInput: function (v) { s.softness = v; updateStyle(); } }));
    card.appendChild(createSliderControl({ id: "stOp", label: "Opacity", min: 0, max: 100, step: 1, value: s.opacity, unit: "%", onInput: function (v) { s.opacity = v; updateStyle(); } }));

    mainPanelEl.appendChild(card);
    updateStyle();
  }

  /* 6. SHAKES */
  function renderShakesBody(item) {
    var tipRow = document.createElement("div");
    tipRow.style.marginBottom = "10px";
    tipRow.innerHTML = '<button type="button" class="pill-action-btn" id="shakeTipBtn">ⓘ Tip</button>';
    mainPanelEl.appendChild(tipRow);

    tipRow.querySelector("#shakeTipBtn").addEventListener("click", function () {
      showToast("Drop an adjustment layer above a scene cut, trim to 12 frames, and Apply.");
    });

    var stage = document.createElement("section");
    stage.className = "preview-stage";
    stage.innerHTML = '<div class="shake-card-preview" id="shakeCard">' + (item.badge || "Shake") + "</div>";
    mainPanelEl.appendChild(stage);

    var card = document.createElement("section");
    card.className = "controls-card";
    var sh = state.shakes;

    card.appendChild(createSliderControl({
      id: "shInt", label: "Intensity", min: 0, max: 300, step: 1, value: sh.intensity, unit: "px",
      onInput: function (v) { sh.intensity = v; },
      onCommit: function () { playShake(); }
    }));
    card.appendChild(createSliderControl({
      id: "shRot", label: "Rotation", min: 0, max: 30, step: 0.1, value: sh.rotation, unit: "°", decimals: 1,
      onInput: function (v) { sh.rotation = v; },
      onCommit: function () { playShake(); }
    }));
    card.appendChild(createSliderControl({
      id: "shFrq", label: "Frequency", min: 1, max: 20, step: 0.1, value: sh.frequency, unit: "Hz", decimals: 1,
      onInput: function (v) { sh.frequency = v; },
      onCommit: function () { playShake(); }
    }));
    card.appendChild(createSliderControl({
      id: "shSet", label: "Settle", min: 1, max: 16, step: 0.1, value: sh.settle, unit: "", decimals: 1,
      onInput: function (v) { sh.settle = v; },
      onCommit: function () { playShake(); }
    }));

    mainPanelEl.appendChild(card);
    document.getElementById("replayBtn").addEventListener("click", playShake);

    function playShake() {
      var el = document.getElementById("shakeCard");
      if (!el) return;
      el.getAnimations().forEach(function (a) { a.cancel(); });
      var amp = Math.min(48, sh.intensity * 0.45);
      var rot = sh.rotation;
      var frames = [];
      var steps = 10;
      for (var i = 0; i <= steps; i++) {
        var decay = Math.pow(1 - i / steps, sh.settle / 4);
        var dir = i % 2 === 0 ? 1 : -1;
        var x = item.id === "whip-shake" || item.id === "slam" || item.id === "jitter" ? dir * amp * decay : 0;
        var y = item.id === "bump" || item.id === "slam" || item.id === "jitter" ? -dir * amp * 0.7 * decay : 0;
        var sc = item.id === "zoom-punch" ? 1 + 0.25 * decay : 1;
        frames.push({
          transform: "translate(" + x.toFixed(1) + "px, " + y.toFixed(1) + "px) rotate(" + (dir * rot * decay).toFixed(1) + "deg) scale(" + sc.toFixed(2) + ")"
        });
      }
      el.animate(frames, { duration: Math.max(250, 1200 / sh.frequency), easing: "ease-out" });
    }
    playShake();
  }

  /* 7. EXPRESSIONS (Live Code Generator + CEF-Safe Retina Canvas) */
  function buildLiveExpressionCode(presetId, ex) {
    var f = ex.frequency;
    var a = ex.amplitude;
    var o = ex.octaves;

    if (presetId === "exp-wiggle") {
      return "freq = " + f + ";\namp = " + a + ";\noctaves = " + o + ";\nwiggle(freq, amp, octaves);";
    }
    if (presetId === "exp-bounce" || presetId === "exp-bounce-out") {
      return "freq = " + f + ";\ndecay = 5;\nn = numKeys > 0 ? nearestKey(time).index : 0;\nif (n > 0 && key(n).time > time) n--;\nn > 0 ? value + velocityAtTime(key(n).time - 0.001) * Math.sin(freq * (time - key(n).time) * Math.PI * 2) / Math.exp(decay * (time - key(n).time)) / (freq * Math.PI * 2) : value;";
    }
    if (presetId === "exp-loop-out") {
      return 'numKeys > 1 ? loopOut("cycle") : value;';
    }
    if (presetId === "exp-random-seed") {
      return "seedRandom(index, false);\nwiggle(" + f + ", " + a + ", " + o + ");";
    }
    if (presetId === "exp-sine-wave") {
      return "freq = " + f + ";\namp = " + a + ";\nvalue + [0, Math.sin(time * freq * Math.PI * 2) * amp];";
    }
    if (presetId === "exp-hover-float") {
      return "freq = " + f + ";\namp = " + (a * 0.4).toFixed(1) + ";\nvalue + [0, Math.sin(time * freq * Math.PI * 2) * amp];";
    }
    if (presetId === "exp-throw") {
      return "speed = " + a + ";\ndrag = " + f + ";\nt = Math.max(0, time - inPoint);\nvalue + [speed * (1 - Math.exp(-drag * t)), 0];";
    }
    if (presetId === "exp-breathe") {
      return "freq = " + f + ";\npulse = Math.sin(time * freq * Math.PI * 2) * " + (a * 0.25).toFixed(1) + ";\n[value[0] + pulse, value[1] + pulse];";
    }
    if (presetId === "exp-auto-fade") {
      var fd = Math.max(0.1, 1 / Math.max(0.2, f)).toFixed(2);
      return "fade = " + fd + ";\ntime < inPoint + fade ? linear(time, inPoint, inPoint + fade, 0, value) : (time > outPoint - fade ? linear(time, outPoint - fade, outPoint, value, 0) : value);";
    }
    if (presetId === "exp-flicker") {
      return "posterizeTime(" + Math.max(4, Math.round(f * 6)) + ");\nrandom(100) < 35 ? Math.max(0, value - " + a + ") : value;";
    }
    return item.code || "";
  }

  function renderExpressionsBody(item) {
    var stage = document.createElement("section");
    stage.className = "preview-stage";
    stage.innerHTML = '<canvas class="exp-canvas" id="expCanvas" aria-label="Live preview of the expression\'s motion"></canvas>';
    mainPanelEl.appendChild(stage);

    var codeWrap = document.createElement("div");
    codeWrap.className = "code-block-wrap";
    codeWrap.innerHTML =
      '<pre><code id="expCode"></code></pre>' +
      '<button type="button" class="copy-code-btn" id="copyCodeBtn">Copy</button>';
    mainPanelEl.appendChild(codeWrap);

    var codeEl = codeWrap.querySelector("#expCode");
    var ex = state.expressions;

    function syncExpCode() {
      codeEl.textContent = buildLiveExpressionCode(item.id, ex);
    }
    syncExpCode();

    // Copies the LIVE slider-updated codeEl.textContent
    codeWrap.querySelector("#copyCodeBtn").addEventListener("click", function (e) {
      copyTextSafe(codeEl.textContent);
      e.target.textContent = "Copied";
      setTimeout(function () { e.target.textContent = "Copy"; }, 1400);
    });

    var targetRow = document.createElement("div");
    targetRow.className = "target-row";
    ["Auto", "Position", "Scale", "Rotation", "Opacity"].forEach(function (t) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "target-btn" + (ex.target === t ? " active" : "");
      b.textContent = t;
      b.addEventListener("click", function () {
        ex.target = t;
        renderMainPanel();
      });
      targetRow.appendChild(b);
    });
    mainPanelEl.appendChild(targetRow);

    var card = document.createElement("section");
    card.className = "controls-card";
    card.appendChild(createSliderControl({ id: "exFrq", label: "Frequency", min: 0.1, max: 10, step: 0.1, value: ex.frequency, unit: "Hz", decimals: 1, onInput: function (v) { ex.frequency = v; syncExpCode(); } }));
    card.appendChild(createSliderControl({ id: "exAmp", label: "Amplitude", min: 1, max: 500, step: 1, value: ex.amplitude, unit: "", onInput: function (v) { ex.amplitude = v; syncExpCode(); } }));
    card.appendChild(createSliderControl({ id: "exOct", label: "Octaves", min: 1, max: 5, step: 1, value: ex.octaves, unit: "", onInput: function (v) { ex.octaves = v; syncExpCode(); } }));
    mainPanelEl.appendChild(card);

    var canvas = stage.querySelector("#expCanvas");
    var ctx = canvas.getContext("2d");
    var trail = [];

    function loop(now) {
      var rect = canvas.getBoundingClientRect();
      var dpr = window.devicePixelRatio || 1;
      var cssW = Math.max(300, Math.floor(rect.width));
      var cssH = Math.max(180, Math.floor(rect.height));
      if (canvas.width !== Math.floor(cssW * dpr) || canvas.height !== Math.floor(cssH * dpr)) {
        canvas.width = Math.floor(cssW * dpr);
        canvas.height = Math.floor(cssH * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, cssW, cssH);

      // Background grid
      ctx.strokeStyle = state.theme === "light" ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.06)";
      ctx.lineWidth = 1;
      for (var gx = 0; gx < cssW; gx += 28) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, cssH); ctx.stroke(); }
      for (var gy = 0; gy < cssH; gy += 28) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(cssW, gy); ctx.stroke(); }

      var t = now / 1000;
      var f = ex.frequency;
      var a = Math.min(62, ex.amplitude * 0.45);
      var tgt = ex.target;
      var dx = 0, dy = 0, sc = 1, rot = 0, op = 1;

      var waveA = Math.sin(t * f * 4.2) * 0.65 + Math.cos(t * f * 6.8 * ex.octaves) * 0.35;
      var waveB = Math.cos(t * f * 3.5) * 0.7 + Math.sin(t * f * 5.9 * ex.octaves) * 0.3;

      if (tgt === "Scale" || (tgt === "Auto" && item.id === "exp-breathe")) {
        sc = 1 + Math.sin(t * f * Math.PI * 2) * Math.min(0.45, ex.amplitude / 160);
      } else if (tgt === "Rotation") {
        rot = waveA * Math.min(1.4, ex.amplitude / 60);
      } else if (tgt === "Opacity" || (tgt === "Auto" && (item.id === "exp-flicker" || item.id === "exp-auto-fade"))) {
        if (item.id === "exp-flicker") {
          var stepT = Math.floor(t * Math.max(4, f * 6));
          op = ((stepT * 9301 + 49297) % 233280) / 233280 < 0.35 ? 0.2 : 1;
        } else {
          op = 0.2 + 0.8 * Math.abs(Math.sin(t * f * Math.PI * 1.3));
        }
      } else if (item.id === "exp-sine-wave" || item.id === "exp-hover-float") {
        var mult = item.id === "exp-hover-float" ? 0.42 : 0.72;
        dy = Math.sin(t * f * Math.PI * 2) * a * mult;
        dx = (t * 36) % 90 - 45;
      } else if (item.id === "exp-bounce" || item.id === "exp-bounce-out") {
        var ct = t % 1.8;
        var bounce = ct < 0.35 ? (ct / 0.35) : 1 + Math.sin((ct - 0.35) * f * 8) * Math.exp(-(ct - 0.35) * 4.5) * 0.45;
        dx = (bounce - 0.5) * a * 1.4;
      } else if (item.id === "exp-loop-out") {
        var ang = t * f * Math.PI * 1.4;
        dx = Math.cos(ang) * a * 0.85;
        dy = Math.sin(ang) * a * 0.55;
      } else if (item.id === "exp-throw") {
        var tt = t % 1.6;
        dx = -a + a * 1.8 * (1 - Math.exp(-f * 2.2 * tt));
      } else {
        dx = waveA * a * 0.85;
        dy = waveB * a * 0.65;
      }

      var cx = cssW / 2 + dx;
      var cy = cssH / 2 + dy;
      trail.push({ x: cx, y: cy });
      if (trail.length > 30) trail.shift();

      var accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#0a84ff";

      if (trail.length > 1 && (dx !== 0 || dy !== 0)) {
        for (var ti = 1; ti < trail.length; ti++) {
          ctx.strokeStyle = hexToRgba(accent.indexOf("#") === 0 ? accent : "#0a84ff", (ti / trail.length) * 0.52);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(trail[ti - 1].x, trail[ti - 1].y);
          ctx.lineTo(trail[ti].x, trail[ti].y);
          ctx.stroke();
        }
      }

      var size = 34 * sc;
      ctx.save();
      ctx.globalAlpha = op;
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.fillStyle = accent;
      drawRoundedRect(ctx, -size / 2, -size / 2, size, size, 8);
      ctx.fill();
      ctx.restore();

      ctx.restore();
      state.expRaf = requestAnimationFrame(loop);
    }
    state.expRaf = requestAnimationFrame(loop);
  }

  /* ---------- Top Toolbar Listeners ---------- */
  document.querySelectorAll(".pill-tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      document.querySelectorAll(".pill-tab").forEach(function (t) { t.classList.remove("active"); });
      tab.classList.add("active");
      state.category = tab.dataset.category;
      renderSidebar();
      renderMainPanel();
    });
  });

  settingsBtn.addEventListener("click", function (e) {
    e.stopPropagation();
    var open = accentPopover.hidden;
    accentPopover.hidden = !open;
    settingsBtn.setAttribute("aria-expanded", String(open));
  });

  document.addEventListener("click", function (e) {
    if (!accentPopover.hidden && !e.target.closest(".settings-wrap")) {
      accentPopover.hidden = true;
      settingsBtn.setAttribute("aria-expanded", "false");
    }
  });

  themeToggleBtn.addEventListener("click", function () {
    if (themeToggleBtn.disabled) return;
    state.theme = state.theme === "dark" ? "light" : "dark";
    applyColorwayAndTheme();
  });

  document.querySelectorAll(".credit-link").forEach(function (link) {
    link.addEventListener("click", function (e) {
      if (typeof window.__adobe_cep__ !== "undefined" && typeof window.__adobe_cep__.openURLInDefaultBrowser === "function") {
        e.preventDefault();
        window.__adobe_cep__.openURLInDefaultBrowser("https://artronny.vercel.app");
      }
    });
  });

  // Init
  applyColorwayAndTheme();
  renderSidebar();
  renderMainPanel();
  refreshAEContext();
  if (BRIDGE && BRIDGE.isAE) {
    setInterval(refreshAEContext, 1800);
  }
})();
