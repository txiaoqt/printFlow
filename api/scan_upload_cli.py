from __future__ import annotations

import base64
import json
import sys

from scan_upload import build_submission_result, scan_file


def main() -> int:
    payload = json.load(sys.stdin)
    raw_files = payload.get("files", [])

    files: list[tuple[str, bytes]] = []
    for entry in raw_files:
        if not isinstance(entry, dict):
            continue

        file_name = entry.get("name")
        data_base64 = entry.get("dataBase64")
        if not isinstance(file_name, str) or not isinstance(data_base64, str):
            continue

        files.append((file_name, base64.b64decode(data_base64)))

    result = build_submission_result([scan_file(file_name, data) for file_name, data in files])
    json.dump(result, sys.stdout)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
