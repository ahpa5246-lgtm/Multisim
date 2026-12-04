#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
# Immutable upstream package, verified against its published GitHub SHA-256.
url='https://github.com/storytold/craft-anything/releases/download/v0.6.1-nightly.20261204.47284095854.1.g43e0021289ee/craft-anything-0.6.1-nightly.20261204.47284095854.1.g43e0021289ee-linux-x86_64.deb'
expected='560ef113a1e78d81854c77ddd29f91de43d2c468d522a6327b2eb76d51ef43c7'
if [[ "$(uname -s)" != Linux || "$(uname -m)" != x86_64 ]]; then
  echo 'Pinned installer supports Linux x86_64; configure an installed CLI for other systems.' >&2; exit 1
fi
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
curl --fail --silent --show-error --location --retry 2 --max-time 120 "$url" -o "$tmp/engine.deb"
printf '%s  %s\n' "$expected" "$tmp/engine.deb" | sha256sum -c -
dpkg-deb -x "$tmp/engine.deb" "$tmp/package"
bin="$tmp/package/usr/lib/craft-anything-nightly/craft-anything-cli"
if [[ ! -x "$bin" ]]; then bin="$tmp/package/usr/bin/craft-anything-cli"; fi
test -x "$bin"
mkdir -p .craft-engine
install -m755 "$bin" .craft-engine/craft-anything-cli.new
export HOME="$tmp/home" XDG_CONFIG_HOME="$tmp/config" CRAFT_ANYTHING_CONFIG_DIR="$tmp/config"
mkdir -p "$HOME" "$XDG_CONFIG_HOME"
.craft-engine/craft-anything-cli.new --version
.craft-engine/craft-anything-cli.new --clean-room commands > "$tmp/catalog.json"
node -e 'const x=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));if(!JSON.stringify(x).includes("web_pixels_compare"))process.exit(1)' "$tmp/catalog.json"
mv .craft-engine/craft-anything-cli.new .craft-engine/craft-anything-cli
echo 'Pinned Craft Anything CLI installed and catalog verified.'
