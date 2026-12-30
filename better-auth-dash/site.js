(() => {
  const MODE_KEY = "better-auth-admin-site-mode";
  const root = document.documentElement;

  function effectiveMode() {
    const explicit = root.dataset.mode;
    if (explicit === "light" || explicit === "dark") return explicit;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function updateToggleLabel(btn) {
    if (!btn) return;
    const next = effectiveMode() === "dark" ? "light" : "dark";
    btn.setAttribute("aria-label", `Switch to ${next} mode`);
    btn.setAttribute("title", `Switch to ${next} mode`);
    const label = btn.querySelector("[data-theme-text]");
    if (label) label.textContent = next === "dark" ? "Dark" : "Light";
  }

  const themeBtn = document.querySelector("[data-theme-toggle]");
  if (themeBtn) {
    updateToggleLabel(themeBtn);
    themeBtn.addEventListener("click", () => {
      const next = effectiveMode() === "dark" ? "light" : "dark";
      root.dataset.mode = next;
      try {
        localStorage.setItem(MODE_KEY, next);
      } catch {}
      updateToggleLabel(themeBtn);
    });
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
      updateToggleLabel(themeBtn);
    });
  }

  // Copy buttons (only wire up if the page has copy buttons)
  if (document.querySelector("[data-copy-target], [data-copy-text], [data-copy-url]")) {
    const liveRegion = document.createElement("div");
    liveRegion.className = "sr-only";
    liveRegion.setAttribute("role", "status");
    liveRegion.setAttribute("aria-live", "polite");
    liveRegion.setAttribute("aria-atomic", "true");
    document.body.appendChild(liveRegion);

    function announce(message) {
      liveRegion.textContent = "";
      requestAnimationFrame(() => {
        liveRegion.textContent = message;
      });
    }

    async function copyText(text) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        try {
          await navigator.clipboard.writeText(text);
          return true;
        } catch {}
      }
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try {
        ok = document.execCommand("copy");
      } catch {}
      document.body.removeChild(ta);
      return ok;
    }

    function showCopyFeedback(btn, ok) {
      const original = btn.dataset.originalLabel || btn.textContent;
      btn.dataset.originalLabel = original;
      if (ok) {
        delete btn.dataset.copyFailed;
        btn.textContent = "Copied";
        btn.dataset.copied = "true";
        announce("Copied to clipboard");
      } else {
        delete btn.dataset.copied;
        btn.textContent = "Copy failed";
        btn.dataset.copyFailed = "true";
        announce("Copy failed");
      }
      clearTimeout(btn._copyTimer);
      btn._copyTimer = setTimeout(() => {
        btn.textContent = original;
        delete btn.dataset.copied;
        delete btn.dataset.copyFailed;
      }, 1800);
    }

    document.addEventListener("click", async (event) => {
      const btn = event.target.closest("[data-copy-target], [data-copy-text], [data-copy-url]");
      if (!btn || btn.dataset.copyBusy === "true") return;

      const copyUrl = btn.getAttribute("data-copy-url");
      let text = null;
      if (copyUrl != null) {
        btn.dataset.copyBusy = "true";
        const loading = fetch(copyUrl).then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.text();
        });
        // Safari only allows a clipboard write that starts during the click,
        // so start it now and hand it the text as a promise.
        let written = null;
        if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) {
          const blob = loading.then((md) => new Blob([md.trim()], { type: "text/plain" }));
          written = navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]).then(
            () => true,
            () => false
          );
          blob.catch(() => {});
        }
        try {
          text = await loading;
          if (written && (await written)) {
            showCopyFeedback(btn, true);
            return;
          }
        } catch {
          showCopyFeedback(btn, false);
          return;
        } finally {
          delete btn.dataset.copyBusy;
        }
      } else {
        text = btn.getAttribute("data-copy-text");
        if (text == null) {
          const targetId = btn.getAttribute("data-copy-target");
          const target = targetId ? document.getElementById(targetId) : null;
          text = target ? target.textContent : "";
        }
      }

      if (!text) {
        showCopyFeedback(btn, false);
        return;
      }
      const ok = await copyText(text.trim());
      showCopyFeedback(btn, ok);
    });
  }

  // Accessible tabs (mouse + keyboard arrows/Home/End)
  const tabGroups = document.querySelectorAll("[data-tabs]");
  if (tabGroups.length > 0) {
    tabGroups.forEach((group) => {
      const tabs = [...group.querySelectorAll('[role="tab"]')];
      const panels = [...group.querySelectorAll('[role="tabpanel"]')];

      function activate(tab, moveFocus) {
        const targetId = tab.getAttribute("aria-controls");
        tabs.forEach((t) => {
          const selected = t === tab;
          t.setAttribute("aria-selected", String(selected));
          t.tabIndex = selected ? 0 : -1;
        });
        if (panels.length > 0) {
          panels.forEach((p) => {
            p.hidden = p.id !== targetId;
          });
        }
        const cmdOut = group.querySelector("[data-cmd-output]");
        if (cmdOut && tab.dataset.cmd) {
          // Same colors as the markup in index.html: name, verb, package.
        const [name, verb, pkg] = tab.dataset.cmd.split(" ");
        const span = (className, text) => {
          const el = document.createElement("span");
          el.className = className;
          el.textContent = text;
          return el;
        };
        cmdOut.replaceChildren(span("cmd-name", name), ` ${verb} `, span("syn-str", pkg));
        }
        if (moveFocus) tab.focus();
      }

      tabs.forEach((tab, index) => {
        tab.addEventListener("click", () => activate(tab, false));
        tab.addEventListener("keydown", (event) => {
          let nextIndex = -1;
          if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
          else if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
          else if (event.key === "Home") nextIndex = 0;
          else if (event.key === "End") nextIndex = tabs.length - 1;
          if (nextIndex !== -1) {
            event.preventDefault();
            activate(tabs[nextIndex], true);
          }
        });
      });
    });
  }

  // Live theme customizer (mirrors client/app/lib/theme.ts contrast logic)
  const customizer = document.querySelector("[data-customizer]");
  if (customizer) {
    const preview = customizer.querySelector("[data-pv]");
    const swatches = [...customizer.querySelectorAll("[data-swatch]")];
    const colorInput = customizer.querySelector("[data-color-input]");
    const colorReadout = customizer.querySelector("[data-color-readout]");
    const radiusInput = customizer.querySelector("[data-radius-input]");
    const radiusReadout = customizer.querySelector("[data-radius-readout]");
    const modeButtons = [...customizer.querySelectorAll("[data-mode-btn]")];
    const codeOut = customizer.querySelector("[data-theme-code]");

    const DEFAULT_ACCENT = "#2563eb";
    const LIGHT_BG = "#ffffff";
    const DARK_BG = "#0a0a0a";
    const MIN_CONTRAST = 3;

    const state = {
      accent: DEFAULT_ACCENT,
      isCustomAccent: false,
      radius: 0,
      defaultMode: "light",
    };

    function toRgb(hex) {
      const d = hex.slice(1);
      const full = d.length === 3 ? d.replace(/./g, "$&$&") : d;
      return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
    }

    function toHex(rgb) {
      return "#" + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
    }

    function luminance(hex) {
      const [r, g, b] = toRgb(hex).map((v) => {
        const c = v / 255;
        return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }

    function contrast(a, b) {
      const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
      return (high + 0.05) / (low + 0.05);
    }

    function makeVisible(accent, bg) {
      const target = bg === LIGHT_BG ? 0 : 255;
      let color = accent;
      for (let step = 1; step <= 20 && contrast(color, bg) < MIN_CONTRAST; step++) {
        color = toHex(toRgb(accent).map((v) => v + (target - v) * step * 0.05));
      }
      return color;
    }

    function textOn(bg) {
      return contrast(bg, "#ffffff") >= contrast(bg, "#000000") ? "#ffffff" : "#000000";
    }

    function render() {
      const bg = state.defaultMode === "dark" ? DARK_BG : LIGHT_BG;
      const visibleBrand = state.isCustomAccent
        ? makeVisible(state.accent, bg)
        : state.defaultMode === "dark"
          ? "#3b82f6"
          : DEFAULT_ACCENT;

      preview.dataset.pvMode = state.defaultMode;
      preview.style.setProperty("--pv-brand", visibleBrand);
      preview.style.setProperty("--pv-radius", `${state.radius}px`);
      preview.style.setProperty("--pv-radius-sm", `${Math.round(state.radius * 0.6)}px`);

      if (state.isCustomAccent) {
        preview.style.setProperty("--pv-primary", visibleBrand);
        preview.style.setProperty("--pv-primary-fg", textOn(visibleBrand));
      } else {
        preview.style.removeProperty("--pv-primary");
        preview.style.removeProperty("--pv-primary-fg");
      }

      swatches.forEach((btn) => {
        btn.setAttribute("aria-pressed", String(btn.dataset.swatch.toLowerCase() === state.accent.toLowerCase()));
      });
      colorInput.value = state.accent;
      colorReadout.textContent = state.accent.toLowerCase();
      radiusInput.value = String(state.radius);
      radiusReadout.textContent = `${state.radius}px`;
      modeButtons.forEach((btn) => {
        btn.setAttribute("aria-pressed", String(btn.dataset.modeBtn === state.defaultMode));
      });

      const lines = [];
      if (state.isCustomAccent) lines.push(`    accent: "${state.accent.toLowerCase()}",`);
      if (state.radius !== 0) lines.push(`    radius: ${state.radius},`);
      lines.push(`    defaultMode: "${state.defaultMode}",`);
      codeOut.textContent = `adminDashboard({\n  theme: {\n${lines.join("\n")}\n  },\n});`;
    }

    swatches.forEach((btn) => {
      btn.addEventListener("click", () => {
        const hex = btn.dataset.swatch.toLowerCase();
        state.accent = hex;
        state.isCustomAccent = hex !== DEFAULT_ACCENT;
        render();
      });
    });

    colorInput.addEventListener("input", () => {
      const hex = colorInput.value.toLowerCase();
      state.accent = hex;
      state.isCustomAccent = hex !== DEFAULT_ACCENT;
      render();
    });

    radiusInput.addEventListener("input", () => {
      state.radius = Math.max(0, Math.min(12, Number(radiusInput.value) || 0));
      render();
    });

    modeButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.defaultMode = btn.dataset.modeBtn === "dark" ? "dark" : "light";
        render();
      });
    });

    render();
  }
})();
