# Allaparte

Everyone in an ensemble reads the same up-to-date score, and each musician
controls how their part looks. See [the design](docs/design.md).

## Using Allaparte

Allaparte opens in your library, which needs no account: pieces imported into
it stay on the device. To share music with a band:

1. **Create an ensemble** from the ensembles button at the top left, and share
   its link from its ⋮ menu there. The same sheet switches between your
   ensembles and leaves one. Tapping the name at the top of the library
   switches too, keeping the library open, and shares the ensemble you're in.
2. **Add pieces** from your library with the button beside Import, or import
   them into the ensemble by dropping MNX or MusicXML files (`.musicxml` or
   `.mxl`, full scores rather than separate parts) onto it. For a MuseScore
   chart, run `pnpm export:musescore Song.mscz` and drop the `Song.mnx` it
   writes. Every piece in an ensemble is in its members' libraries too, and
   stays there when it leaves the ensemble. Your library names the ensembles
   that have each piece.
3. **Build setlists.** The editor shows the setlist beside your library;
   tapping a piece adds it to the setlist, and to the ensemble if it isn't
   there yet. A note between pieces is a page of its own, written in Markdown,
   for a set break or what to tell the audience. A piece can have a note too,
   such as what needs fixing, behind the note button in the setlist and above
   the score; everyone who has the piece shares it.
4. **Musicians join** by opening the link or scanning the QR code Share shows,
   which opens the iOS app where it's installed, or from the ensembles sheet:
   with Join by link, or, in the iOS app, by picking the ensemble under Nearby,
   or from the toast that offers it, while someone close by is sharing it; the
   ensembles button counts the ones you could join. Sharing nearby is switched
   on from the ensemble's row, or by Share, and the ensembles button turns
   orange until it's switched off or the app is left, so latecomers can join
   without interrupting. The button shows one person in your library and
   several in an ensemble. They join under a made-up name, such as Dolce Fox,
   which they can change when they join or at the top of the ensembles sheet.
   Then they choose their parts under Your parts, in the ensemble's ⋮ menu. A
   piece they had imported themselves merges into the ensemble's, taking their
   ink, parts and setlist entries with it; if the two versions differ, they're
   asked first.
5. **Prepare for offline.** While online, the app downloads every piece.
   Install it on the Home Screen.
6. **Rehearse and perform.** Open a setlist and tap a piece. Turn pages with a
   tap or a Bluetooth pedal; turning past the last page opens the next piece
   or note, and turning back from the first page the one before.
   Mark up your part with an Apple Pencil, or type on it: Annotate in the
   toolbar has a Text tool that adds text where you tap, and edits or moves
   what's there. In a setlist, tapping the piece's name shows the running order, to jump to
   any piece.
7. **Revise.** Each piece's ⋮ menu in the library has **Edit in Viritura**,
   which opens Viritura's editor. For a chart revised in MuseScore, export it
   again and choose Update from that menu, or import it: an MNX file sharing at
   least half its bars with a piece offers to update it. MusicXML has no bar
   IDs, so a new version of it can't be recognized.

## Setup

Needs Node 24 with Corepack, Git LFS, [rustup](https://rustup.rs) and
[wasm-pack](https://github.com/wasm-bindgen/wasm-pack).

```bash
git submodule update --init
pnpm install
pnpm build:viritura
pnpm dev
```

`pnpm dev` runs the app, a local copy of its server, and Viritura's editor
(for a piece's **Edit in Viritura**). To test as several musicians, open
the app in separate browser profiles or private windows: each has a library,
and so a musician, of its own.

Run `pnpm build:viritura` again whenever `vendor/viritura` changes.
`pnpm test` builds, checks, lints and tests.

`pnpm test:e2e` checks in Chromium and WebKit that a band can still rehearse,
on servers of its own. CI runs it in Chromium only. It needs its browsers
installed once, with `pnpm exec playwright install chromium webkit`.

The iOS app is a shell around the web app. Open `ios/Allaparte.xcodeproj` in
Xcode and run it; it loads app.allaparte.com.

The Debug configuration builds a separate app, Allaparte Dev, that loads
`pnpm dev` instead and installs beside the real one. To run it, duplicate the
scheme in Xcode and set its build configuration to Debug under Run. The
Simulator finds the server by itself. For a device, also set the environment
variable `ALLAPARTE_URL` to `http://<your Mac>.local:5180`; the app remembers it
when opened from the Home Screen.

To see how the engine draws an MNX file, render it to SVG. This uses the engine
source in `vendor/viritura`, so it needs no `pnpm build:viritura`:

```bash
pnpm render score.mnx > score.svg
pbpaste | pnpm render -o score.svg
```

It lays the score out on the Viritura editor's default page setup, stacks the
pages into one SVG and crops it to the music. `pnpm render --help` lists the
options.

To draw a MusicXML file, convert it the way the app imports it and render the
result. It takes the same options:

```bash
pnpm render:musicxml score.mxl -o score.svg
```

For a MuseScore score, export it as MusicXML from MuseScore first.

To run these tools from any folder, put `bin/allaparte` on your path:

```bash
ln -s "$PWD/bin/allaparte" ~/.local/bin/allaparte
allaparte render score.mxl -o score.svg
allaparte export score.mscz
```

`allaparte render` draws MNX or MusicXML, and `allaparte export` writes
`score.mnx` the way `pnpm export:musescore` does.

To see how other engines draw the same scores as some of the engine's tests,
give parts of the tests' names:

```bash
pnpm render:compare <test>...
```

This draws the tests in the working tree of `vendor/viritura`, converts each
test's score to MusicXML with `vendor/viritura`, and draws that in MuseScore and
Verovio. They need MuseScore installed as `mscore` and Verovio as `verovio`.
Where MuseScore and Verovio disagree, check the MusicXML spec: MuseScore 4.7
misplaces clefs on staves without five lines.

To see what an engine change does to the drawings of every test, use Viritura's
own `render:draw`, `render:record` and `render:diff`, run in `vendor/viritura`
and described in its `tools/render-report/README.md`. All of them, and
`render:compare`, print the path of the report they write.

## Deploying

Allaparte runs on Cloudflare: the app at `app.allaparte.com`, its server at
`api.allaparte.com`, Viritura's editor at `editor.allaparte.com`, and the landing
page (`landing/`) at `allaparte.com`. Merging to `main` deploys all four, once
the tests pass. The app reaches the server at the address its build is given in
`VITE_SERVER_URL`, or else at its own origin, as `pnpm dev` does.

Setting up a new Cloudflare account, before the first deploy:

```bash
pnpm exec wrangler r2 bucket create allaparte-sounds --location wnam
pnpm exec wrangler r2 object put allaparte-sounds/Shan-SGM-Pro-15.sf2 --remote \
  --file vendor/viritura/packages/audio/assets/sounds/Shan-SGM-Pro-15.sf2
```

In the `allaparte-release` GitHub environment, set the secrets
`CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`, an account API token that
can edit Workers and Workers routes.
