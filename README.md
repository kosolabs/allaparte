# Allaparte

Everyone in an ensemble reads the same up-to-date score, and each musician
controls how their part looks. See [the design](docs/design.md).

## Using Allaparte

Allaparte opens in your library, which needs no account: pieces imported into
it stay on the device. To share music with a band:

1. **Create an ensemble** from Your ensembles, in the library's menu, and
   share its link with the band.
2. **Add pieces** from your library with the button beside Import, or import
   them into the ensemble by dropping MNX or MusicXML files (`.musicxml` or
   `.mxl`, full scores rather than separate parts) onto it. For a MuseScore
   chart, run `pnpm export:musescore Song.mscz` and drop the `Song.mnx` it
   writes. Every piece in an ensemble is in its members' libraries too, and
   stays there when it leaves the ensemble.
3. **Build setlists**, with optional set breaks and notes.
4. **Musicians join** by opening the link or scanning the QR code Share shows,
   and choose their parts under Your parts.
5. **Prepare for offline.** While online, the app downloads every piece.
   Install it on the Home Screen.
6. **Rehearse and perform.** Open a setlist and tap a piece. Turn pages with a
   tap or a Bluetooth pedal; turning past the last page opens the next piece.
7. **Revise.** Edit in Viritura's editor from a piece's **Edit in Viritura**
   button. For a chart revised in MuseScore, export it again and choose
   Update on the piece.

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
(for a piece's **Edit in Viritura** button). The server signs in through
WorkOS's staging environment. Put its credentials in `.env`:

```bash
WORKOS_CLIENT_ID=client_…
WORKOS_API_KEY=sk_test_…
SESSION_SECRET=dev
```

Staging needs `http://localhost:5180/auth/callback` as a redirect URI, and
`http://localhost:5180/` as a sign-out redirect, plus the same with the Mac's
`.local` name for testing from other devices.

To test with several accounts, run the server with `pnpm dev:server --var
LOGIN:dev` (and the app with `pnpm dev:app`, and the editor with `pnpm
dev:editor` if you need it). Signing in then asks only for a name, and anyone
can be anyone.

Run `pnpm build:viritura` again whenever `vendor/viritura` changes.
`pnpm test` builds, checks, lints and tests.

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

Allaparte runs on Cloudflare: the app and its server at `app.allaparte.com`,
Viritura's editor at `editor.allaparte.com`, and the landing page (`landing/`) at
`allaparte.com`. Merging to `main` deploys all three, once the tests pass. D1 migrations apply before the new server starts, so they must
also work with the old one.

Setting up a new Cloudflare account, before the first deploy:

```bash
pnpm exec wrangler d1 create allaparte --location wnam
pnpm exec wrangler r2 bucket create allaparte-sounds --location wnam
pnpm exec wrangler r2 object put allaparte-sounds/Shan-SGM-Pro-15.sf2 --remote \
  --file vendor/viritura/packages/audio/assets/sounds/Shan-SGM-Pro-15.sf2
```

Put the database's ID in `wrangler.jsonc`.

Sign-in goes through [WorkOS AuthKit](https://workos.com/docs/authkit). In the
WorkOS dashboard, add `https://app.allaparte.com/auth/callback` as a redirect
URI and `https://app.allaparte.com/` as the sign-out redirect, and turn on the
sign-in methods. Put the client ID in `wrangler.jsonc` as `WORKOS_CLIENT_ID`,
then set the two secrets:

```bash
pnpm exec wrangler secret put WORKOS_API_KEY
openssl rand -base64 32 | pnpm exec wrangler secret put SESSION_SECRET
```

Changing `SESSION_SECRET` signs everyone out.

Allaparte is invite-only. To invite someone:

```bash
pnpm exec wrangler d1 execute allaparte --remote \
  --command "INSERT INTO invites (email) VALUES ('ana@example.com')"
```

In the `allaparte-release` GitHub
environment, set the secrets `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`,
an account API token that can edit Workers, Workers routes and D1.
