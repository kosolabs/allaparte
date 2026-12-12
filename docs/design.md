# Allaparte Design

> **Status:** Draft. Covers the viewer, ensembles, the workflow, annotations
> and the architecture. Open questions are at the end, and planned work is in
> [GitHub issues](https://github.com/kosolabs/allaparte/issues).

## Summary

Allaparte is a free, open-source (MIT) web app for ensemble musicians.
Everyone reads from the same up-to-date score, and each musician controls how
their part looks on their own screen.

The name comes from _colla parte_, the instruction that tells an accompanist
to follow the soloist. In Allaparte, the score follows the player.

## Problem

Today the band reads PDFs, stored in Google Drive, in forScore on iPads.

1. **Annotations get lost.** Musicians mark up their PDFs. When the arranger
   publishes a revision, the markings stay on the old copy and have to be
   redone by hand.
2. **Layout is fixed.** A PDF has one staff size, one set of page breaks and
   one page size. Musicians can't adapt it to their eyesight, their device or
   their stand.

## Principle: the arranger owns the music, the musician owns the page

| Owner        | Controls                                                                           |
| ------------ | ---------------------------------------------------------------------------------- |
| Arranger     | Pitches (including spelling), rhythms, dynamics, articulations, text, cues, divisi |
| Musician     | Everything about how that music is drawn: layout, size, spacing, engraving choices |

The viewer renders the arranger's music with the musician's presentation. It
never uses the arranger's presentation choices, even when the file contains
them.

## What the viewer keeps and discards

MNX files can carry presentation information alongside the music. The viewer
sorts it into four categories.

### Discarded: page layout

- Page and system breaks: `scores[].pages[].systems[]`.
- Viritura vendor extensions under `scores[]._x.viritura`: `pageSetup`,
  `layoutBreaks` and `textFrames`.
- Manual positioning of text: `manualOffset` and `pagePosition`.

The layout engine paginates from scratch for the musician's screen and
settings.

The MNX is the single source of truth for a piece's title and credits. They
live in Viritura's metadata extension (`_x.viritura.metadata`: title,
subtitle, composer, lyricist, arranger), which survives stripping. The
MusicXML converter fills it only when called with
`includeVendorExtensions: true`.

### Discarded: engraving choices

- Stem directions.
- Slur and tie placement (above or below).
- Explicit beam groupings.
- Courtesy accidentals.
- Chord symbol style (`_x.viritura.chordSymbolStyle`): how qualities such
  as major seventh and minor are written, and whether extensions are
  raised.

The engine applies standard engraving practice when these are absent; for
example, it beams notes automatically when a file has no explicit beams.
The chord symbol style is already the musician's to choose. Musicians may
later get preferences for others, such as "beam by beat" or "always show
courtesy accidentals."

### Starting points the musician can change: parts and staves

- `scores[]`: the full score and the individual parts.
- `layouts[]`: which parts go on which staves, plus brackets, braces and
  shared barlines.
- `useWritten`: whether a part shows written (transposed) or concert pitch.

Which parts a musician sees is their choice, like the rest of their layout.
They can pick any combination, such as their own part plus the vocal line as
a cue. The viewer builds that view by adding a layout and a score to the MNX
it renders. The file's own scores and parts are presets to start from.

### Kept: musical content

Pitches, rhythms, dynamics, articulations, text, cue notes, divisi and ossia
passages. Spelling is part of the pitch in MNX (F♯ and G♭ are different
notes), so the viewer keeps it.

### Presentation is stripped only when rendering

The shared file keeps the arranger's presentation. Allaparte strips it from
the copy it renders, so the arranger's engraving survives in the file, for
printing and for editing in a notation editor.

### The shared file can change

Musical content can change after import. In rehearsal, an ensemble may want a
quick fix that everyone sees right away, such as correcting a wrong note or
moving a passage up an octave. This is a future feature.

There is one copy of each score: a Yjs document with the same structure
Viritura uses for live collaboration, a direct projection of the MNX JSON.
Quick fixes happen in Allaparte; anything bigger happens in the Viritura
editor, which opens the same document. Edits appear live in both, so there is
no export and re-import, and nothing to merge.

Arrangements written in MuseScore come in once, by MusicXML import. After
that, the piece lives in Allaparte and Viritura.

## Ensembles and access

Ensembles need an account. Allaparte runs no login of its own: WorkOS
AuthKit's hosted page signs people in (by email code, Apple or Google), and
Allaparte keeps the account in a signed cookie for six months, renewed
whenever the app opens. Offline, the app opens as the account last signed in on the
device, so an expired login never stops a musician opening music.

Signed out, the app's front page offers to sign in or to open an MNX or
MusicXML file, so anyone can try Allaparte. The file is read on the device,
never uploaded, and nothing about it is kept: settings and ink last only as
long as the page. Keeping music means signing in and starting an ensemble,
which is free. An ensemble's link goes straight to sign-in.

While Allaparte is in alpha, it's invite-only, for an air of exclusivity
rather than any technical limit. An account is invited when its email is on
the invite list, or once it has opened an ensemble's link, so a band joins
without inviting each musician. The front page says so, and an account that
isn't invited sees which email it signed in with and can still open a file.

The ensemble API requires a signed-in account. Live documents (snapshots
and signaling) are reached by room ID alone, the way Viritura's editor
reaches them: its requests carry no cookies, so the unmodified editor keeps
working. An ensemble's link holds its library's room ID, so whoever has the
link can read the library either way.

An ensemble is a library of music and setlists with one generated link.
Opening the link makes the account a member, and every member can do
everything; there are no roles. A member has an ID of its own, kept with
the ensemble's memberships, so personal settings and annotations have an
owner.

Any member can remove a member, or leave. That takes the ensemble off the
removed member's home page and drops their settings; their ink stays. It
doesn't lock them out: opening the link again joins them again.

Any invited account can create an ensemble. The home page lists the ensembles the
account belongs to.

Ensembles bring their own arrangements and are responsible for what they make
available.

Because anyone can edit:

- Recent mistakes can be undone with Yjs's UndoManager. On each device it
  undoes that device's own edits in the current session; the Viritura editor
  has its own undo. Version history comes later.
- The viewer opens in view mode. Editing is a mode you switch into, so a
  stray touch on a music stand doesn't change the shared score.

Later, people can keep personal setlists alongside the ensemble's shared
ones.

## Workflow

1. **Create an ensemble.** Sign in and create it from the home page. Share
   its link with the band.
2. **Import pieces.** Drop MNX or MusicXML files (`.musicxml` or `.mxl`, full
   scores rather than separate parts) onto the ensemble. For a chart from
   MuseScore, run `pnpm export:musescore Song.mscz` and drop the `Song.mnx`
   it writes. Until MuseScore's own MNX export is complete, the tool takes
   the music from MuseScore's MusicXML export and the bar IDs from the
   `.mscz`, which keeps them from one revision to the next once it has been
   saved in MuseScore 4.6 or later. The browser converts MusicXML to MNX and
   shows the title and credits (editable, saved into the
   MNX), the parts found, any converter warnings, and a preview. On
   confirmation it becomes a piece, and the original file is kept.
3. **Build setlists.** Order pieces into shared setlists, with optional set
   breaks and short notes.
4. **Musicians join.** They open the link, or scan the QR code that Share
   shows for the ensemble, a setlist or a piece, and sign in, which makes
   them members. Under Your parts, they tick the names they want to see
   from every part name in the ensemble's music (each spelling, such as
   "Trumpet in B♭ 1" and "Tpt. 1", is a name of its own) and put them in
   order. A piece opens with those parts until they choose its parts
   themselves.
5. **Prepare for offline.** While online, the app downloads every piece and
   shows which are ready offline. Musicians install it on their Home Screen.
6. **Rehearse and perform.** Open a setlist, tap a piece, and it opens with
   your parts and settings. Turn pages with a tap or a Bluetooth pedal;
   turning past a piece's last page opens the next piece in the setlist.
7. **Fix things.** Quick fixes in Allaparte's edit mode (later); bigger
   changes in the self-hosted Viritura editor, on the same live document.

Bar and part IDs are what annotations and each musician's choice of parts
rely on. A chart revised in MuseScore updates its piece: export it again and
choose Update on the piece. Bars keep their IDs, parts keep theirs by name,
and a file that shares no bars with the piece is refused. The update
replaces the score, so for now it discards edits made in Allaparte.

## Musician view settings

View settings are kept on the device, because most of them depend on the
screen: a staff size that suits an iPad on a stand is too big on a phone. A
change in the settings menu applies to every piece on the device, unless the
musician pins the setting to keep it for that piece alone. The theme (light,
dark, or following the system) applies to every page of the app, including
those outside an ensemble. Dark draws the music light on a dark page, for dim
venues where a white page dazzles. The theme follows the system until the
musician chooses, but holds while a piece is open, through a setlist's page
turns, so an automatic switch at sunset doesn't invert the music
mid-performance.

The settings page, opened from the account menu, sets this device's view
settings and theme beside a preview: a short sample score
(`src/lib/sample-score.mnx`) drawn the way a piece would be, at the screen's
height. It shows what each setting does without opening a piece, and is a
quick visual check of the engine.

The parts a musician sees are about the music, not the screen, so they follow
the musician to any device in the ensemble's library document, under their
member ID. Parts shown are chosen per piece, starting from the musician's
preferred parts.

**First version**

- Parts shown: any combination.
- Paged or scrolling view, whichever is simpler to build first; the other
  follows.
- Staff size.
- Light, dark or system theme.
- Page size fitted to the device.
- Chord symbol style: C△7, Cmaj7 or CM7; Dm7, Dmin7, D−7 or d7; symbols or
  words for diminished, half-diminished and augmented; raised or baseline
  extensions.

**Later**

- Showing an extra part at cue size.
- Showing or hiding cue notes.
- Written or concert pitch.
- Engraving preferences (beaming, courtesy accidentals).

### Page turns

Bluetooth page-turn pedals act as keyboards. The viewer turns pages on the
keys they send (arrow keys, Page Up and Page Down).

## Annotations

The first version keeps annotations as simple as possible:

- **Freehand ink only**, drawn with Apple Pencil in Safari.
- **Personal, and visible to everyone.** Each musician edits only their own
  marks. A view setting shows everyone's at once, other musicians' each in a
  color of their own, so the arranger can carry marks back into the score in
  Viritura's editor.
- **Shared with the musician's other devices.** Each piece has an ink
  document of its own, synced like its score, holding each musician's ink
  under their member ID. It's a separate document so the ink's bulk stays
  out of the score and out of Viritura's editor.

Strokes are grouped so that a handwritten mark, such as a word written
across a barline, stays in one piece when the layout changes. A stroke
starts a new group if more than about 1.5 seconds have passed since the last
stroke, if it starts more than about 3 staff spaces from the current group,
or if the view has changed (scrolling, a page turn, zoom, a change of parts).
Otherwise it joins the current group. The numbers get tuned by feel in
testing.

A group attaches to the bar and staff closest to its first stroke. The anchor
point is stored as bar ID, part, beat within the bar, and vertical offset in
staff spaces, and the strokes are stored relative to it in staff spaces. Ink
then scales with the musician's staff size without stretching, and moves
with its beat when bars change width. A group hides when its part is hidden.
When a revision removes a group's bar, the group moves to the closest bar
before it that the revision keeps.

Shared layers (section bowings, the conductor's cuts) and typed marks come
later.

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
    Worker["Worker: sign-in, ensemble API"]
    Signaling["Durable Object: signaling (one)"]
    Snapshots["Durable Objects: snapshot store (one per room)"]
    D1[("D1: ensembles, rooms, memberships")]
    R2[("R2: original files, SoundFont")]
  end

  Device <-->|"live edits: WebRTC, device to device"| Editor
  Device -->|"HTTPS + signaling"| Cloudflare
  Editor -->|"HTTPS + signaling"| Cloudflare
  Worker --> D1
  Worker --> R2
```

### Documents

Each ensemble has a **library document** (its pieces, setlists and members'
settings) and a **score document** per piece. Both are Yjs documents synced
the same way, and their IDs are Viritura room IDs (16 characters from
`a-z2-9`), so the editor can open a piece with `#live=<pieceId>`. A piece's
**ink document** is synced the same way too, in the room `<pieceId>.ink`,
which the server allows wherever the piece is registered.

Every document is stored on the device first. The app opens from that copy,
fetches the server's snapshot when it can, and joins the live room when
others are online. Changes made offline merge when the device reconnects.

### Sync

Live edits travel device to device over WebRTC, which is what Viritura's
editor speaks, so the editor needs no changes. The server only introduces
peers (signaling) and holds a snapshot of each document. On Cloudflare, a Mac
and an iPad on the rehearsal Wi-Fi and an iPhone on LTE all connected, and
edits reached every device in under 100 ms (see [the Cloudflare
spike](spikes/cloudflare-live.md)).

The alternative is Yjs over WebSocket, with the server holding each
document. It avoids WebRTC's weak points (device-to-device connections on
venue Wi-Fi, the snapshot store, the 256 KB first-sync limit) but needs a
Viritura change so the editor can use it. It is the fallback if WebRTC proves
unreliable, and Cloudflare supports it.

### Server on Cloudflare

Allaparte runs on Cloudflare rather than a VM, so there is no machine to
maintain: no OS updates, TLS, backups or restarts. A single Hetzner VM was the
alternative: plain Node with no platform-specific code, at a similar cost, but
with ongoing maintenance. The expected cost is the Workers Paid plan's $5 a
month minimum; the paid plan's per-request CPU limit is needed for merging
large snapshots.

- **Static assets:** the app is served by Allaparte's Worker, and the
  self-hosted Viritura editor and the landing page at allaparte.com each by a
  Worker of their own that has no code.
- **WebRTC signaling** (`/live/signal`): one Durable Object holding every
  connection, using the WebSocket Hibernation API so idle connections cost
  nothing. It is a single object because the editor connects to a fixed
  address and names its room only after connecting. It only introduces
  peers; edits never pass through it.
- **Snapshot store** (`/live/room/{roomId}/snapshot`): one Durable Object per
  room, so concurrent uploads are handled one at a time. It returns a
  document's latest state. On upload it merges the incoming state into the
  stored one (`Y.mergeUpdates`) rather than replacing it, and deletes any
  Viritura host claim (`_meta.hostClientId`), which would otherwise lock
  later editors out. The bytes live in the object's own storage, in 1 MB
  chunks.
- **Ensemble API** (a Worker): creates ensembles, lists an account's, joins
  accounts to them, registers new pieces in an ensemble, and stores and
  returns original uploaded files (in R2).
- **Sign-in** (`/auth/*`, Worker routes): sends the browser to WorkOS and
  sets the session cookie when it comes back. `/auth/me` answers "signed
  out", because the self-hosted editor sends its account checks there and
  has no accounts of its own.
- **D1** (Cloudflare's hosted SQLite): ensembles, registered rooms and
  memberships. Postgres later, through Hyperdrive, if Allaparte needs to scale.

Signaling and snapshots only accept rooms registered to an ensemble.

Durable Objects and D1 are placed in western North America, near the band
in Seattle.

### iPad

Allaparte runs in Safari, with Apple Pencil for annotations, and in an iOS
app for iPad and iPhone: a thin native shell (`ios/`) whose `WKWebView` opens
app.allaparte.com. The shell adds only what Safari can't give a web page, such
as Pencil double-tap; everything else belongs in the web app.

Signing in is one of those things. It happens in iOS's own sign-in sheet,
because an app's web view can't use passkeys for other sites, such as
Google's. The sheet's callback address finishes the sign-in in the web view,
so the server treats the app like any browser.

A Pencil double-tap does what the musician chose in iPad Settings: switch to
the eraser and back, switch to the last tool used, or show the palette. The
shell only passes that choice on, and the web app acts on it.

The shell opens the live site rather than a bundled copy. Sign-in cookies
stay on the app's own origin, and a change to the web app reaches musicians
without an App Store release. A fully native app is only worth it if
performance demands it.

## Rendering

Allaparte is a standalone Svelte app built with
[Kosui](https://kosui.kosolabs.com). It reuses Viritura's layout engine,
**`@viritura/score-engine`** (Rust compiled to WebAssembly), built from
the pinned Viritura commit.

Kosui is incomplete. When Allaparte needs a component that would suit any
app, not just this one, and Kosui doesn't have it, it is added to Kosui
first rather than built in Allaparte.

The viewer around the engine (scrolling, zoom, page turns, the annotation
layer) is where Allaparte needs the most customization, so Allaparte has its
own. What it shares with Viritura's viewer lives in the engine (see
[Depending on Viritura](#depending-on-viritura)).

Layout runs in the browser. The server never interprets MNX.

See [the monorepo spike](spikes/monorepo-vs-standalone.md) for why Allaparte
doesn't live in Viritura's repo, and [the live-editing
spike](spikes/viritura-live.md) for the sync design's evidence.

### Depending on Viritura

Allaparte depends heavily on Viritura (MIT-licensed). A Git submodule at
`vendor/viritura` pins one upstream commit, the single source for everything
Allaparte uses from Viritura: the layout engine, the MNX-to-Yjs projection,
the MusicXML converter, and the editor Allaparte hosts. Pinning one commit
keeps them consistent with each other.

The converter and projection are imported from the submodule's source. The
engine is built there by `pnpm build:viritura`, which needs Rust. Committing
the built engine or publishing it as a release would spare developers Rust,
but keeps binaries in Git history or adds a release for every change.

Allaparte relies on Viritura internals that upstream doesn't promise to keep
stable, such as the score's Yjs layout, the host claim and the live
endpoints, so each move of the pin is checked against the live-editing spike.

Viritura's Click activity is its viewer, showing a score the way a musician
chooses, inside the editor. Both viewers stand on the engine, so what the
musician controls (ignoring the arranger's presentation, choosing parts,
reflowing for the screen, placing page turns) becomes engine options rather
than changes Allaparte makes to the MNX. Allaparte keeps its own transform
for each until the option exists, and each option Allaparte adds is put to
use in Click too, so the two viewers stay level. Ensemble features (the
library, setlists, members, offline) are Allaparte's own.

The editor is hosted at editor.allaparte.com, unmodified. Its built-in content
security policy allows only Viritura's servers and its own address, so
Cloudflare routes give Allaparte's Worker the editor's server paths on that
same address: its account check, live sessions, and the 119 MB SoundFont, which
is too large for static assets and is kept in R2.

| Need                                   | In Viritura today                        | Allaparte's approach                                         |
| -------------------------------------- | ---------------------------------------- | ------------------------------------------------------------ |
| Self-hosted editor uses Allaparte      | API address is a build setting           | Build Viritura with Allaparte's server as its API address    |
| Ignore page layout, engraving choices  | No engine option                         | Engine option; until then, strip them from the rendered MNX  |
| MNX-to-Yjs projection                  | In unpublished `@viritura/crdt`          | Import from the submodule                                    |
| MusicXML to MNX in the browser         | `@viritura/musicxml` is unpublished      | Import from the submodule                                    |
| Stale host claims in durable pieces    | Editor claims host on its first edit     | Server and clients delete claims (tested); or change Viritura |
| Show any combination of parts          | Renders a layout from the MNX            | Engine option; until then, add a layout to the rendered MNX  |
| Chord symbol style chosen by musician  | Read from the MNX only                   | Engine option; until then, set it in the rendered MNX        |
| Page turns placed for performers       | Not supported                            | Engine option                                                |

Seven of the band's charts were converted from MuseScore and rendered. The
music itself comes through intact: in the five checked note by note, every
note, grace note and tuplet matches MuseScore's MusicXML (13,186 notes in
all), extra voices on a staff are kept, and titles, composers, parts,
transposition, articulations, dynamics and key changes are right. A score
MuseScore considers corrupted can't be exported at all until it's repaired in
MuseScore.

## Open questions

- **Version history (later).** Restoring an old version can't replace the
  document with a snapshot: every device holding newer state would merge it
  back, undoing the restore. Applying the old version as new edits avoids
  that, but devices that were offline still merge their concurrent edits on
  top, which can partly bring back reverted content.

### To verify

- **Accidentals** come out right when the file's courtesy-accidental choices
  (`accidentalDisplay`) are removed. The spikes didn't strip them.
