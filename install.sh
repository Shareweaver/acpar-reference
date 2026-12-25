#!/bin/sh
# Installs ACPAR for the current user on Linux or Mac:
#
#   curl -fsSL https://raw.githubusercontent.com/shareweaver/acpar-reference/main/install.sh | sh
#
# It never asks for a password and changes nothing outside two places:
#   ~/.acpar             the program, your settings and your keys
#   ~/.local/bin/acpar   the command
# It downloads the program from GitHub and, only if you have no Node.js 20 or newer, a private copy
# of Node.js from nodejs.org. Run it again to update: settings and keys stay.
# To remove everything: acpar autostart off; rm -rf ~/.acpar ~/.local/bin/acpar

set -eu

fail() {
  echo "Not installed: $1" >&2
  exit 1
}

# Makes any text safe inside a shell script, even with an apostrophe in it.
quote() {
  printf "'%s'" "$(printf %s "$1" | sed "s/'/'\\\\''/g")"
}

fetch() {
  curl -fsSL --proto '=https,file' --retry 3 -o "$2" "$1" || fail "could not download $1"
}

node_is_new_enough() {
  "$1" -e 'process.exit(parseInt(process.versions.node) >= 20 ? 0 : 1)' >/dev/null 2>&1
}

get_node() {
  case "$(uname -s)" in
    Linux) system=linux ;;
    Darwin) system=darwin ;;
    *) fail "this script is for Linux and Mac. On Windows, use install.ps1." ;;
  esac
  case "$(uname -m)" in
    x86_64 | amd64) chip=x64 ;;
    arm64 | aarch64) chip=arm64 ;;
    *) fail "there is no ready-made Node.js for this processor. Install Node.js 20 or newer, then run this again." ;;
  esac
  # Alpine and a few others use a different C library.
  if [ "$system" = linux ] && ldd --version 2>&1 | grep -qi musl; then chip=$chip-musl; fi
  from=https://nodejs.org/dist/latest-v24.x
  fetch "$from/SHASUMS256.txt" "$work/sums"
  line=$(grep -E " node-v[0-9.]+-$system-$chip\.tar\.gz\$" "$work/sums") || fail "nodejs.org has no copy for $system-$chip."
  file=${line##* }
  echo "Downloading a private copy of Node.js ($file)..."
  fetch "$from/$file" "$work/$file"
  if command -v sha256sum >/dev/null; then sum=$(sha256sum "$work/$file"); else sum=$(shasum -a 256 "$work/$file"); fi
  [ "${sum%% *}" = "${line%% *}" ] || fail "the Node.js download is damaged."
  mkdir "$work/node"
  tar -xzf "$work/$file" -C "$work/node" --strip-components=1
  node_is_new_enough "$work/node/bin/node" || fail "Node.js does not run on this computer. Install Node.js 20 or newer yourself, then run this again."
  rm -rf "$home/node"
  mv "$work/node" "$home/node"
}

main() {
  home=${ACPAR_HOME:-$HOME/.acpar}
  bin=$HOME/.local/bin
  source=${ACPAR_SOURCE:-https://codeload.github.com/shareweaver/acpar-reference/tar.gz/refs/heads/main}
  command -v tar >/dev/null || fail "tar is missing."
  (umask 077 && mkdir -p "$home")
  # Inside the same folder, so that each finished part can be moved into place in one step.
  work=$(mktemp -d "$home/installing.XXXXXX")
  trap 'rm -rf "$work"' EXIT
  trap 'exit 1' INT TERM HUP

  if command -v node >/dev/null && node_is_new_enough node; then node=node
  else
    node_is_new_enough "$home/node/bin/node" || get_node
    node=$home/node/bin/node
  fi

  echo "Downloading ACPAR..."
  fetch "$source" "$work/acpar.tar.gz"
  mkdir "$work/app"
  tar -xzf "$work/acpar.tar.gz" -C "$work/app" --strip-components=1
  [ -f "$work/app/acpar/easy.js" ] || fail "the ACPAR download is incomplete."
  updating=
  [ ! -d "$home/app" ] || updating=yes
  rm -rf "$home/app"
  mv "$work/app" "$home/app"

  mkdir -p "$bin"
  cat >"$work/acpar" <<END
#!/bin/sh
ACPAR_HOME=$(quote "$home") exec $(quote "$node") $(quote "$home/app/acpar/easy.js") "\$@"
END
  chmod 755 "$work/acpar"
  mv "$work/acpar" "$bin/acpar"

  echo
  "$bin/acpar" setup
  case ":$PATH:" in
    *":$bin:"*) command=acpar ;;
    *) command=$bin/acpar ;;
  esac
  echo
  echo "Installed. Now run:  $command start"
  [ -z "$updating" ] || echo "If ACPAR is running, stop it first, so that the new version starts."
}

# The last line, so that a download cut off halfway runs nothing.
main
