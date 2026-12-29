# Shared helpers for the Stage 0 scripts. Written for the bash 3.2 that macOS ships.

# True if dotted version $1 is at least $2, e.g. ver_ge 27.2 26.1.1
ver_ge() {
  awk -v a="$1" -v b="$2" 'BEGIN {
    n = split(a, x, "."); m = split(b, y, "."); if (m > n) n = m
    for (i = 1; i <= n; i++) {
      if (x[i] + 0 > y[i] + 0) exit 0
      if (x[i] + 0 < y[i] + 0) exit 1
    }
    exit 0
  }'
}

# Value of a "Key": "value" or "Key": 5 line in a small JSON file.
json_value() { # file, key
  sed -n 's/^[[:space:]]*"'"$2"'"[[:space:]]*:[[:space:]]*"\{0,1\}\([^",]*\).*/\1/p' "$1" 2>/dev/null | head -1 | tr -d ' \r'
}

# Root folder of every Unreal Engine on this Mac, one per line. $1 is an optional extra folder.
find_engines() {
  {
    for d in "${1:-}" "${UE_ROOT:-}" "/Users/Shared/Epic Games"/UE_* /Users/Shared/EpicGames/UE_* \
             /Users/Shared/UnrealEngine/* "$HOME"/UnrealEngine*; do
      if [ -n "$d" ]; then printf '%s\n' "${d%/}"; fi
    done
    mdfind "kMDItemFSName == 'UnrealEditor.app'" 2>/dev/null | sed -n 's|/Engine/Binaries/Mac/UnrealEditor\.app$||p'
  } | sort -u | while IFS= read -r d; do
    if [ -f "$d/Engine/Build/Build.version" ]; then printf '%s\n' "$d"; fi
  done
}

engine_version() { # engine folder -> 5.9.0
  local f="$1/Engine/Build/Build.version"
  printf '%s.%s.%s\n' "$(json_value "$f" MajorVersion)" "$(json_value "$f" MinorVersion)" "$(json_value "$f" PatchVersion)"
}

engine_kind() { # engine folder -> launcher | source
  if [ -f "$1/Engine/Build/InstalledBuild.txt" ]; then echo launcher; else echo source; fi
}

# True if the engine can package a Mac game in configuration $2. A source engine can build all of them;
# a launcher engine only has the ones it lists in its own config, or ships a .target file for.
engine_has_config() {
  [ "$(engine_kind "$1")" = source ] && return 0
  grep -s 'InstalledPlatformConfigurations=' "$1/Engine/Config/BaseEngine.ini" | grep 'PlatformName="Mac"' |
    grep 'PlatformType="Game"' | grep -q "Configuration=\"$2\"" && return 0
  if [ "$2" = Development ]; then
    [ -f "$1/Engine/Binaries/Mac/UnrealGame.target" ]
  else
    [ -f "$1/Engine/Binaries/Mac/UnrealGame-Mac-$2.target" ]
  fi
}

# Version of the selected full Xcode, or nothing. Never calls Apple's shims on a Mac without developer
# tools, because that would pop up Apple's installer.
xcode_version() {
  xcode-select -p >/dev/null 2>&1 || return 0
  xcodebuild -version 2>/dev/null | awk '/^Xcode/ { print $2; exit }'
}

mem_gb() { echo $(( $(sysctl -n hw.memsize) / 1073741824 )); }
