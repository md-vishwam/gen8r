# Carried engines

Code copied unchanged from the current platform (`instagrammer`, branch `uat`).
It is plain JavaScript and is loaded by Node directly, never bundled.

Rules for this folder:
- A carried file is exempt from the lint, size and comment checks until it is edited.
- The first edit to a file converts it and brings it under the checks.
- The app reaches a carried engine only through a typed entry (`*.d.ts`).
- A carried file reaches the outside world only through the seam modules
  (`flyers/compositor.js`, `storage/assetStore.js`).
