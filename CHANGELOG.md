# Changelog

## v0.2.0 - 2026-12-19
- Deleted non-embeddable v0.1 Worker and KV, rebuilt permanent Google Sites embeddable Worker: no CSP/XFO on HTML, /embed /gs variants, partitioned cookie + bearer fallback, guarded storage.


## v0.1.0 - 2026-12-19

- First release. Private emergency note inbox on a permanent Cloudflare
  Worker with KV storage, one-time setup code, passphrase login with
  lockout, emergency flag, agent diff API for Muse's checker.
- Daily check plus 6-hour-silence check cadence, new-notes-only reports.
- Badge shelf (6 free, 2 premium) under the Premium Badge Affiliates Flow.
- Public explainer page with local-only demo for GitHub Pages.
- Built because Muse has no Google Keep connector; this replaces it.
