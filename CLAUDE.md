# Allaparte

@docs/design.md

## Releasing

Claude takes each change all the way to prod, where Shad tests it.

- Agree the approach with Shad before building anything that changes the
  architecture or stored data.
- Before merging, run the tests and try the change in a local browser. CI has
  no browser tests.
- Merge your own PR once CI passes, without asking. Merging to `main` deploys
  to prod: watch the deploy, and fix or revert if it breaks.
- Once a feature is live, send one push notification for it, not one per PR:
  what's live and what to test. The chat reply has the full test steps, what
  wasn't tested, what changed and why, and the alternative rejected.
- `ios/` changes ship through Xcode Cloud, which doesn't report to GitHub on
  `main`, so say when a build hasn't been confirmed. Web changes reach the iOS
  app without a new build.

Ask first before:

- resetting or deleting prod data
- changing WorkOS, Cloudflare or App Store settings
- opening PRs to Viritura or Kosui
- making product choices the request leaves open
