"""Exercise the APK checks that guard Google Drive publication."""

from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from verify_apk import DRIVE_CERTIFICATE, PACKAGE, verify

VERSION = "0.261129.101500250"


class ApkVerificationTests(unittest.TestCase):
    def package_metadata(self, *, package=PACKAGE, code="166", version=VERSION):
        return f"package: name='{package}' versionCode='{code}' versionName='{version}'\n"

    def check_apk(self, expected=VERSION):
        return verify(Path("smartbot.apk"), Path("build-tools"), "java", expected, "166")

    @patch("verify_apk.run")
    def test_matching_apk_reaches_alignment_check(self, run):
        run.side_effect = [f"Signer #1 certificate SHA-256 digest: {DRIVE_CERTIFICATE}\n",
                           self.package_metadata(), ""]
        self.assertEqual(self.check_apk(), VERSION)
        self.assertEqual(run.call_args.args[1:3], ("-c", "4"))

    @patch("verify_apk.run")
    def test_downloaded_apk_can_be_verified_without_the_build_stamp(self, run):
        signing = f"Signer #1 certificate SHA-256 digest: {DRIVE_CERTIFICATE}\n"
        run.side_effect = [signing, self.package_metadata(), ""]
        self.assertEqual(self.check_apk(expected=None), VERSION)

    @patch("verify_apk.run")
    def test_another_valid_signer_cannot_be_published(self, run):
        run.return_value = f"Signer #1 certificate SHA-256 digest: {'a' * 64}\n"
        with self.assertRaisesRegex(ValueError, "differs from the Google Drive build"):
            self.check_apk()
        run.assert_called_once()

    @patch("verify_apk.run")
    def test_wrong_version_code_name_or_package_is_rejected(self, run):
        signing = f"Signer #1 certificate SHA-256 digest: {DRIVE_CERTIFICATE}\n"
        for metadata, message in ((self.package_metadata(code="8"), "Expected version"),
                                  (self.package_metadata(version="0.261129.101500251"), "Expected version"),
                                  (self.package_metadata(version="0.3.6"), "Expected version"),
                                  (self.package_metadata(package="other.app"), "Expected Android package")):
            with self.subTest(message=message):
                run.side_effect = [signing, metadata]
                with self.assertRaisesRegex(ValueError, message):
                    self.check_apk()
