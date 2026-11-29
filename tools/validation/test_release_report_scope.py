"""Regression checks for standalone release acceptance on a previously built checkout."""
import os
from pathlib import Path
import runpy
import tempfile
import unittest

runner = runpy.run_path(str(Path(__file__).with_name('run-release-acceptance.py')))
junit = runner['junit']
report_snapshot = runner['report_snapshot']


def write_report(directory, name, errors=0):
    path = directory / f'TEST-{name}.xml'
    path.write_text(f'<testsuite name="{name}" tests="1" failures="0" errors="{errors}" skipped="0">'
                    '<testcase name="example"/></testsuite>', encoding='utf-8')
    return path


class ReportScopeTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.directory = Path(temp.name)

    def test_standalone_ignores_old_profile_results_but_counts_regenerated_suites(self):
        stale = write_report(self.directory, 'OldIntegration', errors=1)
        current = write_report(self.directory, 'UnitSuite')
        os.utime(current, (1, 1))
        before = report_snapshot(self.directory)
        write_report(self.directory, 'UnitSuite')
        write_report(self.directory, 'NewUnitSuite')
        result = junit(self.directory, before)
        self.assertEqual(result['methods'], ['NewUnitSuite#example', 'UnitSuite#example'])
        self.assertEqual(result['tests'], 2)
        self.assertTrue(stale.exists())

    def test_missing_fresh_evidence_and_current_errors_remain_failures(self):
        write_report(self.directory, 'OldUnitSuite')
        before = report_snapshot(self.directory)
        with self.assertRaisesRegex(AssertionError, 'JUnit evidence missing'):
            junit(self.directory, before)
        write_report(self.directory, 'CurrentUnitSuite', errors=1)
        with self.assertRaisesRegex(AssertionError, 'Full regression must pass without skips'):
            junit(self.directory, before)


if __name__ == '__main__':
    unittest.main()
