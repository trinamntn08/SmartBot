#!/usr/bin/env bash
set +x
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

drive() (
  unset RCLONE_DUMP RCLONE_LOG_FILE RCLONE_SYSLOG
  rclone "$@" 2>/dev/null
)

drive_failed() {
  printf 'SmartBot Drive %s failed. Check the configured remote and folder access.\n' "$1" >&2
  exit 1
}

drive_remotes=$(drive listremotes --long) || drive_failed 'configuration check'
if ! grep -Eq "^${drive_remote}[[:blank:]]+drive([[:blank:]]|$)" <<< "$drive_remotes"; then
  printf 'Configure %s as a Google Drive remote for the dedicated SmartBot folder.\n' "$drive_remote" >&2
  exit 1
fi

if [[ $apk == --check ]]; then
  drive lsf "$drive_remote" "${drive_flags[@]}" >/dev/null || drive_failed 'folder check'
  exit
fi

remote_file="${drive_remote}${filename}"
drive copyto "$apk" "$remote_file" "${drive_flags[@]}" --checksum --immutable >/dev/null || drive_failed 'upload'

local_sha=$(sha256sum < "$apk")
remote_sha=$(drive cat "$remote_file" "${drive_flags[@]}" | sha256sum) || drive_failed 'download verification'
if [[ $local_sha != "$remote_sha" ]]; then
  echo 'The uploaded APK does not match the verified build.' >&2
  exit 1
fi

file_id=$(drive lsjson --stat "$remote_file" "${drive_flags[@]}" | python3 -c '
import json, re, sys
file_info = json.load(sys.stdin) or {}
file_id = file_info.get("ID") or ""
if not re.fullmatch(r"[\w-]+", file_id, re.ASCII):
    sys.exit("Google Drive did not return an APK file ID.")
print(file_id)
' 2>/dev/null) || drive_failed 'file ID lookup'
printf 'https://drive.google.com/file/d/%s/view\n' "$file_id"
