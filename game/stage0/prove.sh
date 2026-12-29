#!/bin/bash
# Stage 0, part 2: prove the toolchain. Creates an empty C++ project, compiles it, packages it as a
# Mac app, launches the app and waits for it to render 300 frames.
# Installs nothing. Everything goes into one new folder that you can delete afterwards.
#
# Usage: bash prove.sh [--engine DIR] [--out DIR] [--jobs N] [--configs "Development Shipping"]
#   --engine   Unreal Engine folder (default: the newest one found)
#   --out      where to create the new folder (default: ~/UnrealProjects)
#   --jobs     parallel compile and shader jobs (default: 1.5 GB each, 6 GB left for macOS)
#   --configs  what to package (default: both. Shipping is what we measure, Development is for Unreal Insights)
set -u
if [ "$(uname -s)" != Darwin ]; then echo "Run this on the Mac you build and play on."; exit 2; fi
here=$(cd "$(dirname "$0")" && pwd)
. "$here/common.sh"
die() { echo; echo "STOPPED: $1"; if [ -n "${2:-}" ]; then echo "$2"; fi; exit 1; }

engine='' out="$HOME/UnrealProjects" jobs='' configs='Development Shipping'
while [ $# -gt 0 ]; do
  [ $# -ge 2 ] || die "$1 needs a value."
  case $1 in
    --engine) engine=${2%/} ;; --out) out=${2%/} ;; --jobs) jobs=$2 ;; --configs) configs=$2 ;;
    *) die "Unknown option $1. See the top of this file." ;;
  esac
  shift 2
done
case $out in /*) ;; *) out="$PWD/$out" ;; esac
case $engine in '' | /*) ;; *) engine="$PWD/$engine" ;; esac

# --- Can this work at all?
if [ -z "$engine" ]; then
  engine=$(find_engines "" | while IFS= read -r d; do printf '%s\t%s\n' "$(engine_version "$d")" "$d"; done |
    sort -t. -k1,1n -k2,2n -k3,3n | tail -1 | cut -f2-)
fi
if [ ! -f "$engine/Engine/Build/Build.version" ]; then die "No Unreal Engine found. Run check.sh first."; fi
xcode=$(xcode_version)
[ -n "$xcode" ] || die "Full Xcode isn't selected. Run check.sh first."
xcrun metal --version >/dev/null 2>&1 || die "The Metal Toolchain is missing. Run check.sh first."
case "$out/" in
  "$HOME/Desktop/"* | "$HOME/Documents/"* | "$HOME/Library/Mobile Documents/"*)
    die "$out can be synced by iCloud, which breaks code signing." "Pick another folder with --out." ;;
esac
for c in $configs; do engine_has_config "$engine" "$c" || die "This engine can't package $c for Mac."; done

cpus=$(sysctl -n hw.physicalcpu)
if [ -z "$jobs" ]; then
  jobs=$((($(mem_gb) - 6) * 2 / 3))
  if [ "$jobs" -gt "$cpus" ]; then jobs=$cpus; fi
  if [ "$jobs" -lt 1 ]; then jobs=1; fi
fi

# --- Create the project
run="$out/ToolchainProof-$(date +%Y%m%d-%H%M%S)"
project="$run/ToolchainProof/ToolchainProof.uproject"
logs="$run/logs"
mkdir -p "$out"
mkdir "$run" || die "Can't create a new folder $run"
mkdir -p "$logs" "$run/ToolchainProof/Saved/UnrealBuildTool"
cp -R "$here/ToolchainProof/Source" "$here/ToolchainProof/Config" "$run/ToolchainProof/" || die "Can't copy the project"

association=''
if [ "$(engine_kind "$engine")" = launcher ]; then association=$(engine_version "$engine" | cut -d. -f1,2); fi
map=/Engine/Maps/Entry
if [ -f "$engine/Engine/Content/Maps/Templates/Template_Default.umap" ]; then map=/Engine/Maps/Templates/Template_Default; fi
sed "s|@ENGINE_ASSOCIATION@|$association|" "$here/ToolchainProof/ToolchainProof.uproject.in" >"$project"
ini="$run/ToolchainProof/Config/DefaultEngine.ini"
sed -e "s|@DEFAULT_MAP@|$map|" -e "s|@UNUSED_SHADER_THREADS@|$((cpus - jobs))|" "$ini.in" >"$ini" && rm "$ini.in"
cat >"$run/ToolchainProof/Saved/UnrealBuildTool/BuildConfiguration.xml" <<XML
<?xml version="1.0" encoding="utf-8" ?>
<Configuration xmlns="https://www.unrealengine.com/BuildConfiguration">
  <BuildConfiguration>
    <MaxParallelActions>$jobs</MaxParallelActions>
  </BuildConfiguration>
</Configuration>
XML

# --- Record the peaks, to see whether the job limit suits this Mac's memory
swap_mb() { sysctl -n vm.swapusage | sed -n 's/.*used = \([0-9]*\).*/\1/p'; }
swap_before=$(swap_mb)
(
  compilers=0 shaders=0 swap=$swap_before
  while :; do
    n=$(pgrep -x 'clang(\+\+)?' | wc -l); if [ "$n" -gt "$compilers" ]; then compilers=$((n)); fi
    n=$(pgrep ShaderCompile | wc -l); if [ "$n" -gt "$shaders" ]; then shaders=$((n)); fi
    n=$(swap_mb); if [ "${n:-0}" -gt "$swap" ]; then swap=$n; fi
    echo "$compilers $shaders $swap" >"$logs/peaks"
    sleep 2
  done
) &
sampler=$!
trap 'kill $sampler 2>/dev/null' EXIT

# --- Helpers for the steps
say() { echo "$1" | tee -a "$run/result.txt"; }
took() { local s=$(($(date +%s) - $1)); printf '%dm %02ds' $((s / 60)) $((s % 60)); }

explain() { # log file: turn a known failure into plain words
  if grep -qE 'Failed to finalize the \.app|Bad file descriptor' "$1"; then
    echo "This is the Xcode 27 packaging bug (UE-396802). Your code compiled. Epic's 5.8.4 notes list a fix."
  elif grep -q 'missing Metal Toolchain' "$1"; then echo "Shaders can't compile without: xcodebuild -downloadComponent MetalToolchain"
  elif grep -q 'with this engine distribution' "$1"; then echo "This launcher engine can't build that configuration."
  elif grep -q 'detritus not allowed' "$1"; then echo "Code signing choked on file attributes. Usual cause: a synced folder."
  elif grep -q 'No space left on device' "$1"; then echo "The disk is full."
  elif grep -q 'Error: still running' "$1"; then echo "The app started but never reported 300 frames. It either hangs or ignored the -ProveToolchain option."
  else grep -aE '(error|Error):' "$1" | head -5; fi
  echo "Full log: $1"
}

step() { # label, log file, command...
  local label=$1 log=$2 start; shift 2
  start=$(date +%s)
  printf '%s...\n' "$label"
  if "$@" >"$log" 2>&1; then say "  ok    $label ($(took "$start"))"
  else say "  FAIL  $label ($(took "$start"))"; die "$label failed." "$(explain "$log")"; fi
}

launch() { # app: run it until it quits, for 5 minutes at most (LAUNCH_LIMIT changes that)
  local exe pid waited=0
  exe=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleExecutable' "$1/Contents/Info.plist") || return 1
  "$1/Contents/MacOS/$exe" -ProveToolchain -windowed -ResX=1280 -ResY=720 &
  pid=$!
  while kill -0 $pid 2>/dev/null; do
    if [ $waited -ge "${LAUNCH_LIMIT:-300}" ]; then kill -9 $pid; wait $pid 2>/dev/null; echo "Error: still running after $waited s"; return 1; fi
    sleep 1; waited=$((waited + 1))
  done
  wait $pid
}

# --- Compile, package, launch
say "Toolchain proof: Unreal $(engine_version "$engine") ($(engine_kind "$engine")), Xcode $xcode, macOS $(sw_vers -productVersion), $jobs parallel jobs"
echo "Working in $run"
echo
step "Compile the C++ project" "$logs/compile.log" \
  "$engine/Engine/Build/BatchFiles/Mac/Build.sh" ToolchainProofEditor Mac Development "-project=$project" -waitmutex

for c in $configs; do
  step "Package a $c app" "$logs/package-$c.log" \
    "$engine/Engine/Build/BatchFiles/RunUAT.sh" BuildCookRun "-project=$project" -platform=Mac "-clientconfig=$c" \
    -build -cook -stage -pak -package -archive "-archivedirectory=$run/Packaged/$c" -nop4 -unattended -utf8output
  app=$(find "$run/Packaged/$c" -name '*.app' -prune 2>/dev/null | head -1)
  [ -n "$app" ] || die "Packaging $c reported success but left no .app in $run/Packaged/$c" "Full log: $logs/package-$c.log"
  step "Launch the $c app" "$logs/launch-$c.log" launch "$app"
  proof=$(grep -a '^TOOLCHAIN_PROOF ' "$logs/launch-$c.log")
  [ -n "$proof" ] || die "The $c app started and quit without rendering 300 frames." "Full log: $logs/launch-$c.log"
  say "        ${proof#TOOLCHAIN_PROOF }"
  say "        $(du -sm "$app" | cut -f1) MB: $app"
done

read -r compilers shaders swap <"$logs/peaks"
say "  Peaks: $compilers compilers and $shaders shader workers at once, swap $swap_before MB before and $swap MB at most"
echo
say "PASS: compiled, packaged and launched. This is an empty scene, so its frame rate says nothing about the game."
echo "Saved to $run/result.txt"
