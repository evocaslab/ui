# Releases: checks before tagging a version (scripts/release/). Practice: HQ practices/releases-and-versions.md.

# Check a release is ready: clean tree on main, tag (default v<version>) free and equal to the pyproject version
[group('release')]
[positional-arguments]
release-check *args:
    scripts/release/check.sh "$@"

# Regenerate src/static/manifest.json (sha256 of the static files); `check` fails when it is stale
[group('release')]
[positional-arguments]
release-static-manifest *args='write':
    scripts/release/static_manifest.py "$@"

# Compile src/chart/core.ts into src/static/chart.js (then run release-static-manifest); `check` fails when stale
[group('release')]
[positional-arguments]
release-chart-build *args='write':
    node scripts/release/build_chart_static.mjs "$@"

# Write the preset table of static/appearance-presets.js (then run release-static-manifest); `check` fails when stale
[group('release')]
[positional-arguments]
release-preset-build *args='write':
    node scripts/release/build_preset_static.mjs "$@"

# Generate tokens.css, tokens.json and static/tokens.css from the brand tokens; `check` fails when stale
[group('release')]
[positional-arguments]
release-tokens *args='write':
    node scripts/release/build_tokens.mjs "$@"

# Inline src/theme/themeCore.js into src/static/ui.js (then run release-static-manifest); `check` fails when stale
[group('release')]
[positional-arguments]
release-static-build *args='write':
    scripts/release/build_static.py "$@"
