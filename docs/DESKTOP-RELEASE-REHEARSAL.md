# Axiom desktop release rehearsal

Use this gate before publishing a Mac or Windows update. Use a disposable test
account or machine, a synthetic copy of a service, one real HDMI/USB-C display and
a known-good local H.264 MP4. Never rehearse against a church's current service
profile. Record the app version/build, OS/architecture, display model or adapter,
and the outcome of each step. A pass on one OS does not count for the other.

## 1. Private packaged upgrade and persistence

On each platform, use the matching published **0.4.44** executable and a separately
packaged candidate. Verify the baseline installer/ZIP/DMG against the published
release checksum before using it. On Mac, mount the DMG and copy the app to a
temporary folder. On Windows, extract the portable baseline or install into a
disposable VM and package the candidate in a separate folder. Do not point the
script at an active church profile.

From the checkout with development dependencies installed:

```sh
node desktop/rehearse-upgrade.cjs "/path/to/0.4.44/Axiom" "/path/to/candidate/Axiom"
```

On macOS the executable is `Axiom.app/Contents/MacOS/Axiom`; on Windows use
`Axiom.exe`. The script launches actual packaged apps with a temporary shared
profile. It creates a service and song through the baseline UI, uploads a generated
photo background, changes the theme and waits for the saved state. It compares
that data after opening the candidate, rehearses Preview/Go Live/Blackout using a
second **window**, edits a lyric and fully quits/relaunches to verify that the new
edit was saved. Renderer HTTP is blocked by the test; this is not a test of an
OS-level network or monitor disconnection. Optionally set
`AXIOM_EXPECTED_CANDIDATE_COMMIT` to enforce the expected packaged source revision.

Before signing off an installer, repeat the upgrade with the **installer** in a
disposable test account (Windows in-app update/NSIS, Mac replace the same app in
Applications). Save or back up the test data first, close the app and install over
0.4.44. Keep a complete pre-upgrade profile backup: 0.4.44 cannot open a
candidate workspace containing a new empty section heading. For rollback,
restore the pre-upgrade profile rather than reusing the candidate's files.
After launching, confirm services, song text and explicit verse breaks,
saved backgrounds, stored video assets and settings. Edit a lyric and a setting,
wait for Saved, exit entirely and reopen. Test opening and applying a background
from the library, not just that its name is listed. Do not treat a fresh default
profile or a same-version candidate as proof of installer upgrade.

## 2. Real Sunday service takeover (Mac, then Windows)

1. With the OS set to **Extend**, connect a second physical display. Disable Wi-Fi
   and unplug Ethernet (or disable the adapter). Launch Axiom from a cold start.
   Open the existing test service and cue its first lyric.
2. Open **External display**. The physical audience display should show Program,
   never the editor or the queued lyric until **Go Live**. Put the lyric live.
   Verify long Scripture references remain readable, and 3-, 4- and 5-line lyrics
   keep their written breaks, including on a bright background. Repeat at normal
   and compact control-window sizes.
3. Cue a local MP4 while lyrics are on air. Preview play/pause and drag to a known
   time. Confirm the audience keeps the current slide, then press Go Live and
   verify the actual projector plays from the cue. Inspect Program time remaining
   and pause/restart; listen for audio at the intended output only.
4. Unplug the projector during playback, reconnect it, and recover Program. While
   unplugged, the operator's screen must not start showing private work on a
   reconnected display. If recovery requires reopening External display, check
   that the button remains obvious and the existing service/playback choice is
   retained. Record automatic vs manual recovery accurately.
5. Close both drawers. Ask a second volunteer to find the next slide, cue it, use
   **Go Live**, **Blackout**, then restore. They should be able to tell what is
   queued and what is visible to the audience without being coached.
6. While offline, add a text slide, song, Bible verse or local media between existing
   sections. Verify exact placement, then one-step Undo. Reopen the service and
   verify the saved order. A named section should not add an audience-visible
   blank slide. Test multi-slide background and font changes privately.
7. Quit the editor and relaunch offline. Check retained data and switch the
   external display back to the same safe workflow. Reconnect the network only
   after the offline walk-through is complete.

## Release gate

| Sign-off | macOS (architecture + OS) | Windows (OS + architecture) |
| --- | --- | --- |
| Packaged test profile upgrade/relaunch | Not run | Not run |
| Installed 0.4.44 upgrade | Not run | Not run |
| Physical-display offline takeover/hot-plug | Not run | Not run |

Do not publish while any gate is unverified or while a release-blocking failure
is open. Record expected versus observed behavior and a reproducible test step.
Code-level and headless Chromium tests complement, but cannot replace, these checks.
