#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."

case "$#:${1-}" in
  0:) upload=true ;;
  1:--build-only|2:--build-only) upload=false ;;
  *) echo 'Usage: bash scripts/build-apk.sh [--build-only [output-directory]]' >&2; exit 2 ;;
esac
output_dir=${2:-"$PWD/android/app/build/outputs/apk/debug"}

# Build only from a clean checkout of the currently published main branch.
live_main=$(git ls-remote --exit-code origin refs/heads/main)
commit=$(git rev-parse HEAD)
if [[ $commit != "${live_main%%$'\t'*}" || -n $(git status --porcelain) ]]; then
  echo 'Use a clean checkout of the current origin/main to build the APK.' >&2
  exit 1
fi
if [[ $(git rev-parse --is-shallow-repository) == true ]]; then
  echo 'Fetch the full main history with git fetch --unshallow origin to compute the APK version code.' >&2
  exit 1
fi

sdk=${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}
if [[ -z $sdk || ! -f $sdk/build-tools/35.0.0/lib/apksigner.jar ]]; then
  echo 'Set ANDROID_HOME to an Android SDK with Build Tools 35.0.0.' >&2
  exit 1
fi

if $upload; then
  bash scripts/upload-apk.sh --check
fi

SMARTBOT_APK_VERSION=$(python3 -c 'from datetime import datetime, timezone; print(datetime.now(timezone.utc).strftime("0.%y%m%d.%H%M%S%f")[:-3])')
export SMARTBOT_APK_VERSION
bash android/gradlew -p android :app:assembleDebug :app:lintDebug
apk=android/app/build/outputs/apk/debug/app-debug.apk
version=$(python3 scripts/verify_apk.py "$apk")
filename="smartbot_v${version}.apk"
mkdir -p -- "$output_dir"
artifact="$output_dir/$filename"
cp -- "$apk" "$artifact"
printf 'Verified %s from %s\n' "$artifact" "$commit"

if $upload; then
  drive_link=$(bash scripts/upload-apk.sh "$artifact")
  printf 'Verified %s in Google Drive at %s\n' "$filename" "$drive_link"
fi
