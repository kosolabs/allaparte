import type { Page } from "@playwright/test";

const PIECE = "Long Song";

const BARS = 200;
const NOTES = ["C", "D", "E", "F"]
  .map(
    (step) =>
      `<note><pitch><step>${step}</step><octave>5</octave></pitch><duration>1</duration><type>quarter</type></note>`,
  )
  .join("");
const FIRST_BAR =
  "<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>";
const bars = Array.from(
  { length: BARS },
  (_, i) =>
    `<measure number="${i + 1}">${i === 0 ? FIRST_BAR : ""}${NOTES}</measure>`,
).join("");
const SCORE = `<?xml version="1.0"?>
<score-partwise version="4.0">
  <work><work-title>${PIECE}</work-title></work>
  <part-list><score-part id="P1"><part-name>Violin</part-name></score-part></part-list>
  <part id="P1">${bars}</part>
</score-partwise>`;

/** Someone using the app, by the few controls the tests need. */
export class Musician {
  constructor(readonly page: Page) {}

  /** Creates an ensemble, returning the link that joins it. */
  async createEnsemble(name: string): Promise<string> {
    await this.closeLibrary();
    const yourLibrary = this.page.url();
    await this.page.getByRole("button", { name: /^Ensembles/ }).click();
    await this.page.getByRole("button", { name: "New ensemble" }).click();
    await this.page.getByPlaceholder("Name").fill(name);
    await this.page.getByRole("button", { name: "Create" }).click();
    await this.page.waitForURL(({ href }) => href !== yourLibrary);
    return this.page.url();
  }

  /** The library opens by itself when there's no piece to show. */
  private async closeLibrary() {
    const library = this.page.getByRole("dialog", { name: "Library" });
    await library.waitFor();
    await this.page.keyboard.press("Escape");
    await library.waitFor({ state: "hidden" });
  }

  /** Imports a piece several pages long. */
  async importPiece() {
    await this.page
      .locator("input[type=file]")
      .first()
      .setInputFiles({
        name: "song.musicxml",
        mimeType: "application/xml",
        buffer: Buffer.from(SCORE),
      });
  }

  async openPiece() {
    await this.page.getByText(PIECE, { exact: true }).first().click();
  }

  /** A fingerprint of the music on screen, or nothing while there's none. */
  music(): Promise<string | undefined> {
    return this.page.evaluate(async () => {
      const canvas = document.querySelector<HTMLCanvasElement>("main canvas");
      if (!canvas) return undefined;
      const { data } = canvas
        .getContext("2d")!
        .getImageData(0, 0, canvas.width, canvas.height);
      const pixels = new Uint32Array(data.buffer);
      const blank = pixels.every((pixel) => pixel === pixels[0]);
      if (blank) return undefined;
      const hash = await crypto.subtle.digest("SHA-256", data);
      return new Uint8Array(hash).toHex();
    });
  }

  /** Turns the page as a Bluetooth pedal does. */
  async turnPage() {
    await this.page.keyboard.press("PageDown");
  }

  /** Playwright has no pen, so this sends the events one would. */
  async drawWithPencil() {
    await this.page
      .locator("main svg")
      .first()
      .evaluate((layer) => {
        const send = (type: string, x: number) =>
          layer.dispatchEvent(
            new PointerEvent(type, {
              pointerType: "pen",
              // The mouse's, as a pointer has to exist to be captured.
              pointerId: 1,
              isPrimary: true,
              bubbles: true,
              pressure: 0.5,
              clientX: x,
              clientY: 400,
            }),
          );
        send("pointerdown", 300);
        for (let x = 310; x <= 400; x += 10) send("pointermove", x);
        send("pointerup", 400);
      });
  }

  get strokes() {
    return this.page.locator("main svg path");
  }

  async writeNote(text: string) {
    await this.page.getByRole("button", { name: "Add a note" }).click();
    await this.page.getByRole("textbox", { name: "Note" }).fill(text);
  }

  async openNote() {
    await this.page.getByRole("button", { name: "Note", exact: true }).click();
    return this.page.getByRole("textbox", { name: "Note" });
  }
}
