"""The `peers` rule of `scripts/boundaries.sh`, run on a throwaway `src/`."""

import shutil
import subprocess
from pathlib import Path
from typing import Final

_SCRIPT: Final[Path] = Path(__file__).resolve().parent.parent / "scripts" / "boundaries.sh"


def _check(repo: Path, file: str, code: str) -> subprocess.CompletedProcess[str]:
    script = repo / "scripts" / "boundaries.sh"
    script.parent.mkdir()
    _ = shutil.copy2(_SCRIPT, script)
    source = repo / file
    source.parent.mkdir(parents=True, exist_ok=True)
    _ = source.write_text(code, encoding="utf-8")
    return subprocess.run(  # noqa: S603 - fixed argv, no shell
        ["bash", str(script)],  # noqa: S607 - bash from PATH
        capture_output=True,
        text=True,
        check=False,
    )


def test_leaflet_is_allowed_in_the_map_entry(tmp_path: Path) -> None:
    assert _check(tmp_path, "src/map/useMap.ts", 'import L from "leaflet";\n').returncode == 0


def test_leaflet_is_refused_outside_the_map_entry(tmp_path: Path) -> None:
    run = _check(tmp_path, "src/UiTable.vue", 'import L from "leaflet";\n')
    assert run.returncode == 1
    assert "leaflet only in the ./map entry" in run.stdout


def test_attribute_name_ending_in_from_is_not_an_import(tmp_path: Path) -> None:
    code = 'const id = e.getAttribute("data-from") || e.getAttribute("data-source");\n'
    assert _check(tmp_path, "src/edges.js", code).returncode == 0


def test_the_vite_plugin_may_write_the_package_name_into_its_virtual_module(tmp_path: Path) -> None:
    code = 'return `import "@evocaslab/ui/brand.css";`;\n'
    assert _check(tmp_path, "src/vite/brand.js", code).returncode == 0


def test_an_import_shown_in_a_comment_is_not_an_import(tmp_path: Path) -> None:
    code = '// Use it: `import brand from "virtual:ui-brand";`\n'
    assert _check(tmp_path, "src/vite/brand.js", code).returncode == 0


def test_the_package_name_is_refused_outside_src_vite(tmp_path: Path) -> None:
    run = _check(tmp_path, "src/a.ts", 'import { x } from "@evocaslab/ui";\n')
    assert run.returncode == 1
    assert "only in src/vite/" in run.stdout


def test_a_package_that_is_no_peer_is_refused(tmp_path: Path) -> None:
    run = _check(tmp_path, "src/a.ts", 'export * from"lodash";\n')
    assert run.returncode == 1
    assert "not a peer" in run.stdout


def test_the_types_of_a_dev_entry_may_name_its_tool(tmp_path: Path) -> None:
    code = 'import type { Linter } from "eslint";\n'
    assert _check(tmp_path, "src/lint/index.d.ts", code).returncode == 0


def test_code_that_runs_may_not_import_the_dev_tool(tmp_path: Path) -> None:
    run = _check(tmp_path, "src/testing/pageWalk.js", 'import { expect } from "@playwright/test";\n')
    assert run.returncode == 1
    assert "only in the types of the testing entries" in run.stdout
