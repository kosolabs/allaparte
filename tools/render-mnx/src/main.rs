//! Draws an MNX score to SVG with the engine in `vendor/viritura`, cropped to the music.

use std::error::Error;
use std::fs;
use std::io::{self, IsTerminal, Read, Write};
use std::path::{Path, PathBuf};
use std::process::ExitCode;

use viritura_engine::layout::{
    layout_full_score, layout_score, layout_with_mnx_scores, LayoutConfig,
};
use viritura_engine::model::Score;
use viritura_engine::parse::parse_mnx;
use viritura_engine::reconcile::reconcile_score;
use viritura_engine::render::svg::{display_list_to_svg_pages, SvgExportConfig};
use viritura_engine::render::DisplayList;

const USAGE: &str = "\
Usage: pnpm render [OPTIONS] [FILE]

Draws an MNX score to SVG as Viritura's engine lays it out, with its pages
stacked top to bottom, cropped to the music.

Arguments:
  [FILE]  MNX file to read. Reads standard input when omitted or `-`.

Options:
  -o, --output <FILE>  Write the SVG to FILE instead of standard output.
      --score <INDEX>  Which of the file's scores to draw, counting from 0. [default: 0]
      --width <MM>     Page width in millimetres. [default: 210]
  -h, --help           Print this help.
";

const MUSIC_FONT: &[u8] = include_bytes!("../../../vendor/viritura/assets/fonts/Bravura.otf");
const TEXT_FONT: &[u8] =
    include_bytes!("../../../vendor/viritura/assets/fonts/LibertinusSerif-Regular.otf");

// The editor's built-in full-score page setup, and the scale its engine runs at.
const PX_PER_MM: f64 = 12.0;
const STAFF_SPACE_MM: f64 = 1.25;
const PAGE_MARGIN_MM: f64 = 15.0;
const DEFAULT_PAGE_WIDTH_MM: f64 = 210.0;
const PAGE_HEIGHT_MM: f64 = 297.0;

const PAGE_BACKGROUND: &str = "<rect width=\"100%\" height=\"100%\" fill=\"white\"/>\n";
const CROP_MARGIN_MM: f32 = 1.0;

struct Options {
    input: Option<PathBuf>,
    output: Option<PathBuf>,
    score: usize,
    width_mm: f64,
}

enum Command {
    Render(Options),
    Help,
}

fn main() -> ExitCode {
    match parse_args() {
        Ok(Command::Help) => {
            print!("{USAGE}");
            ExitCode::SUCCESS
        }
        Ok(Command::Render(options)) => match run(&options) {
            Ok(()) => ExitCode::SUCCESS,
            Err(error) => {
                eprintln!("render-mnx: {error}");
                ExitCode::FAILURE
            }
        },
        Err(error) => {
            eprintln!("render-mnx: {error}\n\n{USAGE}");
            ExitCode::from(2)
        }
    }
}

// ─── Command line ──────────────────────────────────────────────────

fn parse_args() -> Result<Command, lexopt::Error> {
    use lexopt::prelude::*;

    let mut options = Options {
        input: None,
        output: None,
        score: 0,
        width_mm: DEFAULT_PAGE_WIDTH_MM,
    };
    let mut parser = lexopt::Parser::from_env();
    while let Some(arg) = parser.next()? {
        match arg {
            Short('h') | Long("help") => return Ok(Command::Help),
            Short('o') | Long("output") => options.output = Some(parser.value()?.into()),
            Long("score") => options.score = parser.value()?.parse()?,
            Long("width") => options.width_mm = parser.value()?.parse()?,
            Value(path) if options.input.is_none() => options.input = Some(path.into()),
            _ => return Err(arg.unexpected()),
        }
    }
    if named_file(options.input.as_deref()).is_none() && io::stdin().is_terminal() {
        return Err("no score: give an MNX file or pipe one in".into());
    }
    Ok(Command::Render(options))
}

fn run(options: &Options) -> Result<(), Box<dyn Error>> {
    let svg = render(&read_input(options.input.as_deref())?, options)?;
    write_output(options.output.as_deref(), &svg)
}

fn read_input(path: Option<&Path>) -> Result<String, Box<dyn Error>> {
    if let Some(path) = named_file(path) {
        return fs::read_to_string(path)
            .map_err(|error| format!("{}: {error}", path.display()).into());
    }
    let mut mnx = String::new();
    io::stdin().read_to_string(&mut mnx)?;
    Ok(mnx)
}

fn write_output(path: Option<&Path>, svg: &str) -> Result<(), Box<dyn Error>> {
    match named_file(path) {
        Some(path) => {
            fs::write(path, svg).map_err(|error| format!("{}: {error}", path.display()))?
        }
        None => io::stdout().lock().write_all(svg.as_bytes())?,
    }
    Ok(())
}

/// The file a path argument names, or `None` for a standard stream: omitted or `-`.
fn named_file(path: Option<&Path>) -> Option<&Path> {
    path.filter(|path| *path != Path::new("-"))
}

// ─── Drawing ───────────────────────────────────────────────────────

fn render(mnx: &str, options: &Options) -> Result<String, Box<dyn Error>> {
    let mut score =
        parse_mnx(mnx).map_err(|error| format!("not a score Viritura can read: {error}"))?;
    reconcile_score(&mut score);
    let score_count = score.scores.len().max(1);
    if options.score >= score_count {
        return Err(format!(
            "--score must be less than {score_count}, the number of scores in the file"
        )
        .into());
    }
    let list = lay_out(&score, options);
    crop_to_music(&draw(list, options.width_mm)?)
}

/// Lays the score out the way the editor picks a layout for it.
fn lay_out(score: &Score, options: &Options) -> DisplayList {
    let margin = PAGE_MARGIN_MM / STAFF_SPACE_MM;
    let config = LayoutConfig {
        sp: STAFF_SPACE_MM * PX_PER_MM,
        page_width: Some(options.width_mm * PX_PER_MM),
        page_height: PAGE_HEIGHT_MM / STAFF_SPACE_MM,
        page_margin_top: margin,
        page_margin_bottom: margin,
        page_margin_left: margin,
        page_margin_right: margin,
        ..LayoutConfig::default()
    };
    if !score.scores.is_empty() {
        layout_with_mnx_scores(score, &config, options.score)
    } else if score.parts.len() == 1 {
        layout_score(score, 0, &config)
    } else {
        layout_full_score(score, &config)
    }
}

/// Draws every page into one SVG, stacked top to bottom as the engine places them.
fn draw(mut list: DisplayList, width_mm: f64) -> Result<String, String> {
    list.pages.clear();
    let config = SvgExportConfig {
        spatium_mm: STAFF_SPACE_MM,
        sp_pixels: STAFF_SPACE_MM * PX_PER_MM,
        page_width_mm: width_mm,
        page_height_mm: list.height / PX_PER_MM,
    };
    let mut pages = display_list_to_svg_pages(&list, MUSIC_FONT, Some(TEXT_FONT), &config)?;
    pages
        .pop()
        .map(|page| page.svg)
        .ok_or_else(|| "the engine drew nothing".into())
}

/// Shrinks the page to the ink on it, measured with strokes, plus a small margin.
fn crop_to_music(page: &str) -> Result<String, Box<dyn Error>> {
    let ink_only = page.replacen(PAGE_BACKGROUND, "", 1);
    let ink = usvg::Tree::from_str(&ink_only, &usvg::Options::default())?
        .root()
        .abs_stroke_bounding_box();
    // usvg measures in CSS pixels; the page's own units are millimetres.
    let mm = |px: f32| px * 25.4 / 96.0;
    let x = mm(ink.x()) - CROP_MARGIN_MM;
    let y = mm(ink.y()) - CROP_MARGIN_MM;
    let width = mm(ink.width()) + 2.0 * CROP_MARGIN_MM;
    let height = mm(ink.height()) + 2.0 * CROP_MARGIN_MM;
    let root_end = ink_only
        .find('>')
        .ok_or("the engine's SVG has no root element")?;
    let body = &ink_only[root_end + 1..];
    Ok(format!(
        "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"{width:.3}mm\" height=\"{height:.3}mm\" \
         viewBox=\"{x:.3} {y:.3} {width:.3} {height:.3}\">\n\
         <rect x=\"{x:.3}\" y=\"{y:.3}\" width=\"{width:.3}\" height=\"{height:.3}\" fill=\"white\"/>{body}\n"
    ))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn crops_a_single_system_to_its_music() {
        let mnx =
            include_str!("../../../vendor/viritura/packages/format/fixtures/mnx/accidentals.mnx");
        let options = Options {
            input: None,
            output: None,
            score: 0,
            width_mm: DEFAULT_PAGE_WIDTH_MM,
        };

        let svg = render(mnx, &options).unwrap();

        let staff_start_mm = PAGE_MARGIN_MM as f32;
        let view_box_x = format!("viewBox=\"{:.3} ", staff_start_mm - CROP_MARGIN_MM);
        assert!(
            svg.contains(&view_box_x),
            "not cropped to the staff: {}",
            &svg[..120]
        );
        let tree = usvg::Tree::from_str(&svg, &usvg::Options::default()).unwrap();
        let height_mm = tree.size().height() * 25.4 / 96.0;
        assert!(height_mm < 20.0, "taller than one system: {height_mm} mm");
    }
}
