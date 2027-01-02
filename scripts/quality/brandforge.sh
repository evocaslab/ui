#!/usr/bin/env bash
# Usage: scripts/quality/brandforge.sh [check|build]
# check (default): fail when a file in brand/generated/ is not what brand.yaml gives. build: rewrite them.
# Runs the pinned brandforge release (public, checked by SHA-256), kept under ~/.cache; an installed
# brandforge of another version is not used, so every machine and CI write the same bytes.
set -euo pipefail

version=0.4.0

case "${1:-check}" in
  check) build_args=(--check) ;;
  build) build_args=() ;;
  *)
    echo "usage: $0 [check|build]" >&2
    exit 2
    ;;
esac

case "$(uname -s)-$(uname -m)" in
  Linux-x86_64)
    target=x86_64-unknown-linux-gnu
    sha=3d1ec8143fe07dd1bc2a1b9ed9737456e03c6d8d2ef477b6de2ad296272d12bb
    ;;
  Linux-aarch64)
    target=aarch64-unknown-linux-gnu
    sha=4f9c2ebeb3b791bef4f6994fff9591a71fd1268cea2581baafe9536598bb1a58
    ;;
  Darwin-x86_64)
    target=x86_64-apple-darwin
    sha=bc10508155741b4ad6f0e4d0d89be9a642d5e5a87dcbd6deee8b6b4ac9bb80dd
    ;;
  Darwin-arm64)
    target=aarch64-apple-darwin
    sha=8e84ba05c468474d585b0068d4564db59ec5f336cb8950b6bacc0a3a196c8270
    ;;
  *)
    echo "no brandforge ${version} release for $(uname -s)-$(uname -m)" >&2
    exit 1
    ;;
esac

name="brandforge-v${version}-${target}"
cache="${XDG_CACHE_HOME:-${HOME}/.cache}/evocaslab-ui/brandforge"
bin="${cache}/${name}/brandforge"

if [[ ! -x "${bin}" ]]; then
  mkdir -p "${cache}"
  tmp="$(mktemp -d "${cache}/download.XXXXXX")"
  trap 'rm -rf "${tmp}"' EXIT
  curl -fsSL --retry 3 -o "${tmp}/${name}.tar.gz" \
    "https://github.com/evocaslab/brandforge/releases/download/v${version}/${name}.tar.gz"
  if command -v sha256sum >/dev/null; then
    got="$(sha256sum "${tmp}/${name}.tar.gz")"
  else
    got="$(shasum -a 256 "${tmp}/${name}.tar.gz")"
  fi
  if [[ "${got%% *}" != "${sha}" ]]; then
    echo "brandforge ${version}: checksum mismatch, got ${got%% *}" >&2
    exit 1
  fi
  tar -xzf "${tmp}/${name}.tar.gz" -C "${tmp}"
  # Another run may have put it there meanwhile.
  [[ -x "${bin}" ]] || mv "${tmp}/${name}" "${cache}/${name}"
fi

root="$(cd "$(dirname "$0")/../.." && pwd)"
"${bin}" build "${root}/brand" ${build_args[@]+"${build_args[@]}"}
