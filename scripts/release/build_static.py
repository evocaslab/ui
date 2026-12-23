#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.12"
# dependencies = ["typer"]
# ///
"""Inline the shared cores of `src/theme` and `src/diagram` into the classic scripts of `src/static`.

(docs/static-layer.md, docs/diagram.md.)

The Vue side imports the modules; each script carries a copy between `BEGIN <module>` and `END <module>` markers, with
`import` lines and `export ` removed. Run `just release-static-build`, then `just release-static-manifest`
(the new hashes).
"""

import re
from pathlib import Path

import typer

app = typer.Typer(add_completion=False, no_args_is_help=True)

ROOT = Path(__file__).resolve().parents[2]
STATIC = ROOT / "src" / "static"
TARGETS = {
    "ui.js": ("theme/themeCore",),
    "appearance.js": ("theme/themeCore", "theme/appearanceCore"),
    "theme-init.js": ("theme/themeCore", "theme/appearanceCore"),
    "diagram.js": ("diagram/diagramCore",),
}
IMPORTS = re.compile(r"^import [^\n]*\n", re.MULTILINE)


def inlined(module: str) -> str:
    """The module's code as it sits in a script, indented by two."""
    source = (ROOT / "src" / f"{module}.js").read_text(encoding="utf-8")
    body = IMPORTS.sub("", source.split("*/\n", 1)[1])
    lines = [line.removeprefix("export ") for line in body.strip().splitlines()]
    return "".join(f"  {line}\n" if line else "\n" for line in lines)


def render(name: str) -> str:
    """The script with its regions replaced."""
    text = (STATIC / name).read_text(encoding="utf-8")
    for module in TARGETS[name]:
        marker = module.rsplit("/", 1)[-1]
        region = re.compile(rf"(  /\* BEGIN {marker}[^\n]*\*/\n)(.*?)(  /\* END {marker} \*/\n)", re.DOTALL)
        code = inlined(module)
        text, found = region.subn(lambda m, code=code: m.group(1) + code + m.group(3), text, count=1)
        if not found:
            msg = f"{name} has no {marker} markers"
            raise typer.BadParameter(msg)
    return text


@app.command()
def write() -> None:
    """Rewrite the regions in each script."""
    for name in TARGETS:
        _ = (STATIC / name).write_text(render(name), encoding="utf-8")
        typer.echo(f"wrote src/static/{name}")


@app.command()
def check() -> None:
    """Fail when a region differs from its module."""
    stale = [name for name in TARGETS if (STATIC / name).read_text(encoding="utf-8") != render(name)]
    if stale:
        typer.echo(f"a shared core is stale in {', '.join(stale)}: run `just release-static-build`", err=True)
        raise typer.Exit(1)
    typer.echo("static build ok")


if __name__ == "__main__":
    app()
