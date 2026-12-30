# Allaparte Design

Planned work is in [GitHub issues](https://github.com/kosolabs/allaparte/issues).

## Summary

Allaparte is a free, open-source (MIT) web app for ensemble musicians.
Everyone reads from the same up-to-date score, and each musician controls how
their part looks on their own screen.

The name comes from _colla parte_, the instruction that tells an accompanist
to follow the soloist. In Allaparte, the score follows the player.

## Problem

Today the band reads PDFs, stored in Google Drive, in forScore on iPads.

1. **Annotations get lost.** When the arranger publishes a revision, the
   markings stay on the old copy and have to be redone by hand.
2. **Layout is fixed.** A PDF has one staff size, one set of page breaks and
   one page size, whatever the musician's eyesight, device or stand.

## Principle: the arranger owns the music, the musician owns the page

The arranger controls pitches (including spelling), rhythms, dynamics,
articulations, text, cues and divisi. The musician controls everything about
how that music is drawn: layout, size, spacing and engraving choices.

The viewer renders the arranger's music with the musician's presentation,
never the arranger's, even when the file contains it. It drops the file's
page layout and engraving choices (page and system breaks, stem directions,
slur and tie sides, explicit beams) and applies its own: it paginates for the
musician's screen and engraves by standard practice. The file's scores, parts
and layouts are presets: a musician can see any combination of parts, which
the viewer builds as a layout of its own. Chord symbol style is the
musician's too.

The shared file keeps the arranger's presentation, for printing and for
editing in a notation editor; only the rendered copy is stripped. Title and
credits live in Viritura's metadata extension (`_x.viritura.metadata`), which
survives stripping.

## Ensembles and access

Allaparte has no accounts. Every device has a library of its own, whose
pieces, setlists and ink stay on the device and never reach the server
until a piece is shared into an ensemble. The
library is its owner's identity: it holds the member ID their ink and part
choices are kept under, and their name in every ensemble. Joining needs no
name: the first join makes one up from a performance marking and an animal
("Dolce Fox"), which the musician can change.

An ensemble is a library of music and setlists with one link. Opening the
link joins it; every member can do everything, with no roles. Its pieces
are the same documents as in its members' libraries, which keep them when
they leave the ensemble. Deleting a piece from your library takes it out of
your ensembles too, so they don't bring it back. Its ID is
random and long enough that the link is the key, so whoever has it can read
and change the ensemble, and Viritura's editor, which sends no cookies, needs
nothing more. Leaving, or removing a member, only takes them off the list:
their settings and ink stay, and the link joins them again.

Ensembles bring their own arrangements and are responsible for what they make
available.

## Revisions

Annotations and part choices rely on bar and part IDs, so a revision must keep
them. Until MuseScore's own MNX export is complete, the MuseScore export tool
takes the music from MuseScore's MusicXML export and the bar IDs from the
`.mscz`, which stay stable across revisions once it has been saved in
MuseScore 4.6 or later. Updating a piece keeps its parts' IDs by name, refuses
a file that shares no bars with it, and for now discards edits made in
Allaparte.

## One shared copy

Each score is a single Yjs document with the structure Viritura uses for live
collaboration, a direct projection of the MNX JSON. Viritura's editor opens
the same document, so edits appear live in both, with no export, re-import or
merge. MuseScore charts come in by import; after that, the piece lives in
Allaparte and Viritura.

Quick fixes in rehearsal (a wrong note, a passage up an octave) are to happen
in Allaparte. Because anyone can edit, editing will be a mode switched into,
so a stray touch on a music stand doesn't change the shared score.

Version history can't restore by replacing the document with a snapshot:
every device holding newer state would merge it back. Applying the old
version as new edits avoids that, but offline devices' concurrent edits can
still partly bring back reverted content.

## View settings

View settings live on the device, because most depend on the screen: a staff
size that suits an iPad on a stand is too big on a phone. A change applies to
every piece unless the musician pins it to one piece.

The theme follows the system until the musician chooses, but holds while a
piece is open, through a setlist's page turns, so a switch at sunset doesn't
invert the music mid-performance. Dark draws the music light on a dark page,
for dim venues.

The parts a musician sees are about the music, not the screen, so they follow
the score: they're kept in your library under your member ID, the same in
every ensemble that has the piece. The parts you play in an ensemble, its
starting choice for pieces you haven't chosen parts for, are kept in the
ensemble.

## Annotations

- **Freehand ink**, drawn with Apple Pencil, and **typed text** for those
  without one, in the same palette and on the same layer.
- **Personal, and visible to everyone.** Each musician edits only their own
  marks; a view setting shows everyone's, so the arranger can carry marks
  back into the score.
- **Synced across devices** in a per-piece ink document, separate from the
  score to keep its bulk out of the score and out of Viritura's editor.

A piece also has one shared note, in Markdown, about the piece rather than
anyone's part: what to fix, or follow up on. It's kept in the ink document,
so it's the same wherever the piece is. Notes, here and in setlists, are Yjs
text, so what several people write at once, or offline, is all kept.

Strokes are grouped so a handwritten mark, such as a word across a barline,
stays together when the layout changes. A stroke starts a new group after a
pause, far from the current group, or after the view changes (scrolling, a
page turn, zoom, a change of parts).

A group is anchored to the bar, part and beat nearest its first stroke, with
its strokes stored relative to that anchor in staff spaces. Typed text is a
group of its own. Ink then scales with staff size without stretching and moves
with its beat when bars change width. When a revision removes a group's bar, it
moves to the closest kept bar before it.

## Architecture

```mermaid
flowchart TB
  subgraph Device["Allaparte app"]
    UI["Svelte + Kosui UI<br/>app.allaparte.com"]
    Engine["Score engine (WASM)"]
    Convert["MusicXML → MNX, MNX ⇄ Yjs (from Viritura)"]
    Local["Device copy of every document (IndexedDB)"]
    Offline["Service worker (works offline)"]
  end

  Editor["Viritura editor: editor.allaparte.com<br/>self-hosted build of Viritura,<br/>API address = Allaparte server"]

  subgraph Cloudflare
    Static["Static assets: app, editor and landing page"]
    Worker["Worker: routes to signaling and snapshots"]
    Signaling["Durable Object: signaling (one)"]
    Snapshots["Durable Objects: snapshot store (one per room)"]
    R2[("R2: SoundFont")]
  end

  Device <-->|"live edits: WebRTC, device to device"| Editor
  Device -->|"HTTPS + signaling"| Cloudflare
  Editor -->|"HTTPS + signaling"| Cloudflare
  Worker --> R2
```

### Documents and sync

Each ensemble has a library document (pieces, setlists, members' settings),
and each piece a score document and an ink document. All are Yjs documents
whose IDs are Viritura room IDs, so the editor can open a piece with
`#live=<pieceId>`. Every document is stored on the device first: the app
opens from that copy, fetches the server's snapshot when it can, and merges
offline changes on reconnect.

Live edits travel device to device over WebRTC, which is what Viritura's
editor speaks, so the editor needs no changes. On Cloudflare, edits reached a
Mac, an iPad on rehearsal Wi-Fi and an iPhone on LTE in under 100 ms (see
[the Cloudflare spike](spikes/cloudflare-live.md)). The fallback, if WebRTC
proves unreliable, is Yjs over WebSocket with the server holding each
document; it avoids WebRTC's weak points (venue Wi-Fi, the 256 KB first-sync
limit) but needs a Viritura change.

### Server

The app is static files, and reaches its server, at api.allaparte.com, from
another origin, so the same app can one day ship inside the iOS app and reach
any ensemble's server.

Allaparte runs on Cloudflare rather than a VM, so there is no machine to
maintain. A Hetzner VM running plain Node would cost about the same but needs
OS updates, TLS, backups and restarts. The Workers Paid plan's CPU limit is
needed for merging large snapshots.

- **Signaling** is one Durable Object holding every connection, because the
  editor connects to a fixed address and names its room only after
  connecting. Edits never pass through it.
- **Snapshots** are one Durable Object per room, so uploads are handled one at
  a time. An upload is merged into the stored state rather than replacing it,
  and Viritura's host claim (`_meta.hostClientId`) is deleted, since it would
  otherwise lock later editors out.
- Signaling and snapshots accept any room. Its ID is random and long enough
  that knowing it is the key to it.
- `/auth/me` answers "signed out", because the self-hosted editor sends its
  account checks there.
- The editor's content security policy allows only its own address, so
  Cloudflare routes give Allaparte's Worker the editor's server paths there,
  including the SoundFont, which is too large for static assets and lives in
  R2.

### iOS

Allaparte runs in Safari and in a thin iOS shell (`ios/`) whose `WKWebView`
opens app.allaparte.com. The shell adds only what a web page can't have, such
as Pencil double-tap (it passes on the musician's choice from iPad Settings)
opening ensemble links, which app.allaparte.com's
`apple-app-site-association` hands to the app, and finding ensembles shared
nearby over Bluetooth and peer-to-peer Wi-Fi, which needs no shared network.
Opening the live site rather than a bundled copy keeps the library's storage
on the app's origin and ships web changes without an App Store release. A fully
native app is only worth it if performance demands it.

## Rendering and Viritura

Allaparte is a standalone Svelte app built with
[Kosui](https://kosui.kosolabs.com). A component that would suit any app goes
into Kosui first rather than being built here. Layout runs in the browser; the
server never interprets MNX.

A Git submodule at `vendor/viritura` pins one upstream commit, the single
source for the layout engine (`@viritura/score-engine`, Rust compiled to
WebAssembly), the MNX-to-Yjs projection, the
MusicXML converter and the hosted editor, keeping them consistent. Allaparte
relies on Viritura internals upstream doesn't promise to keep stable (the
score's Yjs layout, the host claim, the live endpoints), so each move of the
pin is checked against [the live-editing spike](spikes/viritura-live.md). See
[the monorepo spike](spikes/monorepo-vs-standalone.md) for why Allaparte
doesn't live in Viritura's repo.

Allaparte has its own viewer around the engine (scrolling, zoom, page turns,
the annotation layer), where it needs the most customization. What the
musician controls (ignoring the arranger's presentation, choosing parts,
reflowing, placing page turns) belongs in the engine as options, shared with
Viritura's Click viewer so the two stay level. Until an option exists,
Allaparte transforms the MNX it renders.
