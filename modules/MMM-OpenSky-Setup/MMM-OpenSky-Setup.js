/* MMM-OpenSky-Setup — "Set up from your phone" on the screen.
 * - The first time OpenSky starts: a welcome card offering phone setup (once; "Not now" is remembered).
 * - Settings → "Set up from your phone" (OPENSKY_SETUP_OPEN): a card with a QR code, the address and a 6-digit
 *   pairing code. It follows along: phone connected → saved → done, then closes. The web server behind it
 *   (node helper) only runs while this card is open, or while a paired phone is still busy with it.
 * - `opensky phone` on the Pi (OS_SETUP_OPEN from the node helper): the same card, without a tap; a sleeping screen wakes.
 * - TV mode (opensky.json → screen.tv), where nobody can tap: the first start goes straight to the pairing card, an
 *   expired code is replaced by itself, and the card closes by itself when setup stops. The TV's own remote (its
 *   buttons reach the Pi over HDMI-CEC as keys): OK shows the card; OK again or Back hides it, unless a phone is in
 *   the middle of setup. Which key name OK becomes depends on the TV, so a few are accepted (REMOTE_OK).
 * - Always on (opensky.json → setup.alwaysOn): the QR code and the current pairing code stay in the bottom-right
 *   corner of every page, so anyone who can see the screen can open phone setup (the node helper keeps the server
 *   running and changes the code every 10 minutes). Hidden while the pairing card is open.
 */
// TV remote buttons as they reach the browser (HDMI-CEC → Linux → the screen): OK is "Enter" on some TVs and a key
// with no name ("Unidentified") on others; Back/Exit vary the same way. Arrows and the rest are left alone.
const REMOTE_OK = ["Enter", "Select", "Accept", "Unidentified", "OK"];
const REMOTE_BACK = ["Escape", "BrowserBack", "GoBack", "Back", "Close", "Exit", "Backspace"];

Module.register("MMM-OpenSky-Setup", {
  defaults: {
    tv: false,                 // opensky.json → screen.tv
    tvCloseSeconds: 10,        // TV mode: how long "Setup has closed" stays on the screen
    alwaysOn: false            // opensky.json → setup.alwaysOn: the QR code and pairing code always in a corner
  },

  getStyles() { return ["MMM-OpenSky-Setup.css"]; },
  getScripts() { return ["modules/opensky-lib/client/vendor/qrcode.js"]; },

  start() {
    this.mode = null;          // null | "welcome" | "pair"
    this.info = null;          // { urls, code, expiresAt }
    this.status = "waiting";   // waiting | paired | saved | closed | error
    this.serverUp = false;     // always on: the phone page can be reached (the corner shows)
    if (this.config.tv) document.addEventListener("keydown", (e) => this.remoteKey(e), true);
    this.sendSocketNotification("OS_SETUP_INIT", { alwaysOn: !!this.config.alwaysOn });
    setInterval(() => this.tick(), 1000);
  },

  getDom() { return document.createElement("div"); },   // the card lives on <body>

  notificationReceived(n) {
    if (n === "OPENSKY_SETUP_OPEN") this.openPair();
  },

  socketNotificationReceived(n, p) {
    if (n === "OS_SETUP_WELCOME" && p && p.show && !this.mode) {
      if (this.config.tv) this.openPair();   // nobody can tap "Set up on my phone" on a TV
      else { this.mode = "welcome"; this.render(); }
    }
    else if (n === "OS_SETUP_OPEN") {        // `opensky phone` on the Pi
      this.sendNotification("OPENSKY_WAKE");
      this.openPair();
    }
    else if (n === "OS_SETUP_READY") { this.info = p; this.serverUp = true; if (this.status === "error" || this.status === "closed") this.status = "waiting"; if (this.mode === "pair") this.render(); this.renderCorner(); }
    else if (n === "OS_SETUP_PAIRED") { this.status = "paired"; this.renderStatus(); }
    else if (n === "OS_SETUP_SAVED") { this.status = "saved"; this.renderStatus(); }
    else if (n === "OS_SETUP_STOPPED") {
      this.serverUp = false;
      this.renderCorner();
      if (this.mode !== "pair") return;
      const finished = /finished/.test(p.reason || "");
      this.status = finished ? "done" : /busy|start/i.test(p.reason || "") ? "error" : "closed";
      this.errorText = p.reason;
      this.renderStatus();
      if (finished) setTimeout(() => this.close(false), 4000);
      // TV mode: nobody can tap Close — the card goes by itself (unless it was opened again meanwhile)
      else if (this.config.tv) setTimeout(() => { if (this.mode === "pair" && (this.status === "closed" || this.status === "error")) this.close(false); }, this.config.tvCloseSeconds * 1000);
    }
  },

  openPair() {
    this.mode = "pair";
    this.status = "waiting";
    this.info = null;
    this.render();
    this.renderCorner();
    this.sendSocketNotification("OS_SETUP_START");
  },

  close(stop = true) {
    if (stop) this.sendSocketNotification("OS_SETUP_STOP");
    this.mode = null;
    if (this.host) this.host.innerHTML = "";
    this.renderCorner();
  },

  // TV mode: the TV remote's OK shows the pairing card; OK again or Back hides it
  remoteKey(e) {
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ""))) return;   // typing on a real keyboard
    if (document.body.classList.contains("kb-open") ||
      document.querySelector(".calendar-editor-overlay, .osl-overlay, .osp-overlay, .os-pop-overlay, .ost-overlay:not([hidden])")) return;   // another popup has the keys
    const ok = REMOTE_OK.includes(e.key), back = REMOTE_BACK.includes(e.key);
    if (!ok && !back) return;
    if (this.mode === "pair") {
      // a phone in the middle of setup isn't cut off by a stray press: the card goes by itself after Finish
      if (this.status === "paired" || this.status === "saved") return;
      e.preventDefault();
      this.close(true);
    } else if (ok) {
      e.preventDefault();
      this.sendNotification("OPENSKY_WAKE");
      this.openPair();
    }
  },

  // Always on: the QR code and pairing code in the bottom-right corner (not while the pairing card is open)
  renderCorner() {
    if (!this.config.alwaysOn) return;
    if (!this.corner) {
      this.corner = document.createElement("div");
      this.corner.className = "osu-corner";
      this.corner.setAttribute("aria-label", "Change from your phone: scan the code");
      document.body.appendChild(this.corner);
    }
    const info = this.info;
    const show = !!(info && info.urls && info.urls.length && this.serverUp && this.mode !== "pair");
    this.corner.hidden = !show;
    if (!show) { this.cornerKey = null; return; }
    const paused = info.pausedUntil > Date.now();
    const key = JSON.stringify([info.urls[0], info.code, paused]);
    if (key === this.cornerKey) return;
    this.cornerKey = key;
    this.corner.innerHTML = `<div class="osu-corner-qr">${this.qr(info.urls[0])}</div>
      <div class="osu-corner-text"><b>Change from your phone</b>${paused ? `<span class="osu-corner-paused"></span>` : `<span class="osu-corner-code"></span>`}<small></small></div>`;
    if (paused) {
      const at = new Date(info.pausedUntil).toLocaleTimeString((typeof config !== "undefined" && config.locale) || "en-US", { hour: "numeric", minute: "2-digit" });
      this.corner.querySelector(".osu-corner-paused").textContent = `Paused until ${at}`;
    } else this.corner.querySelector(".osu-corner-code").textContent = `${info.code.slice(0, 3)} ${info.code.slice(3)}`;
    this.corner.querySelector("small").textContent = `Same Wi-Fi · ${info.urls[0].replace(/^http:\/\//, "")}`;
  },

  /* ---------------- drawing ---------------- */
  host_() {
    if (!this.host) { this.host = document.createElement("div"); this.host.className = "osu-host"; document.body.appendChild(this.host); }
    return this.host;
  },

  phoneIcon: `<svg viewBox="0 0 24 24"><rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/></svg>`,

  render() {
    const h = this.host_();
    if (!this.mode) { h.innerHTML = ""; return; }
    if (this.mode === "welcome") {
      h.innerHTML = `
        <div class="osu-overlay">
          <div class="osu-card osu-welcome">
            <img class="osu-brand" src="modules/opensky-lib/client/assets/opensky-icon.png" alt="">
            <h2>Welcome to OpenSky!</h2>
            <p>Add your calendars, lists, photos and more from your phone — it takes a couple of minutes.</p>
            <div class="osu-actions">
              <button class="osu-btn osu-later">Not now</button>
              <button class="osu-btn osu-primary osu-go">Set up on my phone</button>
            </div>
            <div class="osu-foot">You can always find this later in Settings.</div>
          </div>
        </div>`;
      h.querySelector(".osu-go").onclick = () => this.openPair();
      h.querySelector(".osu-later").onclick = () => this.close(true);
      return;
    }
    const info = this.info;
    h.innerHTML = `
      <div class="osu-overlay">
        <div class="osu-card osu-pair">
          <button class="osu-x" aria-label="Close">×</button>
          <div class="osu-left">
            <div class="osu-qr">${info ? this.qr(info.urls[0]) : `<div class="osu-qr-wait">…</div>`}</div>
            <div class="osu-scan">Scan with your phone's camera</div>
          </div>
          <div class="osu-right">
            <h2>Set up from your phone</h2>
            <ol class="osu-steps">
              <li>Join the same Wi-Fi as this screen.</li>
              <li>Scan the code, or open <b class="osu-url"></b></li>
              <li>Enter this pairing code:</li>
            </ol>
            <div class="osu-code">${info ? [...info.code].map((d, i) => `<span>${d}</span>${i === 2 ? `<i></i>` : ""}`).join("") : ""}</div>
            <div class="osu-expiry"></div>
            <div class="osu-status"></div>
            ${this.config.tv ? `<div class="osu-tv-hint">Press OK on the TV remote to close</div>` : ""}
            <div class="osu-actions">
              <button class="osu-btn osu-newcode">New code</button>
              <button class="osu-btn osu-close">Close</button>
            </div>
          </div>
        </div>
      </div>`;
    if (info) h.querySelector(".osu-url").textContent = info.urls[0].replace(/^http:\/\//, "");
    h.querySelector(".osu-x").onclick = () => this.close(true);
    h.querySelector(".osu-close").onclick = () => this.close(true);
    h.querySelector(".osu-newcode").onclick = () => this.sendSocketNotification("OS_SETUP_NEWCODE");
    this.renderStatus();
    this.tick();
  },

  qr(text) {
    try {
      const q = qrcode(0, "M");   // vendor/qrcode.js (MIT, Kazuhiko Arase)
      q.addData(text);
      q.make();
      return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
    } catch (e) { return `<div class="osu-qr-wait">QR unavailable</div>`; }
  },

  renderStatus() {
    const el = this.host && this.host.querySelector(".osu-status");
    if (!el) return;
    const text = {
      waiting: "Waiting for your phone…",
      paired: "Phone connected — carry on there",
      saved: "Saved! Tap Finish on your phone when you're finished",
      done: "All done — OpenSky is restarting with your settings",
      closed: "Setup has closed",
      error: `Couldn't start phone setup (${this.errorText || "error"})`
    }[this.status];
    el.className = `osu-status is-${this.status}`;
    el.innerHTML = `<i></i><span></span>`;
    el.querySelector("span").textContent = text;
  },

  tick() {
    // always on: a pause for wrong codes has ended → the code shows again
    if (this.info && this.info.pausedUntil && Date.now() > this.info.pausedUntil) { this.info.pausedUntil = 0; this.renderCorner(); }
    const el = this.host && this.host.querySelector(".osu-expiry");
    if (!el || !this.info) return;
    const s = Math.max(0, Math.round((this.info.expiresAt - Date.now()) / 1000));
    // TV mode: nobody can tap New code — an expired code is replaced by itself (once per code)
    if (this.config.tv && s === 0 && this.status === "waiting" && this.renewedFor !== this.info.expiresAt) {
      this.renewedFor = this.info.expiresAt;
      this.sendSocketNotification("OS_SETUP_NEWCODE");
    }
    el.textContent = this.status !== "waiting" ? "" : s > 0 ? `The code works for ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : "This code has expired — tap New code";
  }
});
