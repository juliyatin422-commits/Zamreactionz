// Zamzy React — Vanilla JS
(function () {
  "use strict";

  const API_BASE = "https://api-cloud.my.id/tools/rchv2?link=";
  const STORAGE_HISTORY = "zamzy_react_history_v1";
  const STORAGE_THEME = "zamzy_react_theme_v1";
  const PRESET_EMOJIS = [
    "❤️", "🔥", "😂", "👍", "✨", "😊",
    "😭", "💫", "🎉", "👏", "😮", "💯",
  ];
  const SUBTITLE_PHRASES = [
    "WhatsApp Channel Reaction Tool",
    "Cepat, Ringan & Langsung Kirim",
    "Gratis & Unlimited — Zamzy React",
  ];

  // State
  let isDark = readStorage(STORAGE_THEME, "light") === "dark";
  let soundOn = true;
  let demoMode = false;
  let selectedEmoji = "❤️";
  let loading = false;
  let apiStatus = "STANDBY";
  let history = readStorage(STORAGE_HISTORY, []);
  let toastTimer = null;

  // DOM References
  const menuBtn = document.getElementById("menu-btn");
  const menuIconOpen = document.getElementById("menu-icon-open");
  const menuIconClose = document.getElementById("menu-icon-close");
  const navDrawer = document.getElementById("nav-drawer");

  const soundBtn = document.getElementById("sound-btn");
  const soundIconOn = document.getElementById("sound-icon-on");
  const soundIconOff = document.getElementById("sound-icon-off");
  const soundLabel = document.getElementById("sound-label");

  const themeBtn = document.getElementById("theme-btn");
  const themeIconMoon = document.getElementById("theme-icon-moon");
  const themeIconSun = document.getElementById("theme-icon-sun");

  const typedEl = document.getElementById("typed-text");
  const heroStatusBadge = document.getElementById("hero-status-badge");
  const heroStatusText = document.getElementById("hero-status-text");
  const deckStatusBadge = document.getElementById("deck-status-badge");
  const heroHistoryCount = document.getElementById("hero-history-count");

  const form = document.getElementById("reactor-form");
  const linkInput = document.getElementById("channel-link");
  const clearLinkBtn = document.getElementById("clear-link-btn");
  const pasteBtn = document.getElementById("paste-btn");

  const emojiGrid = document.getElementById("emoji-grid");
  const selectedEmojiBadge = document.getElementById("selected-emoji-badge");
  const customEmojiInput = document.getElementById("custom-emoji");

  const submitBtn = document.getElementById("submit-btn");
  const submitLabel = document.getElementById("submit-label");

  const responseBox = document.getElementById("response-box");
  const responseStatus = document.getElementById("response-status");
  const responseLatency = document.getElementById("response-latency");
  const responseSummary = document.getElementById("response-summary");

  const statSent = document.getElementById("stat-sent");
  const statTotal = document.getElementById("stat-total");
  const pingBtn = document.getElementById("ping-btn");
  const demoBtn = document.getElementById("demo-btn");

  const clearHistoryBtn = document.getElementById("clear-history-btn");
  const historyEmpty = document.getElementById("history-empty");
  const historyList = document.getElementById("history-list");

  const toastEl = document.getElementById("toast");
  const toastIcon = document.getElementById("toast-icon");
  const toastMsg = document.getElementById("toast-message");
  const backTopBtn = document.getElementById("back-top-btn");

  // Storage helpers
  function readStorage(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage errors
    }
  }

  // Sound helper (Web Audio API)
  function playTone(type) {
    if (!soundOn) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      const now = ctx.currentTime;

      if (type === "success") {
        osc.type = "square";
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(783.99, now + 0.08);
        gain.gain.setValueAtTime(0.035, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.23);
      } else if (type === "error") {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.setValueAtTime(160, now + 0.09);
        gain.gain.setValueAtTime(0.035, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.start(now);
        osc.stop(now + 0.21);
      } else {
        osc.type = "square";
        osc.frequency.setValueAtTime(640, now);
        gain.gain.setValueAtTime(0.025, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
        osc.start(now);
        osc.stop(now + 0.05);
      }

      setTimeout(() => {
        if (ctx.state !== "closed") ctx.close().catch(() => {});
      }, 350);
    } catch {
      // Ignore audio errors
    }
  }

  // Toast
  function showToast(message, kind = "info") {
    if (toastTimer) clearTimeout(toastTimer);
    toastEl.className = `toast ${kind}`;
    toastIcon.textContent = kind === "success" ? "✓" : kind === "error" ? "!" : "i";
    toastMsg.textContent = message;
    toastTimer = setTimeout(() => toastEl.classList.add("hidden"), 2800);
  }

  // Clipboard helper
  function copyText(text, label) {
    playTone("click");
    const done = () => showToast(label, "success");
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done).catch(() => {
        execCopy(text);
        done();
      });
    } else {
      execCopy(text);
      done();
    }
  }

  function execCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch {}
    document.body.removeChild(ta);
  }

  function isValidUrl(url) {
    try {
      const parsed = new URL(url.trim());
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
      return false;
    }
  }

  function getActiveEmoji() {
    return (customEmojiInput.value.trim() || selectedEmoji).trim();
  }

  function buildRequestUrl(link, emoji) {
    return API_BASE + encodeURIComponent(link.trim()) + "&emoji=" + encodeURIComponent(emoji);
  }

  // Render functions
  function applyTheme() {
    document.body.classList.toggle("dark", isDark);
    themeIconMoon.classList.toggle("hidden", isDark);
    themeIconSun.classList.toggle("hidden", !isDark);
    writeStorage(STORAGE_THEME, isDark ? "dark" : "light");
  }

  function setStatus(status) {
    apiStatus = status;
    const clsMap = {
      STANDBY: "badge-standby",
      SENDING: "badge-sending",
      LIVE: "badge-live",
      ERROR: "badge-error",
    };
    const cls = clsMap[status] || "badge-standby";
    heroStatusBadge.className = `badge ${cls}`;
    heroStatusText.textContent = status;
    deckStatusBadge.className = `badge ${cls}`;
    deckStatusBadge.textContent = status;
  }

  function renderEmojiGrid() {
    emojiGrid.innerHTML = "";
    const customVal = customEmojiInput.value.trim();
    PRESET_EMOJIS.forEach((em) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "emoji-btn" + (!customVal && selectedEmoji === em ? " active" : "");
      btn.textContent = em;
      btn.addEventListener("click", () => {
        playTone("click");
        selectedEmoji = em;
        customEmojiInput.value = "";
        selectedEmojiBadge.textContent = getActiveEmoji();
        renderEmojiGrid();
      });
      emojiGrid.appendChild(btn);
    });
    selectedEmojiBadge.textContent = getActiveEmoji();
  }

  function showResponse({ ok, statusCode, latencyMs, emoji, summary }) {
    responseBox.className = `response-box ${ok ? "ok" : "fail"}`;
    responseStatus.textContent = `${emoji} ${ok ? "BERHASIL" : "GAGAL"}${statusCode ? " · " + statusCode : ""}`;
    responseLatency.textContent = `${latencyMs} ms`;
    responseSummary.textContent = summary;
  }

  function renderHistory() {
    const sentCount = history.filter((h) => h.status !== "FAILED").length;
    statSent.textContent = String(sentCount);
    statTotal.textContent = String(history.length);
    heroHistoryCount.textContent = String(history.length);

    if (history.length === 0) {
      historyEmpty.classList.remove("hidden");
      historyList.classList.add("hidden");
      clearHistoryBtn.classList.add("hidden");
      return;
    }

    historyEmpty.classList.add("hidden");
    historyList.classList.remove("hidden");
    clearHistoryBtn.classList.remove("hidden");
    historyList.innerHTML = "";

    history.forEach((item) => {
      const row = document.createElement("div");
      row.className = "history-item";

      const left = document.createElement("div");
      left.className = "history-left";

      const emBox = document.createElement("div");
      emBox.className = "history-emoji";
      emBox.textContent = item.emoji;

      const info = document.createElement("div");
      info.className = "history-info";

      const linkText = document.createElement("div");
      linkText.className = "history-link";
      linkText.textContent = item.link;

      const meta = document.createElement("div");
      meta.className = "history-meta";

      const time = document.createElement("span");
      time.className = "history-time";
      time.textContent = item.time;

      const pill = document.createElement("span");
      const bgCls = item.status === "SUCCESS" ? "bg-mint" : item.status === "DEMO" ? "bg-yellow" : "bg-pink";
      pill.className = `status-pill ${bgCls}`;
      pill.textContent = item.status;

      meta.appendChild(time);
      meta.appendChild(pill);
      info.appendChild(linkText);
      info.appendChild(meta);
      left.appendChild(emBox);
      left.appendChild(info);

      const actions = document.createElement("div");
      actions.className = "history-actions";

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "mini-action bg-white";
      copyBtn.title = "Salin link";
      copyBtn.textContent = "⧉";
      copyBtn.addEventListener("click", () => copyText(item.link, "Link disalin"));

      const openLink = document.createElement("a");
      openLink.href = item.link;
      openLink.target = "_blank";
      openLink.rel = "noopener noreferrer";
      openLink.className = "mini-action bg-cyan";
      openLink.title = "Buka link";
      openLink.textContent = "›";

      actions.appendChild(copyBtn);
      actions.appendChild(openLink);

      row.appendChild(left);
      row.appendChild(actions);
      historyList.appendChild(row);
    });
  }

  function pushHistory(entry) {
    history = [entry, ...history].slice(0, 12);
    writeStorage(STORAGE_HISTORY, history);
    renderHistory();
  }

  // Typing animation
  let phraseIdx = 0;
  let typed = "";
  let deleting = false;

  function tickTyping() {
    const full = SUBTITLE_PHRASES[phraseIdx];
    let delay = deleting ? 45 : 75;
    if (!deleting && typed.length < full.length) {
      typed = full.slice(0, typed.length + 1);
    } else if (!deleting && typed.length === full.length) {
      deleting = true;
      delay = 1400;
    } else if (deleting && typed.length > 0) {
      typed = full.slice(0, typed.length - 1);
    } else {
      deleting = false;
      phraseIdx = (phraseIdx + 1) % SUBTITLE_PHRASES.length;
    }
    typedEl.textContent = typed;
    setTimeout(tickTyping, delay);
  }

  // Event listeners
  menuBtn.addEventListener("click", () => {
    playTone("click");
    const willOpen = navDrawer.classList.contains("hidden");
    navDrawer.classList.toggle("hidden", !willOpen);
    menuIconOpen.classList.toggle("hidden", willOpen);
    menuIconClose.classList.toggle("hidden", !willOpen);
    menuBtn.setAttribute("aria-expanded", String(willOpen));
  });

  document.querySelectorAll("[data-scroll]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      playTone("click");
      navDrawer.classList.add("hidden");
      menuIconOpen.classList.remove("hidden");
      menuIconClose.classList.add("hidden");
      menuBtn.setAttribute("aria-expanded", "false");
      const target = document.getElementById(el.getAttribute("data-scroll"));
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  soundBtn.addEventListener("click", () => {
    soundOn = !soundOn;
    soundBtn.classList.toggle("bg-mint", soundOn);
    soundBtn.classList.toggle("bg-white", !soundOn);
    soundIconOn.classList.toggle("hidden", !soundOn);
    soundIconOff.classList.toggle("hidden", soundOn);
    soundLabel.textContent = soundOn ? "SFX ON" : "SFX OFF";
    if (soundOn) playTone("click");
  });

  themeBtn.addEventListener("click", () => {
    playTone("click");
    isDark = !isDark;
    applyTheme();
  });

  linkInput.addEventListener("input", () => {
    clearLinkBtn.classList.toggle("hidden", !linkInput.value);
  });

  clearLinkBtn.addEventListener("click", () => {
    playTone("click");
    linkInput.value = "";
    clearLinkBtn.classList.add("hidden");
    linkInput.focus();
  });

  pasteBtn.addEventListener("click", async () => {
    playTone("click");
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const text = await navigator.clipboard.readText();
        if (text) {
          linkInput.value = text.trim();
          clearLinkBtn.classList.remove("hidden");
          showToast("Link berhasil ditempel", "success");
          return;
        }
      }
      showToast("Tempel link manual dengan Ctrl+V / tahan", "info");
    } catch {
      showToast("Tempel link manual dengan Ctrl+V / tahan", "info");
    }
  });

  customEmojiInput.addEventListener("input", renderEmojiGrid);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (loading) return;

    const trimmed = linkInput.value.trim();
    if (!isValidUrl(trimmed)) {
      playTone("error");
      showToast("Masukkan link channel WhatsApp yang valid", "error");
      return;
    }

    const emoji = getActiveEmoji();
    loading = true;
    submitBtn.disabled = true;
    submitLabel.textContent = "MENGIRIM REAKSI...";
    setStatus("SENDING");
    playTone("click");
    const started = Date.now();

    if (demoMode) {
      await new Promise((r) => setTimeout(r, 750));
      const elapsed = Date.now() - started;
      showResponse({
        ok: true,
        statusCode: 200,
        latencyMs: elapsed,
        emoji,
        summary: "Simulasi reaksi berhasil dikirim (mode demo lokal).",
      });
      setStatus("LIVE");
      pushHistory({
        id: String(Date.now()),
        link: trimmed,
        emoji,
        status: "DEMO",
        time: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
      });
      playTone("success");
      showToast("Simulasi reaksi terkirim!", "success");
      loading = false;
      submitBtn.disabled = false;
      submitLabel.textContent = "KIRIM REAKSI →";
      return;
    }

    try {
      const res = await fetch(buildRequestUrl(trimmed, emoji), { method: "GET" });
      const elapsed = Date.now() - started;
      const rawText = await res.text();
      let ok = res.ok;
      let summary = ok
        ? "Reaksi berhasil dikirim ke channel tujuan."
        : `Permintaan gagal diproses (HTTP ${res.status}).`;

      try {
        const json = JSON.parse(rawText);
        if (json && typeof json === "object") {
          if (typeof json.status === "boolean") {
            ok = json.status && res.ok;
          } else if (typeof json.success === "boolean") {
            ok = json.success && res.ok;
          } else if (typeof json.status === "string") {
            const st = json.status.toLowerCase();
            if (["ok", "success", "true", "berhasil"].includes(st)) ok = res.ok;
            else if (["error", "fail", "failed", "false", "gagal"].includes(st)) ok = false;
          } else if (typeof json.code === "number") {
            ok = json.code >= 200 && json.code < 300;
          }

          const msg = json.message || json.msg || json.error || json.detail || json.result;
          if (msg !== undefined && msg !== null && String(msg).trim() !== "") {
            summary = typeof msg === "object" ? JSON.stringify(msg) : String(msg);
          }
        }
      } catch {
        const snippet = rawText.trim().slice(0, 140);
        if (snippet) summary = snippet;
      }

      // Never leak upstream API URL in visible error text
      summary = summary.replace(/https?:\/\/[^\s"'<>]*api-cloud[^\s"'<>]*/gi, "[server]");

      showResponse({ ok, statusCode: res.status, latencyMs: elapsed, emoji, summary });
      setStatus(ok ? "LIVE" : "ERROR");
      pushHistory({
        id: String(Date.now()),
        link: trimmed,
        emoji,
        status: ok ? "SUCCESS" : "FAILED",
        time: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
      });
      playTone(ok ? "success" : "error");
      showToast(ok ? "Reaksi berhasil dikirim!" : "Gagal memproses reaksi", ok ? "success" : "error");
    } catch {
      const elapsed = Date.now() - started;
      showResponse({
        ok: false,
        statusCode: 0,
        latencyMs: elapsed,
        emoji,
        summary: "Koneksi ke server sedang tidak dapat dijangkau. Coba beberapa saat lagi atau aktifkan Mode Demo.",
      });
      setStatus("ERROR");
      pushHistory({
        id: String(Date.now()),
        link: trimmed,
        emoji,
        status: "FAILED",
        time: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
      });
      playTone("error");
      showToast("Gagal terhubung ke server", "error");
    } finally {
      loading = false;
      submitBtn.disabled = false;
      submitLabel.textContent = "KIRIM REAKSI →";
    }
  });

  pingBtn.addEventListener("click", async () => {
    playTone("click");
    setStatus("SENDING");
    const started = Date.now();
    try {
      const res = await fetch(API_BASE, { method: "GET" });
      const elapsed = Date.now() - started;
      setStatus(res.ok ? "LIVE" : "ERROR");
      let pingMsg = res.ok
        ? `Server aktif dan siap menerima reaksi (${elapsed} ms).`
        : `Server merespon dengan kode ${res.status}.`;
      try {
        const pText = await res.text();
        const pJson = JSON.parse(pText);
        if (pJson && pJson.message) pingMsg = `${pJson.message} (HTTP ${res.status})`;
      } catch {}
      showResponse({
        ok: res.ok || res.status === 400,
        statusCode: res.status,
        latencyMs: elapsed,
        emoji: "⚡",
        summary: res.status === 400 ? `Server aktif dan terhubung (${elapsed} ms).` : pingMsg,
      });
      showToast(`Server merespon (${elapsed} ms)`, res.ok ? "success" : "info");
    } catch {
      const elapsed = Date.now() - started;
      setStatus("ERROR");
      showResponse({
        ok: false,
        statusCode: 0,
        latencyMs: elapsed,
        emoji: "⚡",
        summary: "Tidak dapat terhubung ke server saat ini.",
      });
      showToast("Server tidak dapat dijangkau", "error");
    }
  });

  demoBtn.addEventListener("click", () => {
    playTone("click");
    demoMode = !demoMode;
    demoBtn.classList.toggle("btn-yellow", demoMode);
    demoBtn.classList.toggle("btn-pink", !demoMode);
    demoBtn.textContent = demoMode ? "● MODE DEMO" : "○ MODE LIVE";
    showToast(demoMode ? "Mode Demo aktif" : "Mode Live aktif", "info");
  });

  clearHistoryBtn.addEventListener("click", () => {
    playTone("click");
    history = [];
    writeStorage(STORAGE_HISTORY, history);
    renderHistory();
    showToast("Riwayat dibersihkan", "info");
  });

  window.addEventListener("scroll", () => {
    backTopBtn.classList.toggle("hidden", window.scrollY < 240);
  }, { passive: true });

  backTopBtn.addEventListener("click", () => {
    playTone("click");
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  // Init
  applyTheme();
  renderEmojiGrid();
  renderHistory();
  tickTyping();
})();
