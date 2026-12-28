# Capturing the real product on camera

Part of `tuff-marketing-film`. A runbook for filming the product's own screens — phone, tablet or web — for a
promo, explainer or investor film. Real captures prove the product exists in a way a rebuild never does, and
they cost owner approvals, demo data, a capture window and a machine. Plan them as a shoot.

Nothing here overrides the shared rules: no publishing, no spending, no claim the brand pack does not hold, and
no secret in a repo, a log or a message.

## 1. Capture or rebuild?

Decide per shot, and write the decision in `film-decisions.md`.

| Capture the real app | Rebuild the UI in code |
|---|---|
| A real interaction: a response arriving, a gesture, a live animation nobody would believe as a mock-up | Any frame whose text must be readable at full screen, or must change per language |
| The product's own feel: its spacing, its motion, its chrome | A screen that must be re-rendered for several languages or aspects |
| A screen the film claims exists today | **That same released screen**, rebuilt faithfully, where a capture cannot carry it |
| A hero shot where "this is the actual app" is the point | Anything that would be low-resolution, mid-animation or cropped wrong in a capture |

Both columns are the **released** product. A rebuild is a different way of photographing a screen that exists,
never a way of showing one that does not.

- **Never a photographed screen and never a low-resolution one.** Capture at 2–3× the delivery size and
  convert to the film's constant frame rate; a variable-frame-rate screen recording has no place on a
  Remotion timeline.
- A rebuilt screen is still a product claim: it shows only what the product does today, with the product's own
  wording (`tuff-marketing-languages`, that skill's `references/glossary-and-wording.md`).
- **A screen that does not exist yet, or exists only behind a flag, is not a rebuild — it is a concept,** and
  §7 keeps it out of frame by default. It is allowed only when both of these hold, and it is **Mocked** or
  **Spec-only** in `film-decisions.md` and in the hand-off either way:
  1. the owner has approved that specific shot in writing, as a concept (§2);
  2. the shot carries an on-screen disclosure where the screen is ("concept", "in development", "coming soon"),
     readable in the delivered size and in every language version.

  Without both, it does not go in the film. Nothing about it is ever worded as what the product does today, and
  a concept never appears in a shot whose point is "this is the actual app".

## 2. Written owner GO, before anything launches

List what needs the owner's word, get it in writing, and do not start a stage without it:

| Needs GO | Why |
|---|---|
| Signing into a non-production environment as demo personas, in a named window | Policy, and the environment may be redeployed under you |
| A demo account or tenant, issued from the product's own admin as a **fictional** application | A public sign-up form creates a real lead; a real customer's account is never a set |
| Writes inside that demo tenant (resets, seeded content, extra users) | Someone owns that environment |
| Any feature the shoot needs switched on, and any spend it causes | Both are the owner's call |
| A concept or not-yet-released screen in any shot, and the disclosure wording that goes on it | It is not what the product does today (§1) |
| Screen-recording and accessibility permissions on the machine | The OS prompts a human |
| A human voice for any shot where a person speaks to the product | Never a TTS voice for a user |
| Naming and the legal line on screen, and that no real customer data appears | Honesty |

## 3. Staging, never production

- Production holds real customers and real people. Capture there is not a risk trade-off; it is out.
- Staging redeploys. **Pin the build** (commit or version) for the whole shoot, agree a freeze or a window, and
  print the build into the shot log. A re-deploy mid-set changes the UI between two shots of one sequence.
- Check whether the environment's data is a mock. Seeded or mock-backed screens show invented figures: they
  can be a legitimate demo set, but no number in them may reach a card, a caption or a claim.

## 4. Demo accounts, cast and the limits that bite

- **One account per film role** (an administrator, an operator, an end user), issued fresh. Note which role
  appears in which shot.
- **Credentials** live in one `0600` file outside the repo, read by the driver script. Never typed into a
  terminal, never printed, never pasted into a message, never committed. Refer to them by name.
- **Device and session binding.** Many products bind one device or one live session per account: a second
  sign-in silently signs the first out, mid-take, or a web sign-in is refused while a phone holds the slot.
  Check the product's binding rule *before* the capture day, and plan one device per account. Retrying does
  not help; a different account does.
- **Per-account daily caps** (generations, AI calls, exports) run out during retakes. Ask for the cap, divide
  it by the number of takes you expect, and request extra accounts rather than burning the hero account.
- **Screen-capture protection.** Apps often blank their output while a user is signed in. Find the switch (a
  build or environment flag), keep it to the capture build, and **test it on day one**: record five seconds,
  sign in, and check the clip is not black. Never disable it on a production build.
- A fresh, dedicated device or profile per set, named for the shoot. Never the owner's signed-in browser
  profile and never a device another project is using.

## 5. Per-language capture

The languages the product's UI has and the languages the film ships in are two different lists. Write the
matrix before the shoot:

| Film language | UI chrome | On-screen content | Falls back to |
|---|---|---|---|
| source | source | the source-language set | — |
| a language the product has | that language | that language's content | — |
| a language the product does not have | — | — | the source-language captures |

- A film that shows the product in a language it does not support is a false claim. Default to source-language
  screens with translated narration and cards, and let the owner decide (`tuff-marketing-languages`, product
  truth).
- Set the UI language **inside the app, per account**, and confirm it on the first frame of every set: a
  product that starts in one language can leak it into a date picker, a month name or an empty state.
- **Record the pixel rect of every element an overlay will touch** (a field, a result line, a chip), per
  language. Labels differ in length, so the rects move.

## 6. Methods

| Need | Method |
|---|---|
| Device motion | the platform's own recorder (simulator/emulator `recordVideo`, or a device recording), in real time, then converted to the film's constant fps |
| Device stills | the platform's screenshot command, at native resolution |
| Web stills | a headless browser at 2× device scale factor, a fresh profile, the film's chrome language |
| Web motion | a screen recording of one dedicated window; a test runner's own video is too low-quality for a master |
| Audio | captured **separately**: most screen recorders write no sound |
| Cursor and taps | drawn in the film, never recorded |

Run long sessions with sleep disabled, start servers under a terminal multiplexer (a server started from a tool
session dies with it), and keep developer overlays out of frame.

## 7. Never in frame

- Test and seed strings, QA account names, "Demo"/"Test" labels the owner has not cleared.
- Raw JSON, debug keys, internal ids, error toasts, empty states, loading skeletons.
- Developer-tool overlays: warning boxes, a dev menu, a dev-server picker, a hot-reload badge.
- OS notifications, other apps' banners, the time or battery where it contradicts the shot.
- Anything in review, behind a flag, or superseded by a newer design — unless it is an approved, disclosed
  concept shot under §1, and labelled Mocked or Spec-only in the hand-off.
- Any figure, price or result not in brand pack §3, and any two figures whose meanings differ shown side by
  side.
- Real customer data, real people's faces and names, and the production environment in any form.

## 8. Continuity

1. **A value shown twice must match.** Capture the shot that *sets* the value first, write it into the shot
   log, and make the later shot show the same one.
2. **A hero interaction is one continuous real-time take**, long enough for the whole beat, with its own audio,
   never sped up. Cut-ins and speed-ups are what make a demo look staged.
3. One account, one device, one build per set. A re-shoot of one shot re-shoots its continuity partner too.
4. **Log every take:** time, language, role, device, build, take number, and the values on screen.

## 9. Machine courtesy and clean-up

One heavy job at a time, and never a capture while a render is running: both want the whole machine. Stop the
recorders, shut down the simulators and close the browser when the slot ends, and say the machine is free.

## 10. Files and the switch to "real"

- Captures go in a gitignored folder per language, listed in the README's regeneration table like any other
  heavy media (`render-and-master.md` §4).
- Each shot keeps its placeholder until **a person** has checked the frame against §7 and the shot log; only
  then is that shot switched to the real capture, per language.
- Store the approved captures durably. A capture is not reproducible: the data, the build and the window are
  gone.
