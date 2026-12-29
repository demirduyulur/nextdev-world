#!/bin/bash
# Stage 0, part 1: compare this Mac with Epic's macOS requirements for Unreal Engine 5.9.
# Read-only: installs nothing and changes nothing.
# Usage: bash check.sh [Unreal Engine folder]
#
# Epic's numbers, read on 2026-12-29 (update them here when Epic does):
#   dev.epicgames.com/documentation/unreal-engine/macos-development-requirements-for-unreal-engine
#   dev.epicgames.com/documentation/unreal-engine/unreal-engine-5-9-release-notes
EPIC_MIN_MACOS=14.0        # recommended: macOS 15
EPIC_MIN_XCODE=16          # for apps outside the Mac App Store
EPIC_REC_XCODE=26.1.1
EPIC_BAD_XCODE=26.4        # "not compatible with Unreal Engine"
EPIC_MIN_MEMORY=16
EPIC_REC_MEMORY=32
# Epic publishes no disk figure. These are planning allowances in GB.
ROOM_ENGINE=80 ROOM_XCODE=20 ROOM_PROJECT=70 ROOM_SOURCE_ENGINE=300

if [ "$(uname -s)" != Darwin ]; then echo "Run this on the Mac you build and play on."; exit 2; fi
. "$(dirname "$0")/common.sh"

fixes=0 notes=0
row() { # OK | NOTE | FIX, item, text, optional second line
  printf '  %-5s%-10s%s\n' "$1" "$2" "$3"
  if [ -n "${4:-}" ]; then printf '  %-5s%-10s%s\n' '' '' "$4"; fi
  case $1 in FIX) fixes=$((fixes + 1)) ;; NOTE) notes=$((notes + 1)) ;; esac
}

echo "Stage 0 check against Epic's requirements for Unreal Engine 5.9"
echo

# --- Hardware
chip=$(sysctl -n machdep.cpu.brand_string)
displays=$(system_profiler SPDisplaysDataType 2>/dev/null)
gpu=$(printf '%s\n' "$displays" | awk -F': ' '/Total Number of Cores/ { print $2 + 0; exit }')
about="$chip, $(sysctl -n hw.physicalcpu) CPU cores, ${gpu:-?} GPU cores"
gen=$(printf '%s\n' "$chip" | sed -n 's/^Apple M\([0-9]*\).*/\1/p')
if [ -z "$gen" ]; then row FIX Chip "$about" "Epic needs Apple Silicon."
elif [ "$gen" -ge 3 ]; then row OK Chip "$about (Epic recommends M3 or newer)"
elif [ "$gen" -eq 2 ]; then row NOTE Chip "$about" "Epic recommends M3. M2 is the minimum for Nanite and Virtual Shadow Maps."
else row NOTE Chip "$about" "No Nanite or Virtual Shadow Maps on M1."; fi

mem=$(mem_gb)
if [ "$mem" -ge $EPIC_REC_MEMORY ]; then row OK Memory "$mem GB"
elif [ "$mem" -ge $EPIC_MIN_MEMORY ]; then
  row NOTE Memory "$mem GB: Epic's minimum. They recommend $EPIC_REC_MEMORY GB." "Compile and shader jobs have to be capped."
else row FIX Memory "$mem GB: Epic's minimum is $EPIC_MIN_MEMORY GB."; fi

# --- macOS and Xcode
macos=$(sw_vers -productVersion)
if ! ver_ge "$macos" $EPIC_MIN_MACOS; then row FIX macOS "$macos: Epic's minimum is $EPIC_MIN_MACOS."
elif ver_ge "$macos" 27; then
  row NOTE macOS "$macos: newer than anything on Epic's page, which recommends macOS 15." "A Mac can't go back past the macOS it shipped with, so prove.sh decides this one."
elif ver_ge "$macos" 26; then row NOTE macOS "$macos: newer than the macOS 15 Epic recommends."
else row OK macOS "$macos"; fi

devdir=$(xcode-select -p 2>/dev/null)
xcode=$(xcode_version)
if [ -z "$xcode" ]; then
  other=$(mdfind "kMDItemCFBundleIdentifier == 'com.apple.dt.Xcode'" 2>/dev/null | head -1)
  if [ -n "$other" ]; then row FIX Xcode "Installed but not selected. To select it:" "sudo xcode-select -s \"$other/Contents/Developer\""
  else row FIX Xcode "Not installed. The Command Line Tools alone can't package a Mac game." "Get it from the App Store."; fi
elif ! ver_ge "$xcode" $EPIC_MIN_XCODE; then row FIX Xcode "$xcode: Epic's minimum is $EPIC_MIN_XCODE."
elif [ "${xcode#"$EPIC_BAD_XCODE"}" != "$xcode" ]; then row FIX Xcode "$xcode: Epic lists $EPIC_BAD_XCODE as not compatible with Unreal."
elif ver_ge "$xcode" 27; then
  row NOTE Xcode "$xcode: Epic recommends $EPIC_REC_XCODE and doesn't list 27." "Xcode 26 reportedly won't open on macOS 27, so 27 is the realistic choice there."
elif ver_ge "$xcode" $EPIC_BAD_XCODE; then row NOTE Xcode "$xcode: newer than the $EPIC_REC_XCODE Epic recommends."
else row OK Xcode "$xcode (Epic recommends $EPIC_REC_XCODE)"; fi

if [ -n "$xcode" ]; then
  if ! xcodebuild -license check >/dev/null 2>&1; then row FIX License "Xcode's license isn't accepted yet. To accept it:" "sudo xcodebuild -license accept"; fi
  if ! xcodebuild -checkFirstLaunchStatus >/dev/null 2>&1; then row FIX Xcode "Xcode hasn't finished its first-launch setup. To run it:" "sudo xcodebuild -runFirstLaunch"; fi
  if xcrun metal --version >/dev/null 2>&1; then row OK Metal "Shader compiler works"
  else row FIX Metal "Apple's Metal Toolchain is missing, so shaders can't compile. To download it:" "xcodebuild -downloadComponent MetalToolchain"; fi
fi

# --- Unreal
engines=$(find_engines "${1:-}")
if [ -z "$engines" ]; then
  row FIX Unreal "No Unreal Engine found." "If it's on another drive: bash check.sh /path/to/UE_5.9"
else
  while IFS= read -r ue; do
    v=$(engine_version "$ue"); kind=$(engine_kind "$ue")
    if ver_ge "$xcode" 27 && ! ver_ge "$v" 5.8.4; then
      row FIX Unreal "$v ($kind): can't package a Mac app with Xcode 27. Use 5.8.4 or newer." "$ue"
    elif ver_ge "$xcode" 27 && ver_ge "$v" 5.9; then
      row NOTE Unreal "$v ($kind): no confirmation from Epic that it packages with Xcode 27." "$ue"
    else row OK Unreal "$v ($kind)" "$ue"; fi

    sdk="$ue/Engine/Config/Apple/Apple_SDK.json"
    lo=$(json_value "$sdk" MinVersion); hi=$(json_value "$sdk" MaxVersion)
    if [ -n "$xcode" ] && [ -n "$lo" ] && [ -n "$hi" ]; then
      if ver_ge "$xcode" "$lo" && ver_ge "$hi" "$xcode"; then row OK Unreal "$v accepts Xcode $lo to $hi (its own rule)"
      else row FIX Unreal "$v refuses Xcode $xcode. It accepts $lo to $hi."; fi
    fi
    if ! engine_has_config "$ue" Shipping; then
      row FIX Unreal "$v has no Mac packaging files, so the install is incomplete. Update the Epic launcher, then repair $v there." "Launchers older than 0.132.0 installed only the core components of 5.8 and 5.9."
    elif ! engine_has_config "$ue" Test; then
      row NOTE Unreal "$v can't make Test builds. Only an engine compiled from source can." "Shipping is the closest it has: Test is Shipping plus profiling tools."
    else row OK Unreal "$v can make Test builds"; fi
  done <<LIST
$engines
LIST
fi

# --- Disk
free=$(df -Pk "$HOME" | awk 'NR == 2 { printf "%d", $4 / 1048576 }')
size=$(df -Pk "$HOME" | awk 'NR == 2 { printf "%d", $2 / 1048576 }')
need=$ROOM_PROJECT
if [ -z "$engines" ]; then need=$((need + ROOM_ENGINE)); fi
if [ -z "$xcode" ]; then need=$((need + ROOM_XCODE)); fi
if [ "$free" -ge $ROOM_SOURCE_ENGINE ]; then src="Room for a source-built engine too."
else src="Not enough for a source-built engine: builders report using 200 to 330 GB."; fi
if [ "$free" -ge "$need" ]; then row OK Disk "$free GB free of $size GB. I plan for about $need GB more." "$src"
elif [ "$free" -ge $((need * 2 / 3)) ]; then row NOTE Disk "$free GB free of $size GB. Tight: I plan for about $need GB more." "$src"
else row FIX Disk "$free GB free of $size GB. Not enough: I plan for about $need GB more." "$src"; fi

# --- Things that skew a benchmark or break the workflow
hz=$(printf '%s\n' "$displays" | sed -n 's/.*@ *\([0-9.]*\) *Hz.*/\1/p' | sort -rn | head -1)
width=$(printf '%s\n' "$displays" | sed -n 's/.*Resolution: *\([0-9]*\) x .*/\1/p' | sort -rn | head -1)
if [ -z "$hz" ]; then row NOTE Display "Couldn't read the refresh rate. Look in System Settings > Displays."
elif ver_ge "$hz" 75; then row OK Display "${hz} Hz"
else row NOTE Display "${hz} Hz: this screen can't show 75 fps." "Benchmarks run with VSync off, so the game can still be measured."; fi
if [ -z "$width" ]; then row NOTE Display "Couldn't read the resolution. The 4K mode needs a 3840 x 2160 screen."
elif [ "$width" -ge 3840 ]; then row OK Display "$width pixels wide, enough for the 4K mode"
else row NOTE Display "$width pixels wide: this screen can't show the 4K mode's extra detail."; fi
if [ "$(pmset -g 2>/dev/null | awk '/lowpowermode/ { print $2; exit }')" = 1 ]; then
  row NOTE Power "Low Power Mode is on. Turn it off before any benchmark."
fi

git_path=$(command -v git)
if [ -z "$git_path" ] || { [ "$git_path" = /usr/bin/git ] && [ -z "$devdir" ]; }; then row NOTE Git "Comes with Xcode's tools. Needed from Stage 1."
elif git lfs version >/dev/null 2>&1; then row OK Git "$(git --version | awk '{ print $3 }') with LFS"
else row NOTE Git "Git LFS is missing. Needed from Stage 1: brew install git-lfs"; fi

echo
if [ $fixes -gt 0 ]; then echo "$fixes to fix before prove.sh can pass, $notes to know about. Nothing was installed or changed."; exit 1; fi
echo "Nothing blocks prove.sh. $notes to know about. Nothing was installed or changed."
