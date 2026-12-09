#!/usr/bin/env bash
# Check the built docs site before it is deployed to GitHub Pages.
#
# Usage: scripts/docs/check_site.sh <dist-dir> <site-url>
#
#   csp        every HTML page has the Content-Security-Policy <meta> as the first tag in <head>, with script-src 'self'
#   canonical  every HTML page has <link rel="canonical" href="<site-url>">
#   inline     no inline <script> (a script tag without src)
#   external   no src= or href= to another host (the canonical link excepted)
#
# Rules: HQ practices/web-site-privacy-and-headers.md ("GitHub Pages: meta-CSP exception") and
# practices/public-repo-standard.md rule 12. One line per problem, then exit 1; "ok: ..." and exit 0 when clean.
set -euo pipefail

if [[ "$#" -ne 2 ]]; then
    echo "usage: $0 <dist-dir> <site-url>" >&2
    exit 2
fi
dist="$1"
site="$2"
problems=0
pages=0

report() {
    echo "$1"
    problems=$((problems + 1))
}

while IFS= read -r page; do
    [[ -n "${page}" ]] || continue
    pages=$((pages + 1))
    # The page as one line, so a tag split over lines still matches.
    html="$(tr '\n' ' ' <"${page}")"
    # Vite writes the quotes in an attribute as &#39; (and &quot;): decode them before matching.
    first="$(printf '%s' "${html}" | grep -oiE '<head[^>]*>[[:space:]]*<[^>]+>' | sed -E "s/^<head[^>]*>[[:space:]]*//; s/&#39;/'/g; s/&quot;/\"/g" || true)"
    case "${first}" in
    *'http-equiv="Content-Security-Policy"'*"script-src 'self'"*) ;;
    *) report "csp: ${page}: the first tag in <head> is not the CSP meta (${first:-none})" ;;
    esac
    if ! printf '%s' "${html}" | grep -qF "<link rel=\"canonical\" href=\"${site}\""; then
        report "canonical: ${page}: no <link rel=\"canonical\" href=\"${site}\">"
    fi
    if printf '%s' "${html}" | grep -oiE '<script([[:space:]][^>]*)?>' | grep -viq 'src='; then
        report "inline: ${page}: a <script> without src"
    fi
    while IFS= read -r url; do
        [[ -n "${url}" ]] || continue
        [[ "${url}" == "${site}" ]] && continue
        report "external: ${page}: ${url}"
    done <<<"$(printf '%s' "${html}" | grep -oiE '(src|href)="https?://[^"]+"' | sed -E 's/^[a-zA-Z]+="//; s/"$//' || true)"
done <<<"$(find "${dist}" -name '*.html' -type f | sort)"

if [[ "${pages}" -eq 0 ]]; then
    report "no HTML page under ${dist}"
fi
if [[ "${problems}" -gt 0 ]]; then
    echo "${problems} site problem(s)" >&2
    exit 1
fi
echo "ok: ${pages} page(s) carry the meta CSP and the canonical link, no inline script, no external resource"
