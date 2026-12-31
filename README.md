# Allaparte

Everyone in an ensemble reads the same up-to-date score, and each musician
controls how their part looks. Allaparte is a free, open-source web app, at
[app.allaparte.com](https://app.allaparte.com).

The name comes from _colla parte_, the instruction that tells an accompanist
to follow the soloist. In Allaparte, the score follows the player.

## Using Allaparte

Allaparte opens in your library, which needs no account: its pieces stay on
the device until you share them.

1. **Create an ensemble** from the button at the top left, and share its link.
   Whoever has the link can join, and can read and change everything in it.
   In the iOS app, people close by can also find it under Nearby.
2. **Add pieces** from your library, or drop MNX or MusicXML files onto the
   ensemble: full scores rather than separate parts. For a MuseScore chart, run
   `pnpm export:musescore Song.mscz` and drop the `Song.mnx` it writes, which
   lets Allaparte recognize later revisions.
3. **Choose your parts** under Your parts, in the ensemble's ⋮ menu.
4. **Build setlists**, with notes between pieces for set breaks.
5. **Prepare for offline** by adding the app to the Home Screen and opening it
   while online, so it downloads every piece.
6. **Rehearse and perform.** Turn pages with a tap or a Bluetooth pedal, and
   mark up your part with an Apple Pencil or typed text.
7. **Revise** with **Edit in Viritura** in a piece's ⋮ menu, or export the chart
   from MuseScore again and choose Update there. Markings stay on their bars, as
   long as the chart was saved in MuseScore 4.6 or later before its first
   export. Updating discards edits made in Viritura.
   A new version of a MusicXML file can't be recognized, because MusicXML has
   no bar IDs.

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
