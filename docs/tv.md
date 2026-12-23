# OpenSky on a TV (no touchscreen)

**TV mode** is for a screen nobody touches, like a TV on the kitchen wall. The TV just shows the week, the lists,
the weather and photos, and the family changes things **from their phones**:

- **Events:** in the Google Calendar app (or iCloud, Outlook…). The TV shows them within a few minutes.
- **Groceries and chores:** in the Todoist app. The TV shows them within two minutes.
- **Photos and settings:** OpenSky's phone page. The TV shows a QR code when you ask for it.

What TV mode changes:
- No left button bar and no buttons only a finger could use (Add Event, the week arrows, Add item, See all).
- Everything is **25% bigger**, so it reads from across the room. The page fills the TV with fewer, bigger things.
- No mouse pointer and no on-screen keyboard.
- **Phone setup opens without a tap.** It opens by itself the first time. After that, press **OK on the TV's own
  remote** (most TVs pass their remote's buttons to the Pi over HDMI-CEC); press OK again or **Back** to hide it.
  `opensky phone` opens it too. An expired pairing code is replaced by itself, and the card goes away by itself.
- **Real TV standby at night:** "Automatic" sleep turns the TV off over HDMI-CEC when the TV answers, instead of
  just showing black.
- **Photos take turns with Home.** The photo frame normally waits for a touch to end; on a TV it gives the screen back
  to Home after a minute, so the TV shows Home for 10 minutes, then your photos for a minute, and so on.
- Plug in a **mouse** and move it: the bar and buttons come back (the screen's own Settings too) until it's left
  alone for 20 seconds. (Keys don't: on a TV they're the remote's buttons.)

## What you need
- A **Raspberry Pi 5** (or 4) with its power supply, a **microSD card** (32 GB or bigger) and a **micro-HDMI to HDMI cable**.
- A **TV** with an HDMI input, any resolution. OpenSky fits its layout to the screen, so a 720p TV (which the Pi
  usually runs at 1360×768 or 1280×720) shows the same as a 1080p one, just a little less sharp. Let the Pi use the
  resolution it picks by itself, which is the TV's own: sending 1080p to a 720p TV makes the TV shrink the picture,
  which blurs small text.
- **Your phone**, and for the install a **computer** (or an SSH app on your phone, e.g. Termius). No keyboard or
  mouse needed, but one is handy if something goes wrong.

## 1. Get the TV ready
These steps are for a VIZIO TV; other TVs have the same settings under other names.
1. Plug the Pi into one of the TV's HDMI inputs and pick that input.
2. **Turn on CEC** (it lets the Pi switch the TV off at night and back on in the morning):
   remote **Menu → System → CEC → Enable** (on some models *CEC Function → On*), then **Device Discovery**.
   Other brands call it Anynet+ (Samsung), SimpLink (LG), BRAVIA Sync (Sony) or "Control other devices".
3. **Show the whole picture:** set **Wide** (or *Picture size / Aspect ratio*) to **Normal**, not Zoom or
   Panoramic. If the edges are still cut off later, see [Edges are cut off](#edges-are-cut-off).

## 2. Put Raspberry Pi OS on the card
Follow [install.md, step 1](install.md#1-put-raspberry-pi-os-on-the-card), and in **Edit settings**:
- set the **hostname** to `opensky` (so you can reach it as `opensky.local`)
- turn on **SSH** (with a password is fine)

Put the card in the Pi and switch it on. The TV shows the Pi's desktop after a few minutes.

## 3. Install OpenSky over SSH
On the computer, open a terminal (Windows: *Terminal* or *PowerShell*; Mac: *Terminal*) and sign in to the Pi with
the username you chose:
```bash
ssh pi@opensky.local
```
Then install it the same way as on a touchscreen ([install.md, step 2](install.md#2-install-opensky)):
```bash
git clone https://github.com/CosmoJM/OpenSky.git ~/OpenSky
cd ~/OpenSky
./install.sh
```
> Using a copy of OpenSky with TV mode that isn't in the main OpenSky yet (your own fork)? Clone that address
> instead, and add `"update": { "channel": "main" }` in the next step, so `opensky update` follows that copy's main
> branch rather than OpenSky's releases (which wouldn't have TV mode).

Answer the installer's questions (yes to all the yes/no ones). Then **turn on TV mode**: type `opensky edit`, and add
this line just after the first `{`:
```json
  "screen": { "tv": true },
```
Save with Ctrl+O, Enter, exit with Ctrl+X, then restart the Pi: `sudo reboot`.

## 4. Set it up from your phone
After the restart the TV shows **Set up from your phone** with a QR code and a 6-digit code. Scan it with your
phone's camera (the phone must be on the same Wi-Fi) and type the code. Then:

**Your family:** the name shown at the top, and your town for the weather.

**Calendars — Google, the simple way.** The TV only shows events; everyone adds and changes them in Google
Calendar on their own phone. So OpenSky only needs to *read* the calendar:
1. On a computer, open Google Calendar → ⚙ **Settings** → pick the calendar on the left → **Integrate calendar** →
   copy the **Secret address in iCal format**.
2. On the phone page: **Calendars → Add a calendar → Link**, paste it, pick a name and a color.
3. Do the same for each calendar (one per person is nice: each gets its own color).
4. Remove the **Family · On this screen** calendar OpenSky starts with: on a TV nobody can add events to it.

If new events take too long to appear on the TV, use the Google sign-in way in
[google-calendar.md](google-calendar.md) instead. It reads Google directly, but takes about 10 minutes to set up.

**Lists — Todoist.** OpenSky's own lists can only be changed on the screen, so on a TV use Todoist, a free app
for iPhone and Android:
1. In Todoist, make two projects: **Groceries** and **Chores**. **Share** each one with the family (open the
   project → Share). The free plan is enough for this.
2. In Todoist on a computer: **Settings → Integrations → Developer → API token**, copy it.
3. On the phone page: **Lists**. Set each list's **Kept in** to **Todoist** (or add new lists named like the
   projects), and paste the token into **Todoist API token**.

**Photos:** **Photos → Add photos from this phone**, and pick as many as you like.

Tap **Finish**. OpenSky restarts with everything on the TV.

## 5. Turn the TV off at night
The night schedule is a setting on the screen itself. Two ways to set it without a touchscreen:
- **With a mouse** (any USB mouse, plugged in for a minute): move it, and the left bar appears. Open **Settings**.
  Under **Sleep at night**, switch on **Turn the screen off at night** and set **Off at** and **On at**. Leave
  **Sleep turns off by** on **Automatic (recommended)**: in TV mode that's TV standby when the TV answers. Click
  **Test** next to it: the TV should switch off and come back after 10 seconds.
- **Over SSH:** `nano ~/OpenSky/config/device.json` and put in (change the times to yours):
  ```json
  { "sleep": { "enabled": true, "off": "22:00", "on": "06:30" }, "screenOff": "auto" }
  ```
  Save, then `opensky restart`.

## Optional: a QR code always on the TV
If your TV's remote can't reach the Pi (pressing OK does nothing), the TV can show the phone page's QR code and
its pairing code in the bottom-right corner all the time: phone setup → **Extras** → **QR code always on the screen**,
then **Finish**. (Or `"setup": { "alwaysOn": true }` with `opensky edit`.) Scan it, type the code next to it, done.

**Anyone who can see the TV can then open phone setup**, so a visiting friend could change settings or add photos.
Some things still need the pairing card that `opensky phone` (or Settings on the screen) opens, so your passwords
never leave the Pi through the corner code:
- downloading a backup **with passwords**, switching on passwords in automatic backups, and restoring a backup
- setting up or changing **Home Assistant, iCloud / CalDAV and Immich** accounts (a changed server address would get
  their saved password)

The code changes every 10 minutes. Someone on your Wi-Fi guessing codes gets 15 tries an hour; then pairing pauses for
an hour, and the corner says until when.

Photo frame timing: `"photos": { "frameMinutes": 10, "frameSeconds": 60 }` (Home for 10 minutes, photos for 60
seconds; `frameMinutes: 0` turns the photo frame off).

## Everyday
| To… | Do this |
|---|---|
| Add or change an event | The Google Calendar app (or your calendar app) on your phone |
| Add groceries, tick off chores | The Todoist app |
| Add photos, change settings | Press **OK** on the TV remote and scan the QR code on the TV (OK again or Back hides it). Or `opensky phone` over SSH, or the QR code in the corner when it's always on |
| Make text bigger or smaller | `opensky edit` → `"look": { "scale": 1.3 }` (TV mode's own size is 1.25; above about 1.35 things start to get cut off), then `opensky restart` |
| Use the screen's own buttons for a while | Plug in a mouse and move it |
| Go back to touchscreen behavior | `opensky edit` → `"screen": { "tv": false }`, then `opensky restart` |

## If something's off
### Edges are cut off
Most TVs "overscan": they enlarge the picture a little and cut off its edges. First try the TV's picture settings
(*Wide / Picture size / Aspect ratio* → **Normal**, *Just Scan*, *Screen Fit* or *Full Pixel*; some TVs only offer
it once the input is named **PC** or **Computer**). If the TV has nothing like that, shrink the Pi's picture instead:
`sudo nano /boot/firmware/cmdline.txt` and add this to the end of the (single) line, with a space before it. Use
your TV's resolution: `1360x768` on a 720p VIZIO, as here, or `1920x1080` on a 1080p TV.
```
video=HDMI-A-1:1360x768@60,margin_left=28,margin_right=28,margin_top=16,margin_bottom=16
```
Restart the Pi (`sudo reboot`), then raise or lower the numbers until everything fits. (`HDMI-A-1` is the HDMI port
next to the power plug; the other one is `HDMI-A-2`.) OpenSky fits itself into whatever space is left.

### The TV doesn't switch off at night (or only goes black)
- Check that CEC is on in the TV's menu (step 1), then restart OpenSky (`opensky restart`). OpenSky only offers TV
  standby when the TV answers over CEC.
- In Settings (with a mouse), **Sleep turns off by** lists **TV standby (HDMI-CEC)** when the TV answers. Pick it and
  tap **Test**.
- If the TV never answers, **Black screen + dim** still works; the TV just stays on, showing black.

### OK on the TV remote does nothing
- The TV must be showing the Pi's input, with CEC on (step 1). Then `opensky restart`, and try again.
- To see whether the remote's buttons reach the Pi at all: `sudo cec-ctl -d /dev/cec0 -M`, press OK and the arrows,
  and look for `USER_CONTROL_PRESSED` lines (Ctrl+C stops it). No lines: this TV doesn't pass its remote on, so use
  `opensky phone` or the [QR code that's always on the TV](#optional-a-qr-code-always-on-the-tv).
- The card won't close while a phone is in the middle of setup, so a stray press can't cut it off. It closes by itself
  after **Finish**.

### The phone setup card isn't on the TV
Press OK on the TV remote, or run `opensky phone`. The card closes by itself after 30 minutes without a phone, and after **Finish**. Or turn on
the [QR code that's always on the TV](#optional-a-qr-code-always-on-the-tv).

### Everything else
[troubleshooting.md](troubleshooting.md) covers calendars, lists, photos and the phone page.
