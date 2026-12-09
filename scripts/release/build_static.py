#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.12"
# dependencies = ["typer"]
# ///
"""Inline `src/theme/themeCore.js` into `src/static/ui.js` between the `themeCore` markers (docs/static-layer.md).

The Vue side imports the module; the classic script carries a copy with `export ` removed. Run
`just release-static-build`, then `just release-static-manifest` (the new hash).
"""

import re
from pathlib import Path

import typer

app = typer.Typer(add_completion=False, no_args_is_help=True)

ROOT = Path(__file__).resolve().parents[2]
CORE = ROOT / "src" / "theme" / "themeCore.js"
UI = ROOT / "src" / "static" / "ui.js"
REGION = re.compile(r"(  /\* BEGIN themeCore[^\n]*\*/\n)(.*?)(  /\* END themeCore \*/\n)", re.DOTALL)


def inlined() -> str:
    """The module body as it sits in ui.js: no header comment, no `export`, indented by two."""
    body = CORE.read_text(encoding="utf-8").split("*/\n", 1)[1]
    lines = [line.removeprefix("export ") for line in body.strip().splitlines()]
    return "".join(f"  {line}\n" if line else "\n" for line in lines)


def render() -> str:
    """ui.js with the region replaced."""
    text = UI.read_text(encoding="utf-8")
    if not REGION.search(text):
        msg = "ui.js has no themeCore markers"
        raise typer.BadParameter(msg)
    return REGION.sub(lambda m: m.group(1) + inlined() + m.group(3), text, count=1)


@app.command()
def write() -> None:
    """Rewrite the region in ui.js."""
    _ = UI.write_text(render(), encoding="utf-8")
    typer.echo("wrote src/static/ui.js")


@app.command()
def check() -> None:
    """Fail when the region differs from the module."""
    if UI.read_text(encoding="utf-8") != render():
        typer.echo("ui.js themeCore is stale: run `just release-static-build`", err=True)
        raise typer.Exit(1)
    typer.echo("static build ok")


if __name__ == "__main__":
    app()
