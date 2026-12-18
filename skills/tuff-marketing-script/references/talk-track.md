# Talk track: selling each point live

Part of `tuff-marketing-script`. A talk track is the presenter's companion to a film: every point in film order, what it
means, what to show in a demo, the questions buyers ask next and the safe answers. Write one before the film is shown
in a meeting, a demo or at a booth. Keep it beside the script as `<cut>-talk-track.md`.

## Sources, in order

1. The approved script spec (the points and their exact wording).
2. Brand pack §3 (approved claims and their status), §4 (never say), §8 (prices and terms), §9 (languages).
3. The product docs and their "not yet" list, and the demo environment (brand pack §11). When the docs and the brand
   pack disagree, stop and ask the owner (`tuff-marketing`).

## Tags

Every product claim and every answer carries one tag. Scene-setting and problem lines carry none: they claim nothing
about the product. A stat in them still carries its source line.

| Tag | Means | How to say it |
|---|---|---|
| `[built]` | Marked built in the product docs or §3 | Plainly, and show it |
| `[rolling out]` | Built, not yet released to customers | "It's rolling out." The date comes from the owner, never from you |
| `[planned]` | On the plan, not built | "It's coming." Never give a date |
| `[check first]` | Owner-stated, or not yet seen working by you | Confirm before the meeting: the detail with the owner, the feature in the demo environment |
| `[say carefully]` | True only in the exact wording given | Use that wording, nothing stronger |

**No demo access?** Tag every demo path you haven't seen work `[check first]`, and write its "show" steps from the
product docs only. A feature the owner confirmed can still be missing from the demo environment; open it and see the
feature before any meeting where you will show it.

## Three rules in the room

1. **Answer with what they will see in the demo**, not with adjectives.
2. **Close every answer with what it gives their business** (or their portfolio, for an investor).
3. **Never promise past built.** "Rolling out" and "coming" are fine; dates, numbers and terms come from the owner.

## Two versions

| Version | When | Contents |
|---|---|---|
| **Meeting** | A sit-down meeting or a full demo | The full layout below |
| **Booth or walk-up** | The owner asks for something short, or for a trade show or event | The 20-second version first, then each point as its line plus its two likeliest questions with their tagged answers. Nothing else |

## Layout (meeting version)

1. **The 20-second version:** the §1 tagline, what the product does in one breath, one line per block of the film,
   ending on who stays in charge.
2. **One section per burger layer**, in film order. Each point gets:
   - **the line**, quoted from the script, with its tag (none for scene and problem lines);
   - **what it means**, in one or two plain sentences, with the source line for any stat;
   - **show:** the demo path, screen by screen;
   - **if they ask:** each likely question with its tagged answer;
   - **don't say:** the tempting overstatement, from §4.
3. **Business questions the film doesn't answer** (table below).
4. **Never say:** point to §4 instead of copying it.

## Answer patterns

| They ask | Answer shape |
|---|---|
| "Is that stat true here?" (the source measured another population) | "That figure is for <population>, from <source>. I'll check whether there's a sourced figure for your market." Offer a local figure only after confirming one exists; never improvise one. |
| "So you're against <the trend>?" | Turn it: "The opposite. We make it work for you", then name the built feature that proves it. |
| "Why not just use <a general tool>?" | List the concrete differences that are `[built]`: what the general tool lacks for this buyer's world. Never "no one else offers this". |
| "What do you mean by <an abstract line>?" | Walk the day one role at a time in a small table (who, where the product works for them), then close in one sentence. |
| "Are you partnered with <an institution>?" | The exact relationship: "built on their research", "not affiliated". Never certified, accredited or partnered unless §3 says so. |
| "How much time does it save?" | Describe the change in the work: which step disappears, which becomes one tap. Never quote hours that were not measured. |
| "Will it replace <people>?" | "No. The software prepares, the person decides." |
| "How do you stop misuse?" | List the signals that exist, one per line, each with its honest limit (a block that works on one platform and not another). Never "-proof". |
| "Which AI model or vendor?" | Ask the tech lead before answering. Never name one you have not confirmed. |
| "What does it cost to run?" | Only built, documented caps and limits. |
| "Is our data safe? Whose is it?" | Only what is confirmed. Hosting location, certifications and contracts wait for the owner. |
| "Which languages?" | §9's status, word for word: live ones as live, the rest as coming. |

*Invented example (Brewline, a fictional café till app): never reuse its claims.*

> **"No rush: every order lands on the bar in the order it was taken."** `[built]`
> - **What it means:** the till and the bar share one queue; nothing is shouted or rewritten.
> - **Show:** take an order on the till → it appears on the bar screen → mark it done.
> - **If they ask:** *"What about mobile orders?"* "They join the same queue." `[rolling out]` *"When?"* "I'll get
>   you the date from our team."
> - **Don't say:** "never wrong" (§4).

## Business questions the film doesn't answer

| Question | Where the answer comes from |
|---|---|
| Price? | §8 only, in its exact wording |
| Customers, users, revenue? | The owner's current numbers. Never estimate |
| Where does it run today? | The product docs. The film may be market-neutral; if asked directly, answer plainly |
| How does a customer start? | The documented onboarding steps and the trial or demo terms in §8 |
| What isn't there yet? | The docs' "not yet" list (§11), said plainly. Buyers trust a clear limit |
| Competitors? | Position, don't attack: say what category the product is, and what it is not |
| Team, model, roadmap dates? | The owner and the tech lead |

## Closing the film's last points

- **The mission:** tie it back to the two points that prove it.
- **"And more"** (the feature wall): pick the two features this buyer cares most about and offer to show them now.
- **The call to action:** the §1 call to action, then the exact next step (a demo account, its length, who sets it
  up) from §8.

## Before the meeting

- [ ] Every product line and answer carries a tag; every `[check first]` has been checked, with the date.
- [ ] Every claim traces to §3 or the product docs; nothing from §4 appears.
- [ ] Every "show" path has been seen working in the demo environment, or is tagged `[check first]`.
- [ ] Questions only the owner can answer are listed for them, with a recommended answer each.
