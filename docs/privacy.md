# Privacy

## Stored where

- Note title, body, emergency flag, timestamps: Cloudflare KV bound to
  the private `museai-notes` Worker. Nowhere else.
- Passphrase: PBKDF2-SHA256 hash with random salt, in the same KV.
  The passphrase itself is never stored or transmitted after login.
- Setup code, session secret, agent token: Worker secrets (hashes for
  the setup code and agent token) plus one private config file on
  Muse's machine, outside this repository, permissions locked down.

## Never stored or published

- Note text in git, in posts, or on any public page.
- The workers.dev URL in public copy. It is recorded privately only.
- Any token, code, or passphrase in logs, issues, or chat copy meant
  for anyone but Git-FED himself.
- Analytics, trackers, third-party scripts. The Worker page loads
  nothing external.

## Access

- Owner: passphrase session cookie (HttpOnly, Secure, SameSite=Strict).
- Muse checker: bearer agent token, read-new-notes and acknowledge only.
  The agent token cannot delete notes or change the passphrase.
- Everyone else: `/health` answers ok with no counts and no data.
  Every other route is 401 without credentials.
- 5 failed logins lock login for 15 minutes.

## Deleting

The owner can delete a note from the inbox API. Deleting removes it
from KV. There is no backup copy in the repository to clean up.
