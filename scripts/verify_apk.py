"""Verify a SmartBot APK for distribution to existing Google Drive installs."""

import argparse
import os
from pathlib import Path
import re
import subprocess
import sys


ROOT = Path(__file__).resolve().parents[1]
PACKAGE = "io.github.trinamntn08.smartbot"
# Public certificate from the SmartBot 0.3.5 APK published to Google Drive.
DRIVE_CERTIFICATE = "bd50bb0ae332c363de63aa6e5b5d927ef64e3bdfd565fb615f7f329b92fb91e7"
RELEASE_VERSION = re.compile(r"0\.[0-9]{6}\.[0-9]{9}")


def run(*args):
    return subprocess.run(
        args, cwd=ROOT, capture_output=True, encoding="utf-8", errors="replace", check=True
    ).stdout


def verify(apk, tools, java, version_name, version_code):
    executable = ".exe" if os.name == "nt" else ""
    signing = run(java, "-jar", tools / "lib/apksigner.jar", "verify", "--print-certs", apk)
    signers = re.findall(r"^Signer #\d+ certificate SHA-256 digest: ([a-fA-F0-9]+)$", signing, re.M)
    if [signer.lower() for signer in signers] != [DRIVE_CERTIFICATE]:
        raise ValueError("APK signing certificate differs from the Google Drive build. "
                         "Use its original debug.keystore in ANDROID_USER_HOME.")

    badging = run(tools / f"aapt{executable}", "dump", "badging", apk)
    package = next((line for line in badging.splitlines() if line.startswith("package: ")), "")
    fields = dict(re.findall(r"(\w+)='([^']*)'", package))
    if fields.get("name") != PACKAGE:
        raise ValueError(f"Expected Android package {PACKAGE}, got {fields.get('name')}.")
    actual_name = fields.get("versionName", "")
    actual_code = fields.get("versionCode")
    if (not RELEASE_VERSION.fullmatch(actual_name) or actual_code != version_code
            or (version_name is not None and actual_name != version_name)):
        raise ValueError(f"Expected version {version_name or '0.YYMMDD.HHMMSSmmm'} ({version_code}), "
                         f"got {actual_name} ({actual_code}).")
    run(tools / f"zipalign{executable}", "-c", "4", apk)
    return actual_name


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("apk", type=Path)
    args = parser.parse_args()
    try:
        sdk = os.environ.get("ANDROID_HOME") or os.environ.get("ANDROID_SDK_ROOT")
        if not sdk:
            raise ValueError("Set ANDROID_HOME to an SDK with Build Tools 35.0.0.")
        if run("git", "rev-parse", "--is-shallow-repository").strip() != "false":
            raise ValueError("Fetch the full main history to verify the APK version code.")
        version_name = os.environ.get("SMARTBOT_APK_VERSION")
        version_code = run("git", "rev-list", "--first-parent", "--count", "HEAD").strip()
        java_home = os.environ.get("JAVA_HOME")
        java = Path(java_home) / "bin/java" if java_home else "java"
        version = verify(args.apk.resolve(), Path(sdk) / "build-tools/35.0.0", java, version_name, version_code)
    except subprocess.CalledProcessError as error:
        parser.exit(1, f"APK verification failed. {(error.stderr or error.stdout).strip()}\n")
    except (OSError, ValueError) as error:
        parser.exit(1, f"APK verification failed. {error}\n")
    print(version)


if __name__ == "__main__":
    sys.exit(main())
