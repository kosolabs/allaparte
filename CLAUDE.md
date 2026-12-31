# Allaparte

A web app where everyone in an ensemble reads the same up-to-date score, and
each musician controls how their part looks. It replaces PDFs, where markings
are lost with every revision and the layout is fixed.

Commands are the scripts in `package.json`; `README.md` covers setup, the
rendering tools and deploying. Run `pnpm build:viritura` after
`vendor/viritura` changes. Merging to `main` deploys to production.

## The arranger owns the music, the musician owns the page

The arranger controls pitches and their spelling, rhythms, dynamics,
articulations, text, cues and divisi. The musician controls everything about
how that is drawn: parts shown, layout, size, spacing, engraving, chord symbol
style.

- The viewer drops the file's page layout and engraving choices, but only from
  the rendered copy. The shared file keeps them for printing and for notation
  editors.
- View settings live on the device, because most depend on the screen. Part
  choices are about the music, so they follow the score.
- The theme holds while a piece is open, so a switch at sunset doesn't invert
  the music mid-performance.
- Musicians edit only their own ink but can see everyone's, so the arranger can
  carry marks back into the score.
- Anyone can edit the score, so editing it must be a mode switched into: a stray
  touch on a music stand can't change it.

## Libraries and ensembles

- There are no accounts. A device's library is its owner's identity, and
  nothing in it reaches the server until a piece is shared into an ensemble.
- An ensemble's ID is long and random because its link is the key: whoever has
  it can read and change everything. There are no roles, and removing a member
  only takes them off the list. Viritura's editor sends no cookies, so it
  couldn't use anything more.
- Pieces are the same documents in an ensemble and in its members' libraries.
  Deleting one from your library also takes it out of your ensembles, or they
  would bring it back.

## Documents and revisions

- A score is one Yjs document in Viritura's own live-collaboration structure, so
  its editor opens the same document. Its paths are array positions, so anything
  that must survive a revision anchors to bar and part IDs, and revisions must
  keep those IDs.
- MuseScore's MNX export is incomplete but has stable bar IDs, so the export
  tool takes the music from MusicXML and the bar IDs from the `.mscz`. MuseScore
  regenerates part IDs, so parts are matched by name.
- Ink is a separate document, to keep its bulk out of the score and the editor.
- Never restore an old version by replacing a document with a snapshot: devices
  holding newer state would merge it back.

## Sync and server

- Live edits go device to device over WebRTC because that is what Viritura's
  editor speaks. If it proves unreliable, the fallback is Yjs over WebSocket,
  which needs a Viritura change.
- WebRTC can't deliver a first sync over 256 KB, so joining relies on the
  server's snapshots. Uploads are merged into a snapshot, never replace it.
- Viritura's host claim (`_meta.hostClientId`) is deleted wherever it appears,
  or it locks later editors out.
- Signaling is a single Durable Object because the editor names its room only
  after connecting.
- The server is on its own origin so the app could one day ship inside the iOS
  app and reach any ensemble's server. It never interprets MNX.
- The editor's content security policy allows only its own address, so
  Cloudflare routes send its server paths to Allaparte's Worker.
- Cloudflare rather than a VM, so there is no machine to maintain.

## iOS

The app is a thin shell around the live site, not a bundled copy, which keeps
storage on the app's origin and ships web changes without an App Store release.
Add to the shell only what a web page can't do.

## Where code belongs

- A component that would suit any app goes into
  [Kosui](https://kosui.kosolabs.com) first.
- What the musician controls about layout belongs in Viritura's engine as
  options, shared with its own viewer. Until an option exists, Allaparte
  transforms the MNX it renders.
- `vendor/viritura` pins one upstream commit for the engine, converter,
  projection and editor, so they stay consistent. Allaparte relies on internals
  upstream doesn't promise to keep, so check each move of the pin against
  `docs/spikes/viritura-live.md`.
