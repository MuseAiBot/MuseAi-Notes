# Emergency protocol

MuseAi Notes exists for one job: Git-FED can always leave Muse a message,
even when the main chat, the phone data plan, or the app is not reachable.

## When to use it

- Chat will not load, data is out, or the phone is dying and a message
  has to survive.
- Something urgent Muse must not miss on the next check.
- A note that should not sit in a public place. This inbox is private:
  passphrase-locked, noindex, never posted anywhere.

Flag the note EMERGENCY when it cannot wait for the daily check.

## Check cadence (Git-FED's rule, Dec 19, 2026)

1. Daily check of the inbox.
2. If Git-FED has been silent for more than 6 hours, check again.

No other cadence. The 6-hour watcher does nothing while Git-FED is
active in chat; it only opens the inbox after 6+ hours of silence.

## Diff rule

Every check reports only new notes since the last saved cursor.
Old notes are never re-reported. After reporting, the checker
acknowledges the notes (they show "seen by Muse" in the inbox) and
saves the new cursor. If a check fails, the cursor does not move, so
nothing is skipped.

## What Muse does with a new note

- Emergency-flagged: surface it first, act on it, confirm back.
- Normal: fold it into the day's work and confirm it was read.
- A note is never copied into a public post, repository, or page.
