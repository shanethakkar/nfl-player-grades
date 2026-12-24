"""Tests for the check that applied migrations haven't been edited."""

import hashlib

from nfl_grades.migrate import _is_unchanged, _sha256

SQL = b"CREATE TABLE a (\n    id INTEGER\n);\n"


def test_line_endings_do_not_count_as_an_edit(tmp_path):
    unix, windows = tmp_path / "unix.sql", tmp_path / "windows.sql"
    unix.write_bytes(SQL)
    windows.write_bytes(SQL.replace(b"\n", b"\r\n"))

    recorded_on_windows = hashlib.sha256(windows.read_bytes()).hexdigest()
    assert _is_unchanged(unix, recorded_on_windows)
    assert _is_unchanged(windows, _sha256(unix))


def test_an_edit_is_caught(tmp_path):
    path = tmp_path / "a.sql"
    path.write_bytes(SQL)
    stored = _sha256(path)
    path.write_bytes(SQL.replace(b"INTEGER", b"BIGINT"))
    assert not _is_unchanged(path, stored)
