#!/usr/bin/env bash
set -euo pipefail

if [[ $# != 1 ]]; then
  echo 'Usage: bash scripts/upload-apk.sh [--check | path/to/verified.apk]' >&2
  exit 2
fi

apk=$1
filename=${apk##*/}
if [[ $apk != --check ]] &&
    [[ ! -f $apk || ! $filename =~ ^smartbot_v0\.[0-9]{6}\.[0-9]{9}\.apk$ ]]; then
  echo 'Provide one verified, versioned SmartBot APK.' >&2
  exit 2
fi

drive_flags=(--drive-root-folder-id 1fsFrBfhXqu2BNwO7lFyNC0tZbvt5eqeg)
drive_remote=smartbot-drive:
if [[ -n ${CODEX_ENVIRONMENT_ID:-} || ${RCLONE_CONFIG_SMARTBOT_DRIVE_TYPE:-} == drive ]]; then
  drive_remote=smartbot_drive:
fi

drive_remotes=$(rclone listremotes --long)
if ! grep -Eq "^${drive_remote}[[:blank:]]+drive([[:blank:]]|$)" <<< "$drive_remotes"; then
  printf 'Configure %s as a Google Drive remote for the dedicated SmartBot folder.\n' "$drive_remote" >&2
  exit 1
fi

if [[ $apk == --check ]]; then
  rclone lsf "$drive_remote" "${drive_flags[@]}" >/dev/null
  exit
fi

remote_file="${drive_remote}${filename}"
rclone copyto "$apk" "$remote_file" "${drive_flags[@]}" --checksum --immutable >&2

local_sha=$(sha256sum < "$apk")
remote_sha=$(rclone cat "$remote_file" "${drive_flags[@]}" | sha256sum)
if [[ $local_sha != "$remote_sha" ]]; then
  echo 'The uploaded APK does not match the verified build.' >&2
  exit 1
fi

file_id=$(rclone lsjson --stat "$remote_file" "${drive_flags[@]}" | python3 -c '
import json, re, sys
file_info = json.load(sys.stdin) or {}
file_id = file_info.get("ID") or ""
if not re.fullmatch(r"[\w-]+", file_id, re.ASCII):
    sys.exit("Google Drive did not return an APK file ID.")
print(file_id)
')
printf 'https://drive.google.com/file/d/%s/view\n' "$file_id"
