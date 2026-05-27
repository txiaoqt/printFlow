from __future__ import annotations

import hashlib
import json
import os
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen


def get_extension(file_name: str) -> str:
    parts = file_name.lower().rsplit(".", 1)
    return parts[1] if len(parts) == 2 else ""


def clamp(value: float, low: int, high: int) -> int:
    return max(low, min(high, round(value)))


def get_supabase_storage_credentials() -> tuple[str, str]:
    supabase_url = (os.getenv("SUPABASE_URL") or os.getenv("VITE_SUPABASE_URL") or "").strip().rstrip("/")
    service_role_key = (os.getenv("SUPABASE_SERVICE_ROLE_KEY") or "").strip()
    return supabase_url, service_role_key


def build_storage_cache_key(entry: dict) -> str | None:
    bucket = entry.get("bucket")
    path = entry.get("path")
    if not isinstance(bucket, str) or not isinstance(path, str):
        return None

    identity = {
        "bucket": bucket,
        "lastModified": entry.get("lastModified") if isinstance(entry.get("lastModified"), int) else None,
        "path": path,
        "size": entry.get("size") if isinstance(entry.get("size"), int) else None,
    }
    raw_identity = json.dumps(identity, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    return hashlib.sha256(raw_identity.encode("utf-8")).hexdigest()


def get_cached_page_count(entry: dict) -> int | None:
    cache_key = build_storage_cache_key(entry)
    if not cache_key:
        return None

    supabase_url, service_role_key = get_supabase_storage_credentials()
    if not supabase_url or not service_role_key:
        return None

    request = Request(
        f"{supabase_url}/rest/v1/file_scan_cache?cache_key=eq.{quote(cache_key, safe='')}&select=scan_result",
        headers={
            "Authorization": f"Bearer {service_role_key}",
            "apikey": service_role_key,
        },
    )
    try:
        with urlopen(request, timeout=10) as response:
            raw_body = response.read()
    except (HTTPError, URLError, Exception):
        return None

    if not raw_body:
        return None

    try:
        payload = json.loads(raw_body.decode("utf-8"))
    except json.JSONDecodeError:
        return None

    rows = payload if isinstance(payload, list) else [payload]
    for row in rows:
        if not isinstance(row, dict):
            continue
        result = row.get("scan_result")
        if not isinstance(result, dict):
            continue
        page_count = result.get("pageCount")
        if isinstance(page_count, int) and page_count > 0:
            return page_count
    return None


def estimate_file_seconds(file_name: str, file_size: int | None, cached_page_count: int | None) -> int:
    if isinstance(cached_page_count, int) and cached_page_count > 0:
        return clamp(2 + cached_page_count * 0.45, 3, 14)

    ext = get_extension(file_name)
    size_mb = max(0.1, (file_size or 0) / (1024 * 1024))

    if ext in {"jpg", "jpeg", "png", "gif", "bmp", "webp", "avif", "svg"}:
        return clamp(2 + size_mb * 0.3, 2, 6)
    if ext == "pdf":
        return clamp(4 + size_mb * 0.9, 4, 20)
    if ext in {"doc", "docx"}:
        return clamp(8 + size_mb * 1.4, 8, 28)
    if ext in {"ppt", "pptx", "xls", "xlsx"}:
        return clamp(7 + size_mb * 1.1, 7, 24)
    return clamp(6 + size_mb, 6, 22)


def parse_eta_request(request: BaseHTTPRequestHandler) -> list[dict]:
    content_type = request.headers.get("content-type", "")
    if "application/json" not in content_type:
        raise ValueError("Expected application/json body.")

    content_length = int(request.headers.get("content-length", "0"))
    if content_length <= 0:
        raise ValueError("JSON body is empty.")

    body = request.rfile.read(content_length)
    if not body:
        raise ValueError("JSON body is empty.")

    try:
        payload = json.loads(body.decode("utf-8"))
    except json.JSONDecodeError as exc:
        raise ValueError("Invalid JSON body.") from exc

    stored_files = payload.get("storedFiles", [])
    if not isinstance(stored_files, list):
        raise ValueError("Expected 'storedFiles' to be an array.")

    files: list[dict] = []
    for entry in stored_files:
        if not isinstance(entry, dict):
            continue
        file_name = entry.get("name")
        if not isinstance(file_name, str) or not file_name.strip():
            continue
        files.append(entry)
    return files


class handler(BaseHTTPRequestHandler):
    def do_POST(self) -> None:
        try:
            files = parse_eta_request(self)
        except ValueError as exc:
            self.respond(400, {"error": str(exc)})
            return

        if not files:
            self.respond(200, {"estimatedSeconds": 10})
            return

        total = 0
        all_cached = True
        for entry in files:
            cached_pages = get_cached_page_count(entry)
            if cached_pages is None:
                all_cached = False
            size = entry.get("size")
            size_value = size if isinstance(size, int) else None
            total += estimate_file_seconds(entry.get("name", "upload"), size_value, cached_pages)

        estimate = clamp(total + 1, 3, 60)
        if all_cached:
            estimate = clamp(estimate, 3, 18)

        self.respond(200, {"estimatedSeconds": estimate})

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()

    def respond(self, status_code: int, payload: dict) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
