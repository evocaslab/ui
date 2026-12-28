#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.12"
# dependencies = ["typer"]
# ///
"""Write or check `src/static/manifest.json`: file name and sha256 of each framework-free static file.

A consumer that vendors `ui.js` and `ui.css` by tag compares its copy with this file (docs/static-layer.md).
"""

import hashlib
import json
from pathlib import Path

import typer

app = typer.Typer(add_completion=False, no_args_is_help=True)

STATIC = Path(__file__).resolve().parents[2] / "src" / "static"
MANIFEST = STATIC / "manifest.json"
FILES = (
    "ui.js",
    "diagram.js",
    "diagram.css",
    "ui.css",
    "language-picker.js",
    "language-picker.css",
    "chart.js",
    "chart.css",
    "parts.js",
    "parts.css",
    "pages.css",
    "site.css",
    "tokens.css",
    "layout.css",
    "code.css",
    "appearance.js",
    "appearance.css",
    "appearance-presets.js",
    "theme-init.js",
    "prefs.js",
    "prefs.css",
)


def render() -> str:
    """The manifest text for the files as they are now."""
    files = {
        name: {
            "sha256": hashlib.sha256((STATIC / name).read_bytes()).hexdigest(),
            "bytes": (STATIC / name).stat().st_size,
        }
        for name in FILES
    }
    return json.dumps({"files": files}, indent=2) + "\n"


@app.command()
def write() -> None:
    """Regenerate the manifest."""
    _ = MANIFEST.write_text(render(), encoding="utf-8")
    typer.echo(f"wrote {MANIFEST.relative_to(STATIC.parents[1])}")


@app.command()
def check() -> None:
    """Fail when the manifest is missing or stale."""
    if not MANIFEST.exists() or MANIFEST.read_text(encoding="utf-8") != render():
        typer.echo("src/static/manifest.json is stale: run `just release-static-manifest`", err=True)
        raise typer.Exit(1)
    typer.echo("static manifest ok")


if __name__ == "__main__":
    app()
