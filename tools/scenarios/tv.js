// TV mode (screen.tv, docs/tv.md): a screen nobody touches. No left bar, touch-only buttons, pointer or on-screen
// keyboard, and bigger; a mouse brings the bar back for a while; `opensky phone` opens phone setup without a tap;
// the QR code always in a corner (setup.alwaysOn); "Automatic" sleep is TV standby over HDMI-CEC (test mode: the
// commands are only logged).
const fs = require("fs"), path = require("path");
module.exports = async (page, h) => {
  const R = {}; const ok = (k, v, i) => { R[k] = v; h.log(`${v ? "PASS" : "FAIL"}  ${k}${i !== undefined ? "  — " + JSON.stringify(i) : ""}`); };
  const until = async (fn, tries = 40) => { for (let i = 0; i < tries && !(await fn()); i++) await h.sleep(250); return fn(); };
  const shown = (sel) => page.evaluate((s) => [...document.querySelectorAll(s)].some((e) => getComputedStyle(e).display !== "none" && e.getBoundingClientRect().width > 0), sel);
  const log = async () => h.serverLog().split("\n").filter((l) => /screen \(test mode, not run\)/.test(l)).map((l) => l.replace(/.*not run\): /, ""));
  const asleep = () => page.evaluate(() => MM.getModules().withClass("MMM-OpenSky-Sidebar")[0].isAsleep());

  // 1 what a TV shows
  const look = await page.evaluate(() => ({
    tv: document.documentElement.classList.contains("os-tv"), zoom: document.body.style.zoom,
    cursor: getComputedStyle(document.querySelector(".hd-root")).cursor,
    keyboard: MM.getModules().withClass("MMM-OpenSky-Keyboard").length
  }));
  const hidden = !(await shown(".os-side-wrap")) && !(await shown(".hd-nav")) && !(await shown(".lc-add-item"));
  ok("TV mode: no left bar, no Add Event / week arrows / Add item, no pointer, no on-screen keyboard, 1.25× bigger",
    look.tv && hidden && look.zoom === "1.25" && look.cursor === "none" && look.keyboard === 0, look);
  await h.shot("tv-home");
  const cornerCode = () => page.evaluate(() => { const c = document.querySelector(".osu-corner"); const code = c && c.querySelector(".osu-corner-code"); return c && !c.hidden && code ? code.textContent : null; });
  ok("always on: the QR code and the pairing code are in the corner", /^\d{3} \d{3}$/.test((await until(cornerCode, 40)) || ""), await cornerCode());

  // 2 a mouse moved for a moment: the bar and buttons come back, then go again
  await page.evaluate(() => { MM.getModules().withClass("MMM-OpenSky-Sidebar")[0].config.tvAwakeSeconds = 2; });
  await page.mouse.move(400, 400); await page.mouse.move(700, 500);
  await h.sleep(400);
  const back = (await shown(".os-side-wrap")) && (await shown(".hd-nav"));
  await h.sleep(2600);
  ok("a mouse brings the bar and buttons back, and they go again when it's left alone", back && !(await shown(".os-side-wrap")));

  // 3 `opensky phone` (its request file, next to the settings file) opens phone setup without a tap
  fs.writeFileSync(path.join(__dirname, "..", "out", ".open-phone-setup"), "");
  const card = await until(() => page.evaluate(() => document.querySelectorAll(".osu-code span").length === 6), 40);
  ok("opensky phone: the pairing card opens on the screen, without its Close / New code buttons (and the corner steps aside)",
    card && !(await shown(".osu-actions")) && !(await shown(".osu-corner")) && !fs.existsSync(path.join(__dirname, "..", "out", ".open-phone-setup")));
  await page.evaluate(() => MM.getModules().withClass("MMM-OpenSky-Setup")[0].close(true));
  ok("closing the pairing card brings the corner code back", !!(await until(cornerCode, 20)));

  // 3b the TV remote (its buttons come over HDMI-CEC as keys): arrows do nothing, OK shows the card, OK again hides it
  const cardUp = () => page.evaluate(() => !!document.querySelector(".osu-pair"));
  await page.keyboard.press("ArrowUp"); await h.sleep(300);
  const quietArrows = !(await cardUp()) && !(await shown(".os-side-wrap"));
  await page.keyboard.press("Enter");
  const shownByOk = await until(cardUp, 20);
  await page.keyboard.press("Enter"); await h.sleep(400);
  ok("the TV remote: arrows do nothing, OK shows the pairing card, OK again hides it", quietArrows && shownByOk && !(await cardUp()));

  // 4 night: "Automatic" (the default) turns a TV that answers over HDMI-CEC to standby, and back on
  await page.evaluate(() => MM.getModules().withClass("MMM-OpenSky-Sidebar")[0].notificationReceived("OPENSKY_SLEEP"));
  await until(asleep);
  await until(async () => (await log()).some((l) => /cec-ctl .*--standby/.test(l)), 20);
  const off = (await log()).some((l) => /cec-ctl .*--standby/.test(l));
  await h.sleep(3000);
  await page.evaluate(() => MM.getModules().withClass("MMM-OpenSky-Settings")[0].sendSocketNotification("OS_SET_FAKE_INPUT"));
  await until(async () => !(await asleep()));
  ok("TV mode: Automatic sleep = TV standby over HDMI-CEC, and the TV comes back on",
    off && (await log()).some((l) => /--image-view-on/.test(l)) && !(await asleep()), (await log()).slice(-3));

  const all = Object.values(R).every(Boolean);
  h.log(`SUMMARY: ${all ? "ALL CHECKS PASSED" : "SOME CHECKS FAILED"} (${Object.values(R).filter(Boolean).length}/${Object.keys(R).length})`);
};
module.exports.patchSettings = (s) => { s.screen = { ...(s.screen || {}), tv: true }; s.setup = { ...(s.setup || {}), alwaysOn: true }; };
