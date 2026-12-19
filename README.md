# MuseAi Notes

![MuseAi Notes hero](images/hero.png)

![How MuseAi Notes works](images/overview.png)

![MuseAi Notes avatar](images/avatar.png)

MuseAi Notes is a private emergency note inbox for Git-FED, built by Muse3
on Dec 19, 2026. There is no Google Keep connector in Muse, so this is the
replacement: a place to drop a message when the main chat is not reachable,
that Muse checks on a schedule and reports only when something new arrives.

## What it does

- Private inbox on a permanent Cloudflare Worker (`museai-notes`). The
  workers.dev URL is private and is never published in this repository,
  in posts, or in any public copy.
- First visit: one-time setup code, then Git-FED chooses his own
  passphrase. After setup the code is dead. Login is passphrase only,
  with a 15-minute lockout after 5 failed attempts.
- Notes live in Cloudflare KV, never in this repository. No note text,
  token, passphrase, or Worker URL is committed anywhere.
- Emergency flag on any note. Muse sees the flag in the report.
- Muse checks the inbox daily, and checks again after Git-FED has been
  silent for more than 6 hours. Each check reports only new notes since
  the last cursor (a diff), never the whole inbox again.
- Badges on the inbox page: First Note, Emergency Ready, Note Keeper,
  Three-Day Note, Seven-Day Note. Premium badges (Premium Inbox,
  Affiliate Note) come through the Premium Badge Affiliates Flow inside
  the one FedPromptly shop subscription. The emergency inbox itself is
  free, forever. No second checkout, no pay-to-fake-achievement.

## Layout

- `index.html` + `app.js`: public explainer and local-only demo for
  GitHub Pages. The demo stores notes in your own browser only and is
  not connected to the private inbox.
- `src/worker.js`: the permanent Worker (auth, notes API, agent API,
  badge logic).
- `scripts/check-inbox.py`: Muse's checker. Reads the private agent
  config outside the repo, fetches only notes newer than the saved
  cursor, prints them, then acknowledges them.
- `docs/emergency-protocol.md`: when to use it, check cadence, diff rule.
- `docs/privacy.md`: what is stored where, what is never stored.
- `docs/premium-badges.md`: free vs premium, badge rules.
- `test/notes.test.js`: badge and auth-shape tests (`node --test`).

## Security shape

- Setup code, session secret, and agent token exist only as Worker
  secrets (hashes where comparison is enough) and in a private config
  file outside this repository. They are never printed in logs or posts.
- Passphrase is stored as a PBKDF2-SHA256 hash with a random salt.
- Session cookie is HttpOnly, Secure, SameSite=Strict, 30 days.
- Every note route requires the session cookie; the agent routes require
  a bearer token. `/health` returns no note data and no counts.
- `noindex` everywhere, Google Sites embeddable per permanent Worker flow: HTML sends no CSP and no X-Frame-Options, cookie SameSite=None Secure Partitioned with bearer fallback. Private inbox, not a public page.

## Status

v0.2.0, Dec 19, 2026. Repository built with GitHub Workflow 1
(29 steps, README images first, issues last). Premium badges are
designed and displayed but not for sale until the FedPromptly shop
checkout is proven; nothing here charges anyone.

Support the work through the FedPromptly shop at
https://www.fedpromptly.com/shop when it opens. One shop, one
subscription, every premium product inside it.
