from __future__ import annotations

import io
import hashlib
import json
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import uuid
import zipfile
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from email.parser import BytesParser
from email.policy import default
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlencode
from urllib.request import Request, urlopen

try:
    import fitz
    FITZ_IMPORT_ERROR = None
except Exception as exc:
    fitz = None
    FITZ_IMPORT_ERROR = f"{type(exc).__name__}: {exc}"

try:
    import aspose.words as aw
    ASPOSE_IMPORT_ERROR = None
except Exception as exc:
    aw = None
    ASPOSE_IMPORT_ERROR = f"{type(exc).__name__}: {exc}"

try:
    from adobe.pdfservices.operation.auth.service_principal_credentials import (
        ServicePrincipalCredentials,
    )
    from adobe.pdfservices.operation.exception.exceptions import (
        SdkException,
        ServiceApiException,
        ServiceUsageException,
    )
    from adobe.pdfservices.operation.pdf_services import PDFServices
    from adobe.pdfservices.operation.pdf_services_media_type import PDFServicesMediaType
    from adobe.pdfservices.operation.pdfjobs.jobs.create_pdf_job import CreatePDFJob
    from adobe.pdfservices.operation.pdfjobs.result.create_pdf_result import CreatePDFResult

    ADOBE_SDK_IMPORT_ERROR = None
except Exception as exc:
    ServicePrincipalCredentials = None
    SdkException = None
    ServiceApiException = None
    ServiceUsageException = None
    PDFServices = None
    PDFServicesMediaType = None
    CreatePDFJob = None
    CreatePDFResult = None
    ADOBE_SDK_IMPORT_ERROR = f"{type(exc).__name__}: {exc}"


COMMON_IMAGE_EXTENSIONS = {"avif", "bmp", "gif", "jpeg", "jpg", "png", "svg", "webp"}
PDF_EXTENSIONS = {".pdf"}
WORD_EXTENSIONS = {".doc", ".docx"}
SUPPORTED_RENDERED_EXTENSIONS = PDF_EXTENSIONS | WORD_EXTENSIONS
DEFAULT_DPI = 96
DEFAULT_CHANNEL_DELTA = 15
DEFAULT_MIN_COLOR_RATIO = 0.0002
DEFAULT_MIN_COLOR_PIXELS = 100
ADOBE_TOKEN_URL = "https://pdf-services.adobe.io/token"
ADOBE_ASSETS_URL = "https://pdf-services.adobe.io/assets"
ADOBE_CREATE_PDF_URL = "https://pdf-services.adobe.io/operation/createpdf"
ADOBE_POLL_INTERVAL_SECONDS = 1.5
ADOBE_POLL_TIMEOUT_SECONDS = 45
WORD_MEDIA_TYPES = {
    ".doc": "application/msword",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}
ADOBE_SDK_WORD_MEDIA_TYPES = {
    ".doc": "DOC",
    ".docx": "DOCX",
}

WORD_TO_PDF_SCRIPT = r"""
param(
    [Parameter(Mandatory = $true)]
    [string]$InputPath,

    [Parameter(Mandatory = $true)]
    [string]$OutputPdf
)

$ErrorActionPreference = 'Stop'
$wdStatisticPages = 2
$wdExportFormatPDF = 17
$word = $null
$document = $null

try {
    $word = New-Object -ComObject Word.Application
    $word.Visible = $false
    $word.DisplayAlerts = 0

    $document = $word.Documents.Open($InputPath, $false, $true)
    $document.Repaginate()
    $pageCount = [int]$document.ComputeStatistics($wdStatisticPages)
    $document.ExportAsFixedFormat($OutputPdf, $wdExportFormatPDF)

    [pscustomobject]@{
        page_count = $pageCount
        pdf_path = $OutputPdf
    } | ConvertTo-Json -Compress
}
finally {
    if ($document -ne $null) {
        $document.Close($false) | Out-Null
        [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($document)
    }

    if ($word -ne $null) {
        $word.Quit()
        [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($word)
    }

    [GC]::Collect()
    [GC]::WaitForPendingFinalizers()
}
"""


@dataclass
class PageResult:
    page_number: int
    is_colored: bool
    color_pixel_ratio: float


@dataclass
class DocumentResult:
    file_path: str
    file_type: str
    engine: str
    page_count: int
    overall_is_colored: bool
    colored_pages: int
    monochrome_pages: int
    pages: list[PageResult]
    warnings: list[str]


@dataclass
class ScanInput:
    file_name: str
    data: bytes | None = None
    warning: str | None = None
    storage_bucket: str | None = None
    storage_path: str | None = None
    storage_size: int | None = None
    storage_last_modified: int | None = None


class AccurateWordScanError(RuntimeError):
    """Raised when a Word document cannot be scanned with an exact renderer."""


def debug_log(message: str) -> None:
    print(message, file=sys.stderr)


class handler(BaseHTTPRequestHandler):
    def do_POST(self) -> None:
        try:
            files = parse_request_files(self)
        except ValueError as error:
            debug_log(f"[scan_upload] request parse value error error={error!r}")
            self.respond(400, {"error": str(error)})
            return

        if not files:
            self.respond(400, {"error": "No files were uploaded for scanning."})
            return

        try:
            if len(files) == 1:
                file_results = [scan_scan_input(files[0])]
            else:
                worker_count = min(len(files), max(2, min((os.cpu_count() or 2) * 2, 6)))
                with ThreadPoolExecutor(max_workers=worker_count, thread_name_prefix="scan-upload") as executor:
                    file_results = list(executor.map(scan_scan_input, files))
        except AccurateWordScanError as error:
            self.respond(500, {"error": str(error)})
            return
        except Exception as error:
            self.respond(500, {"error": f"Unexpected scan failure: {error}"})
            return

        response = build_submission_result(file_results)
        self.respond(200, response)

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


def parse_request_files(request: BaseHTTPRequestHandler) -> list[ScanInput]:
    content_type = request.headers.get("content-type", "")
    if "application/json" in content_type:
        return parse_json_storage_files(request)

    return parse_multipart_files(request)


def parse_multipart_files(request: BaseHTTPRequestHandler) -> list[ScanInput]:
    content_type = request.headers.get("content-type", "")
    content_length = int(request.headers.get("content-length", "0"))
    if "multipart/form-data" not in content_type or content_length <= 0:
        raise ValueError("Expected a multipart form upload.")

    body = request.rfile.read(content_length)
    if not body:
        raise ValueError("Upload body is empty.")

    message = BytesParser(policy=default).parsebytes(
        f"Content-Type: {content_type}\r\nMIME-Version: 1.0\r\n\r\n".encode("utf-8") + body
    )

    files: list[ScanInput] = []
    for part in message.iter_parts():
        if part.get_param("name", header="content-disposition") != "files":
            continue

        file_name = part.get_filename() or "uploaded-file"
        data = part.get_payload(decode=True) or b""
        files.append(ScanInput(file_name=file_name, data=data))

    return files


def parse_json_storage_files(request: BaseHTTPRequestHandler) -> list[ScanInput]:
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

    raw_files = payload.get("storedFiles", [])
    if not isinstance(raw_files, list):
        raise ValueError("Expected 'storedFiles' to be an array.")
    debug_log(f"[scan_upload] storage scan request files={len(raw_files)}")

    files: list[ScanInput] = []
    for entry in raw_files:
        if not isinstance(entry, dict):
            continue

        file_name = entry.get("name")
        bucket = entry.get("bucket")
        path = entry.get("path")
        if not isinstance(file_name, str) or not isinstance(bucket, str) or not isinstance(path, str):
            continue

        storage_size = entry.get("size")
        storage_last_modified = entry.get("lastModified")
        files.append(
            ScanInput(
                file_name=file_name,
                storage_bucket=bucket,
                storage_path=path,
                storage_size=storage_size if isinstance(storage_size, int) else None,
                storage_last_modified=(
                    storage_last_modified if isinstance(storage_last_modified, int) else None
                ),
            )
        )

    return files


def scan_scan_input(file: ScanInput) -> dict:
    cached_result = None
    if is_storage_backed_input(file):
        cached_result = load_storage_scan_cache(file)
        if cached_result is not None:
            return merge_result_warning(cached_result, file.warning)

    data = file.data
    if data is None and is_storage_backed_input(file):
        try:
            data = download_supabase_storage_file(file.storage_bucket or "", file.storage_path or "")
        except RuntimeError as exc:
            debug_log(
                "[scan_upload] storage-backed file will use manual review "
                f"file={file.file_name!r} error={exc!r}"
            )
            return create_manual_review_result(
                file.file_name,
                file.warning or str(exc),
            )

    if data is None:
        return create_manual_review_result(
            file.file_name,
            file.warning or "The file could not be downloaded from storage for scanning.",
        )

    result = scan_file(file.file_name, data)
    if is_storage_backed_input(file):
        store_storage_scan_cache(file, result)
    if file.warning:
        result = merge_result_warning(result, file.warning)
    return result


def download_supabase_storage_file(bucket: str, path: str) -> bytes:
    supabase_url, service_role_key = get_supabase_storage_credentials()
    debug_log(
        "[scan_upload] storage download start "
        f"bucket={bucket!r} path={path!r} has_url={bool(supabase_url)} has_service_role={bool(service_role_key)}"
    )
    if not supabase_url or not service_role_key:
        raise RuntimeError(
            "Storage-based scanning requires SUPABASE_URL (or VITE_SUPABASE_URL) and "
            "SUPABASE_SERVICE_ROLE_KEY to be configured on the server."
        )

    object_path = quote(f"{bucket}/{path}", safe="/")
    request = Request(
        f"{supabase_url}/storage/v1/object/{object_path}",
        headers={
            "Authorization": f"Bearer {service_role_key}",
            "apikey": service_role_key,
        },
    )

    try:
        with urlopen(request, timeout=30) as response:
            payload = response.read()
            debug_log(
                "[scan_upload] storage download success "
                f"bucket={bucket!r} path={path!r} bytes={len(payload)}"
            )
            return payload
    except HTTPError as exc:
        debug_log(
            "[scan_upload] storage download http error "
            f"bucket={bucket!r} path={path!r} status={exc.code} error={exc!r}"
        )
        raise RuntimeError(
            f"Unable to download {Path(path).name} from storage for scanning ({exc.code})."
        ) from exc
    except URLError as exc:
        debug_log(
            "[scan_upload] storage download url error "
            f"bucket={bucket!r} path={path!r} error={exc!r}"
        )
        raise RuntimeError(f"Unable to reach Supabase storage for scanning: {exc.reason}") from exc
    except Exception as exc:
        debug_log(
            "[scan_upload] storage download unexpected error "
            f"bucket={bucket!r} path={path!r} error={exc!r}"
        )
        raise RuntimeError(
            f"Unexpected storage download failure for {Path(path).name}: {exc}"
        ) from exc


def get_supabase_storage_credentials() -> tuple[str, str]:
    supabase_url = (os.getenv("SUPABASE_URL") or os.getenv("VITE_SUPABASE_URL") or "").strip().rstrip("/")
    service_role_key = (os.getenv("SUPABASE_SERVICE_ROLE_KEY") or "").strip()
    return supabase_url, service_role_key


def is_storage_backed_input(file: ScanInput) -> bool:
    return bool(file.storage_bucket and file.storage_path)


def build_storage_cache_key(file: ScanInput) -> str | None:
    if not is_storage_backed_input(file):
        return None

    identity = {
        "bucket": file.storage_bucket,
        "lastModified": file.storage_last_modified,
        "path": file.storage_path,
        "size": file.storage_size,
    }
    raw_identity = json.dumps(identity, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    return hashlib.sha256(raw_identity.encode("utf-8")).hexdigest()


def load_storage_scan_cache(file: ScanInput) -> dict | None:
    cache_key = build_storage_cache_key(file)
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
        with urlopen(request, timeout=20) as response:
            raw_body = response.read()
    except HTTPError as exc:
        if exc.code == 404:
            return None
        debug_log(
            "[scan_upload] storage scan cache lookup http error "
            f"file={file.file_name!r} status={exc.code} error={exc!r}"
        )
        return None
    except URLError as exc:
        debug_log(
            "[scan_upload] storage scan cache lookup url error "
            f"file={file.file_name!r} error={exc!r}"
        )
        return None
    except Exception as exc:
        debug_log(
            "[scan_upload] storage scan cache lookup unexpected error "
            f"file={file.file_name!r} error={exc!r}"
        )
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
        scan_result = row.get("scan_result")
        if isinstance(scan_result, dict):
            debug_log(f"[scan_upload] storage scan cache hit file={file.file_name!r}")
            return scan_result
    return None


def store_storage_scan_cache(file: ScanInput, result: dict) -> None:
    if not is_cacheable_scan_result(result):
        return

    cache_key = build_storage_cache_key(file)
    if not cache_key:
        return

    supabase_url, service_role_key = get_supabase_storage_credentials()
    if not supabase_url or not service_role_key:
        return

    payload = {
        "cache_key": cache_key,
        "storage_bucket": file.storage_bucket,
        "storage_path": file.storage_path,
        "file_name": file.file_name,
        "file_size": file.storage_size,
        "last_modified": file.storage_last_modified,
        "scan_result": result,
    }
    request = Request(
        f"{supabase_url}/rest/v1/file_scan_cache?on_conflict=cache_key",
        data=json.dumps([payload]).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {service_role_key}",
            "apikey": service_role_key,
            "Content-Type": "application/json",
            "Prefer": "resolution=merge-duplicates,return=minimal",
        },
        method="POST",
    )

    try:
        with urlopen(request, timeout=20) as response:
            response.read()
        debug_log(f"[scan_upload] storage scan cache stored file={file.file_name!r}")
    except Exception as exc:
        debug_log(
            "[scan_upload] storage scan cache write failed "
            f"file={file.file_name!r} error={exc!r}"
        )


def is_cacheable_scan_result(result: dict) -> bool:
    return (
        result.get("colorStatus") != "unavailable"
        and result.get("pageCountStatus") != "unavailable"
    )


def merge_result_warning(result: dict, warning: str | None) -> dict:
    if not warning:
        return result

    merged = dict(result)
    warnings = list(merged.get("warnings", []))
    warnings.append(warning)
    merged["warnings"] = warnings
    return merged


def build_submission_result(file_results: list[dict]) -> dict:
    manual_page_files = [
        result["fileName"]
        for result in file_results
        if result.get("pageCountStatus") != "ready" or not isinstance(result.get("pageCount"), int)
    ]
    manual_color_files = [
        result["fileName"] for result in file_results if result.get("colorStatus") != "ready"
    ]
    has_confirmed_color = any(
        result.get("colorStatus") == "ready" and result.get("colorModeCode") == "colored"
        for result in file_results
    )
    has_known_color_for_all = bool(file_results) and all(
        result.get("colorStatus") == "ready" and result.get("colorModeCode") != "unknown"
        for result in file_results
    )
    page_count = (
        sum(int(result["pageCount"]) for result in file_results) if not manual_page_files else None
    )

    return {
        "colorModeCode": "colored" if has_confirmed_color else "bw" if has_known_color_for_all else "unknown",
        "colorStatus": "unavailable"
        if not file_results
        else "needs_review"
        if manual_color_files
        else "ready",
        "fileResults": file_results,
        "manualColorFiles": manual_color_files,
        "manualPageFiles": manual_page_files,
        "pageCount": page_count,
        "pageCountStatus": "unavailable"
        if not file_results
        else "needs_review"
        if manual_page_files
        else "ready",
    }


def scan_file(file_name: str, data: bytes) -> dict:
    extension = get_extension(file_name)

    if extension == "pdf":
        try:
            return scan_pdf(file_name, data)
        except Exception:
            return create_manual_review_result(file_name)

    if extension == "doc":
        return scan_doc(file_name, data)

    if extension == "docx":
        return scan_docx(file_name, data)

    try:
        if extension == "pptx":
            return scan_pptx(file_name, data)

        if extension in COMMON_IMAGE_EXTENSIONS:
            return {
                "colorModeCode": "unknown",
                "colorStatus": "needs_review",
                "fileName": file_name,
                "pageCount": 1,
                "pageCountStatus": "ready",
            }
    except Exception:
        return create_manual_review_result(file_name)

    return create_manual_review_result(file_name)


def create_manual_review_result(file_name: str, warning: str | None = None) -> dict:
    result = {
        "colorModeCode": "unknown",
        "colorStatus": "unavailable",
        "fileName": file_name,
        "pageCountStatus": "unavailable",
    }
    if warning:
        result["warnings"] = [warning]
    return result


def scan_pdf(file_name: str, data: bytes) -> dict:
    source = data.decode("latin1", errors="ignore").replace("\x00", "")
    page_count = count_pdf_pages(source)
    color_mode = detect_pdf_color_mode(source)

    if isinstance(page_count, int) and color_mode in {"colored", "bw"}:
        return {
            "colorModeCode": color_mode,
            "colorStatus": "ready",
            "fileName": file_name,
            "pageCount": page_count,
            "pageCountStatus": "ready",
        }

    if fitz is not None:
        try:
            result = analyze_pdf_bytes(
                data,
                original_name=file_name,
                file_type="pdf",
                expected_page_count=None,
            )
            return build_result_payload(file_name, result)
        except Exception as exc:
            debug_log(f"[scan_upload] PDF exact scan fallback failed file={file_name!r} error={exc!r}")

    return {
        "colorModeCode": color_mode,
        "colorStatus": "needs_review" if color_mode == "unknown" else "ready",
        "fileName": file_name,
        "pageCount": page_count,
        "pageCountStatus": "ready" if isinstance(page_count, int) else "needs_review",
    }


def scan_doc(file_name: str, data: bytes) -> dict:
    try:
        result = scan_word_document(
            file_name,
            data,
            allow_local_renderer=not bool(os.getenv("VERCEL")),
        )
    except Exception as exc:
        return create_manual_review_result(
            file_name,
            build_word_scan_error_message(file_name, exc),
        )

    return build_result_payload(file_name, result)


def scan_docx(file_name: str, data: bytes) -> dict:
    debug_log(
        f"[scan_upload] DOCX scan start file={file_name!r} size={len(data)} aw={aw is not None} fitz={fitz is not None}"
    )

    if os.getenv("VERCEL"):
        try:
            heuristic_result = scan_docx_heuristic(file_name, data)
            warnings = list(heuristic_result.get("warnings", []))
            warnings.append(
                "DOCX files on Vercel start with a fast structure-based estimate. Upload a PDF for the most accurate automatic page counting."
            )
            heuristic_result["warnings"] = warnings
            needs_exact_scan = (
                heuristic_result.get("colorModeCode") == "unknown"
                or not isinstance(heuristic_result.get("pageCount"), int)
            )
            if has_adobe_pdf_services_credentials() and needs_exact_scan:
                try:
                    result = scan_word_document(file_name, data, allow_local_renderer=False)
                    payload = build_result_payload(file_name, result)
                    debug_log(
                        f"[scan_upload] DOCX Adobe conversion used on Vercel after heuristic fallback file={file_name!r} pages={payload.get('pageCount')}"
                    )
                    return payload
                except Exception as exc:
                    debug_log(
                        f"[scan_upload] DOCX Adobe/Vercel render failed file={file_name!r} error={exc!r}"
                    )

            debug_log(
                f"[scan_upload] DOCX heuristic used on Vercel file={file_name!r} pages={heuristic_result.get('pageCount')}"
            )
            return heuristic_result
        except Exception as exc:
            debug_log(f"[scan_upload] DOCX heuristic failed on Vercel file={file_name!r} error={exc!r}")
            fallback_error: Exception | None = None
            if has_adobe_pdf_services_credentials():
                try:
                    result = scan_word_document(file_name, data, allow_local_renderer=False)
                    payload = build_result_payload(file_name, result)
                    debug_log(
                        f"[scan_upload] DOCX Adobe conversion used on Vercel after heuristic failure file={file_name!r} pages={payload.get('pageCount')}"
                    )
                    return payload
                except Exception as adobe_exc:
                    fallback_error = adobe_exc
                    debug_log(
                        f"[scan_upload] DOCX Adobe/Vercel fallback failed file={file_name!r} error={adobe_exc!r}"
                    )
            return create_manual_review_result(
                file_name,
                build_word_scan_error_message(
                    file_name,
                    f"{exc}" if fallback_error is None else f"{exc} Adobe fallback failed: {fallback_error}",
                ),
            )

    renderer_error: str | None = None

    if fitz is not None:
        try:
            result = scan_word_document(file_name, data)
            payload = build_result_payload(file_name, result)
            debug_log(
                f"[scan_upload] DOCX rendered successfully file={file_name!r} pages={payload.get('pageCount')}"
            )
            return payload
        except Exception as exc:
            renderer_error = build_word_scan_error_message(file_name, exc)
            debug_log(f"[scan_upload] DOCX renderer failed file={file_name!r} error={exc!r}")
    else:
        renderer_error = build_word_scan_error_message(file_name, FITZ_IMPORT_ERROR)
        debug_log(
            f"[scan_upload] DOCX renderer unavailable file={file_name!r} fitz_error={FITZ_IMPORT_ERROR!r}"
        )

    try:
        heuristic_result = scan_docx_heuristic(file_name, data)
        warnings = list(heuristic_result.get("warnings", []))
        if renderer_error:
            warnings.append(renderer_error)
        if warnings:
            heuristic_result["warnings"] = warnings
        debug_log(
            f"[scan_upload] DOCX heuristic fallback used file={file_name!r} pages={heuristic_result.get('pageCount')}"
        )
        return heuristic_result
    except Exception as exc:
        debug_log(f"[scan_upload] DOCX heuristic failed file={file_name!r} error={exc!r}")
        return create_manual_review_result(
            file_name,
            build_word_scan_error_message(file_name, exc if renderer_error is None else f"{renderer_error} Heuristic fallback failed: {exc}"),
        )


def scan_word_document(
    file_name: str,
    data: bytes,
    *,
    allow_local_renderer: bool = True,
) -> DocumentResult:
    suffix = Path(file_name).suffix.lower()
    if suffix not in WORD_EXTENSIONS:
        raise ValueError(f"Unsupported Word file type: {suffix}")

    if has_adobe_pdf_services_credentials():
        try:
            pdf_bytes = convert_word_bytes_to_pdf_with_adobe(file_name, data, suffix)
            result = analyze_pdf_bytes(
                pdf_bytes,
                original_name=file_name,
                file_type="word",
                expected_page_count=None,
            )
            result.engine = "adobe-pdf-services + pymupdf"
            return result
        except Exception as exc:
            debug_log(f"[scan_upload] Adobe conversion failed file={file_name!r} error={exc!r}")
            if not allow_local_renderer:
                raise

    if not allow_local_renderer:
        raise RuntimeError(
            "Adobe PDF Services is not configured or failed, and local Word rendering is disabled in this environment."
        )

    temp_dir = create_scan_temp_dir()
    try:
        source_path = temp_dir / ensure_file_name(file_name, suffix)
        temp_base = temp_dir / "scan"
        source_path.write_bytes(data)
        page_count, pdf_path = convert_word_to_pdf(source_path, temp_base)
        result = analyze_pdf_path(
            pdf_path,
            original_name=file_name,
            file_type="word",
            expected_page_count=page_count,
        )
        result.engine = "aspose.words + pymupdf" if aw is not None else "microsoft-word + pymupdf"
        return result
    finally:
        try:
            shutil.rmtree(temp_dir)
        except FileNotFoundError:
            pass
        except PermissionError:
            pass


def has_adobe_pdf_services_credentials() -> bool:
    return bool(
        (os.getenv("PDF_SERVICES_CLIENT_ID") or "").strip()
        and (os.getenv("PDF_SERVICES_CLIENT_SECRET") or "").strip()
    )


def has_adobe_pdf_services_sdk() -> bool:
    return all(
        dependency is not None
        for dependency in (
            ServicePrincipalCredentials,
            PDFServices,
            PDFServicesMediaType,
            CreatePDFJob,
            CreatePDFResult,
        )
    )


def convert_word_bytes_to_pdf_with_adobe(file_name: str, data: bytes, suffix: str) -> bytes:
    client_id = (os.getenv("PDF_SERVICES_CLIENT_ID") or "").strip()
    client_secret = (os.getenv("PDF_SERVICES_CLIENT_SECRET") or "").strip()
    if not client_id or not client_secret:
        raise RuntimeError("Adobe credentials missing/invalid.")

    sdk_error: RuntimeError | None = None
    if has_adobe_pdf_services_sdk():
        try:
            return convert_word_bytes_to_pdf_with_adobe_sdk(
                file_name,
                data,
                suffix,
                client_id=client_id,
                client_secret=client_secret,
            )
        except Exception as exc:
            sdk_error = RuntimeError(f"Adobe SDK conversion failed: {exc}")
            debug_log(f"[scan_upload] Adobe SDK conversion failed file={file_name!r} error={exc!r}")
    elif ADOBE_SDK_IMPORT_ERROR:
        debug_log(
            "[scan_upload] Adobe SDK unavailable "
            f"file={file_name!r} import_error={ADOBE_SDK_IMPORT_ERROR!r}"
        )

    rest_error: RuntimeError | None = None
    try:
        return convert_word_bytes_to_pdf_with_adobe_rest(data, suffix, client_id, client_secret)
    except Exception as exc:
        rest_error = RuntimeError(str(exc))
        debug_log(f"[scan_upload] Adobe REST conversion failed file={file_name!r} error={exc!r}")

    if sdk_error is not None and rest_error is not None:
        raise RuntimeError(f"{sdk_error} {rest_error}") from rest_error
    if sdk_error is not None:
        raise sdk_error
    if rest_error is not None:
        raise rest_error

    raise RuntimeError("Adobe PDF conversion failed without returning a result.")


def convert_word_bytes_to_pdf_with_adobe_sdk(
    file_name: str,
    data: bytes,
    suffix: str,
    *,
    client_id: str,
    client_secret: str,
) -> bytes:
    if not has_adobe_pdf_services_sdk():
        raise RuntimeError(
            "Adobe Python SDK is not available in this environment."
            + (f" Import error: {ADOBE_SDK_IMPORT_ERROR}" if ADOBE_SDK_IMPORT_ERROR else "")
        )

    media_type_name = ADOBE_SDK_WORD_MEDIA_TYPES.get(suffix)
    media_type = getattr(PDFServicesMediaType, media_type_name, None) if media_type_name else None
    if media_type is None:
        raise RuntimeError(f"Adobe PDF Services SDK does not support {suffix} for this conversion path.")

    credentials = ServicePrincipalCredentials(
        client_id=client_id,
        client_secret=client_secret,
    )
    pdf_services = PDFServices(credentials=credentials)

    try:
        input_asset = pdf_services.upload(input_stream=data, mime_type=media_type)
        create_pdf_job = CreatePDFJob(input_asset)
        location = pdf_services.submit(create_pdf_job)
        pdf_services_response = pdf_services.get_job_result(location, CreatePDFResult)
        result_asset = pdf_services_response.get_result().get_asset()
        stream_asset = pdf_services.get_content(result_asset)
        pdf_bytes = stream_asset.get_input_stream()
    except (ServiceApiException, ServiceUsageException, SdkException) as exc:
        raise RuntimeError(str(exc)) from exc
    except Exception as exc:
        raise RuntimeError(f"Unexpected Adobe SDK error: {exc}") from exc

    if not isinstance(pdf_bytes, (bytes, bytearray)) or not pdf_bytes:
        raise RuntimeError("Adobe PDF Services SDK returned an empty PDF stream.")

    debug_log(
        "[scan_upload] Adobe SDK conversion succeeded "
        f"file={file_name!r} suffix={suffix!r} bytes={len(pdf_bytes)}"
    )
    return bytes(pdf_bytes)


def convert_word_bytes_to_pdf_with_adobe_rest(
    data: bytes,
    suffix: str,
    client_id: str,
    client_secret: str,
) -> bytes:
    media_type = WORD_MEDIA_TYPES.get(suffix)
    if not media_type:
        raise RuntimeError(f"Adobe PDF Services does not support {suffix} for this conversion path.")

    try:
        token = get_adobe_access_token(client_id, client_secret)
    except Exception as exc:
        raise RuntimeError(f"Adobe token request failed: {exc}") from exc

    try:
        upload_uri, asset_id = create_adobe_asset(token, client_id, media_type)
        upload_adobe_asset(upload_uri, media_type, data)
    except Exception as exc:
        raise RuntimeError(f"Adobe asset upload failed: {exc}") from exc

    try:
        polling_url = submit_adobe_create_pdf_job(token, client_id, asset_id)
        download_uri = wait_for_adobe_job_completion(token, client_id, polling_url)
    except Exception as exc:
        raise RuntimeError(f"Adobe createpdf job failed: {exc}") from exc

    return download_adobe_asset(download_uri)


def get_adobe_access_token(client_id: str, client_secret: str) -> str:
    request = Request(
        ADOBE_TOKEN_URL,
        data=urlencode({
            "client_id": client_id,
            "client_secret": client_secret,
        }).encode("utf-8"),
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        method="POST",
    )
    payload, _ = read_json_http_response(request)
    access_token = payload.get("access_token")
    if not isinstance(access_token, str) or not access_token:
        raise RuntimeError("Adobe PDF Services did not return an access token.")
    return access_token


def create_adobe_asset(token: str, client_id: str, media_type: str) -> tuple[str, str]:
    request = Request(
        ADOBE_ASSETS_URL,
        data=json.dumps({"mediaType": media_type}).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "X-API-Key": client_id,
        },
        method="POST",
    )
    payload, _ = read_json_http_response(request)
    upload_uri = payload.get("uploadUri")
    asset_id = payload.get("assetID")
    if not isinstance(upload_uri, str) or not isinstance(asset_id, str):
        raise RuntimeError("Adobe PDF Services did not return upload details for the asset.")
    return upload_uri, asset_id


def upload_adobe_asset(upload_uri: str, media_type: str, data: bytes) -> None:
    request = Request(
        upload_uri,
        data=data,
        headers={"Content-Type": media_type},
        method="PUT",
    )
    with urlopen(request, timeout=60) as response:
        response.read()


def submit_adobe_create_pdf_job(token: str, client_id: str, asset_id: str) -> str:
    request = Request(
        ADOBE_CREATE_PDF_URL,
        data=json.dumps({"assetID": asset_id}).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "x-api-key": client_id,
        },
        method="POST",
    )
    _, headers = read_json_http_response(request, allow_empty_body=True)
    location = headers.get("location")
    if not location:
        raise RuntimeError("Adobe PDF Services did not return a polling location for the job.")
    return location


def wait_for_adobe_job_completion(token: str, client_id: str, polling_url: str) -> str:
    deadline = time.time() + ADOBE_POLL_TIMEOUT_SECONDS

    while time.time() < deadline:
        request = Request(
            polling_url,
            headers={
                "Authorization": f"Bearer {token}",
                "x-api-key": client_id,
            },
            method="GET",
        )
        payload, _ = read_json_http_response(request)
        status = str(payload.get("status", "")).lower()

        if status == "done":
            asset = payload.get("asset")
            asset_record = asset if isinstance(asset, dict) else {}
            result = payload.get("result")
            result_record = result if isinstance(result, dict) else {}
            result_asset = result_record.get("asset")
            result_asset_record = result_asset if isinstance(result_asset, dict) else {}
            download_uri = (
                payload.get("downloadUri")
                or payload.get("dowloadUri")
                or asset_record.get("downloadUri")
                or asset_record.get("downloadURI")
                or result_asset_record.get("downloadUri")
                or result_asset_record.get("downloadURI")
            )
            if isinstance(download_uri, str) and download_uri:
                return download_uri
            raise RuntimeError(
                "Adobe PDF Services completed the job but did not return a download URL. "
                f"Response keys: {sorted(payload.keys())}"
            )

        if status == "failed":
            raise RuntimeError(f"Adobe PDF Services failed to convert the document: {payload}")

        time.sleep(ADOBE_POLL_INTERVAL_SECONDS)

    raise RuntimeError("Adobe PDF Services timed out while converting the document.")


def download_adobe_asset(download_uri: str) -> bytes:
    request = Request(download_uri, method="GET")
    with urlopen(request, timeout=60) as response:
        return response.read()


def read_json_http_response(request: Request, allow_empty_body: bool = False) -> tuple[dict, object]:
    try:
        with urlopen(request, timeout=60) as response:
            raw_body = response.read()
            if not raw_body:
                if allow_empty_body:
                    return {}, response.headers
                raise RuntimeError("The remote service returned an empty response body.")

            payload = json.loads(raw_body.decode("utf-8"))
            return payload, response.headers
    except HTTPError as exc:
        error_body = exc.read().decode("utf-8", errors="ignore").strip()
        raise RuntimeError(
            f"Adobe PDF Services request failed ({exc.code}): {error_body or exc.reason}"
        ) from exc


def create_scan_temp_dir() -> Path:
    if os.getenv("VERCEL"):
        temp_root = Path(tempfile.gettempdir())
    else:
        temp_root = Path.cwd()

    temp_dir = temp_root / f"page-scan-{uuid.uuid4().hex}"
    temp_dir.mkdir(parents=True, exist_ok=False)
    return temp_dir


def build_result_payload(file_name: str, result: DocumentResult) -> dict:
    return {
        "colorModeCode": "colored" if result.overall_is_colored else "bw",
        "colorStatus": "ready",
        "engine": result.engine,
        "fileName": file_name,
        "pageCount": result.page_count,
        "pageCountStatus": "ready",
        "warnings": result.warnings,
    }


def build_word_scan_error_message(file_name: str, error: object) -> str:
    details = str(error).strip() if error else ""
    import_detail = f"Aspose import error: {ASPOSE_IMPORT_ERROR}" if ASPOSE_IMPORT_ERROR else ""

    message_parts = [
        f"Accurate Word scanning could not be completed for '{file_name}'.",
        "The server needs a real Word rendering engine for DOC and DOCX files.",
    ]

    if aw is None:
        message_parts.append(
            "On Vercel, make sure Aspose.Words installs and loads successfully because Microsoft Word automation is not available there."
        )

    if import_detail:
        message_parts.append(import_detail)

    if details:
        message_parts.append(f"Details: {details}")

    return " ".join(message_parts)


def ensure_file_name(file_name: str, suffix: str) -> str:
    candidate = Path(file_name or f"uploaded{suffix}").name or f"uploaded{suffix}"
    if Path(candidate).suffix.lower() != suffix:
        candidate = f"{Path(candidate).stem or 'uploaded'}{suffix}"
    return candidate


def find_powershell() -> str:
    for candidate in ("powershell.exe", "pwsh.exe", "powershell", "pwsh"):
        executable = shutil.which(candidate)
        if executable:
            return executable
    raise RuntimeError("PowerShell was not found. Word file scanning requires PowerShell on Windows.")


def convert_word_to_pdf(source_path: Path, temp_base: Path) -> tuple[int, Path]:
    if aw is not None:
        return convert_word_to_pdf_with_aspose(source_path, temp_base)
    return convert_word_to_pdf_with_word_automation(source_path, temp_base)


def convert_word_to_pdf_with_aspose(source_path: Path, temp_base: Path) -> tuple[int, Path]:
    output_pdf = temp_base.with_suffix(".export.pdf")
    document = aw.Document(str(source_path))
    page_count = int(document.page_count)
    document.save(str(output_pdf), aw.SaveFormat.PDF)
    return page_count, output_pdf


def convert_word_to_pdf_with_word_automation(source_path: Path, temp_base: Path) -> tuple[int, Path]:
    powershell = find_powershell()
    script_path = temp_base.with_suffix(".ps1")
    output_pdf = temp_base.with_suffix(".export.pdf")
    script_path.write_text(WORD_TO_PDF_SCRIPT, encoding="utf-8")

    command = [
        powershell,
        "-NoProfile",
        "-ExecutionPolicy",
        "Bypass",
        "-File",
        str(script_path),
        "-InputPath",
        str(source_path),
        "-OutputPdf",
        str(output_pdf),
    ]
    result = subprocess.run(command, capture_output=True, text=True)

    if result.returncode != 0:
        stderr = result.stderr.strip() or "Unknown Word automation error."
        raise RuntimeError(
            "Accurate Word scanning needs a document rendering engine. "
            "This scanner first tries Aspose.Words if it is installed, then falls back to "
            "Microsoft Word automation. The Microsoft Word path was not available here.\n"
            "On Linux or serverless deployments, install Aspose.Words so Word files can be "
            "rendered without Microsoft Word.\n"
            f"{stderr}"
        )

    stdout_lines = [line.strip() for line in result.stdout.splitlines() if line.strip()]
    if not stdout_lines:
        raise RuntimeError("Word conversion finished without returning page information.")

    try:
        payload = json.loads(stdout_lines[-1])
    except json.JSONDecodeError as exc:
        raise RuntimeError(f"Failed to parse Word conversion output: {stdout_lines[-1]}") from exc

    page_count = int(payload["page_count"])
    pdf_path = Path(payload["pdf_path"])
    if not pdf_path.exists():
        raise RuntimeError("Word conversion reported success, but the exported PDF was not created.")
    return page_count, pdf_path


def analyze_pdf_path(
    pdf_path: Path,
    *,
    original_name: str,
    file_type: str,
    expected_page_count: int | None,
) -> DocumentResult:
    with fitz.open(pdf_path) as document:
        return analyze_pdf_document(
            document,
            original_name=original_name,
            file_type=file_type,
            expected_page_count=expected_page_count,
        )


def analyze_pdf_bytes(
    data: bytes,
    *,
    original_name: str,
    file_type: str,
    expected_page_count: int | None,
) -> DocumentResult:
    with fitz.open(stream=data, filetype="pdf") as document:
        return analyze_pdf_document(
            document,
            original_name=original_name,
            file_type=file_type,
            expected_page_count=expected_page_count,
        )


def analyze_pdf_document(
    document: fitz.Document,
    *,
    original_name: str,
    file_type: str,
    expected_page_count: int | None,
) -> DocumentResult:
    warnings: list[str] = []
    pages: list[PageResult] = []
    rendered_page_count = document.page_count
    reported_page_count = expected_page_count or rendered_page_count

    if expected_page_count is not None and expected_page_count != rendered_page_count:
        warnings.append(
            "Word reported "
            f"{expected_page_count} page(s), but the exported PDF contains {rendered_page_count} page(s)."
        )

    for index in range(rendered_page_count):
        is_colored, ratio = page_contains_color(
            document.load_page(index),
            dpi=DEFAULT_DPI,
            channel_delta=DEFAULT_CHANNEL_DELTA,
            min_color_ratio=DEFAULT_MIN_COLOR_RATIO,
            min_color_pixels=DEFAULT_MIN_COLOR_PIXELS,
        )
        pages.append(
            PageResult(
                page_number=index + 1,
                is_colored=is_colored,
                color_pixel_ratio=round(ratio, 6),
            )
        )

    colored_pages = sum(1 for page in pages if page.is_colored)
    return DocumentResult(
        file_path=original_name,
        file_type=file_type,
        engine="pymupdf",
        page_count=reported_page_count,
        overall_is_colored=colored_pages > 0,
        colored_pages=colored_pages,
        monochrome_pages=len(pages) - colored_pages,
        pages=pages,
        warnings=warnings,
    )


def page_contains_color(
    page: fitz.Page,
    *,
    dpi: int,
    channel_delta: int,
    min_color_ratio: float,
    min_color_pixels: int,
) -> tuple[bool, float]:
    pixmap = page.get_pixmap(colorspace=fitz.csRGB, alpha=False, dpi=dpi)
    samples = memoryview(pixmap.samples)
    total_pixels = pixmap.width * pixmap.height
    required_pixels = max(min_color_pixels, int(total_pixels * min_color_ratio))
    colored_pixels = 0

    for offset in range(0, len(samples), 3):
        red = samples[offset]
        green = samples[offset + 1]
        blue = samples[offset + 2]
        if max(red, green, blue) - min(red, green, blue) >= channel_delta:
            colored_pixels += 1
            if colored_pixels >= required_pixels:
                return True, colored_pixels / total_pixels

    return colored_pixels >= required_pixels, colored_pixels / total_pixels


def scan_docx_heuristic(file_name: str, data: bytes) -> dict:
    archive = zipfile.ZipFile(io.BytesIO(data))
    app_xml = read_zip_text(archive, "docProps/app.xml")
    document_xml = read_zip_text(archive, "word/document.xml")
    page_count = estimate_docx_page_count(app_xml, document_xml)
    color_mode = detect_docx_color_mode(archive, document_xml)

    return {
        "colorModeCode": color_mode,
        "colorStatus": "needs_review",
        "fileName": file_name,
        "pageCount": page_count if isinstance(page_count, int) else None,
        "pageCountStatus": "needs_review",
    }


def scan_pptx(file_name: str, data: bytes) -> dict:
    archive = zipfile.ZipFile(io.BytesIO(data))
    app_xml = read_zip_text(archive, "docProps/app.xml")
    metadata_slide_count = extract_count(app_xml, r"<Slides>(\d+)</Slides>")
    fallback_slide_count = count_matching_entries(archive, r"^ppt/slides/slide\d+\.xml$")
    page_count = metadata_slide_count or fallback_slide_count or None

    return {
        "colorModeCode": "unknown",
        "colorStatus": "unavailable",
        "fileName": file_name,
        "pageCount": page_count,
        "pageCountStatus": "ready" if isinstance(page_count, int) else "needs_review",
    }


def read_zip_text(archive: zipfile.ZipFile, path: str) -> str | None:
    try:
        with archive.open(path) as file:
            return file.read().decode("utf-8", errors="ignore")
    except KeyError:
        return None


def count_matching_entries(archive: zipfile.ZipFile, pattern: str) -> int | None:
    matcher = re.compile(pattern, re.IGNORECASE)
    matches = [name for name in archive.namelist() if matcher.match(name)]
    return len(matches) if matches else None


def extract_count(source: str | None, pattern: str) -> int | None:
    if not source:
        return None

    match = re.search(pattern, source, re.IGNORECASE)
    if not match:
        return None

    value = int(match.group(1))
    return value if value > 0 else None


def derive_docx_page_count(source: str | None) -> int | None:
    if not source:
        return None

    rendered_breaks = len(re.findall(r"<w:lastRenderedPageBreak\b", source, re.IGNORECASE))
    if rendered_breaks > 0:
        return rendered_breaks + 1

    manual_breaks = len(
        re.findall(r"<w:br\b[^>]*w:type=\"page\"[^>]*/?>", source, re.IGNORECASE)
    ) + len(re.findall(r"<w:pageBreakBefore\b", source, re.IGNORECASE))

    return manual_breaks + 1 if manual_breaks > 0 else None


def estimate_docx_page_count(app_xml: str | None, document_xml: str | None) -> int:
    metadata_page_count = extract_count(app_xml, r"<Pages>(\d+)</Pages>")
    if isinstance(metadata_page_count, int):
        return metadata_page_count

    derived_page_count = derive_docx_page_count(document_xml)
    if isinstance(derived_page_count, int):
        return derived_page_count

    lines = extract_count(app_xml, r"<Lines>(\d+)</Lines>")
    words = extract_count(app_xml, r"<Words>(\d+)</Words>")
    paragraphs = extract_count(app_xml, r"<Paragraphs>(\d+)</Paragraphs>")
    source = document_xml or ""
    table_count = len(re.findall(r"<w:tbl\b", source, re.IGNORECASE))
    drawing_count = len(re.findall(r"<(?:w:drawing|w:pict)\b", source, re.IGNORECASE))
    paragraph_tags = len(re.findall(r"<w:p\b", source, re.IGNORECASE))

    if isinstance(lines, int):
        return max(1, math.ceil((lines + table_count * 8 + drawing_count * 14) / 44))

    if isinstance(words, int):
        return max(1, math.ceil((words + table_count * 140 + drawing_count * 220) / 520))

    if isinstance(paragraphs, int):
        return max(1, math.ceil((paragraphs + table_count * 6 + drawing_count * 10) / 28))

    if paragraph_tags > 0:
        return max(1, math.ceil((paragraph_tags + table_count * 6 + drawing_count * 10) / 30))

    return 1


def detect_docx_color_mode(archive: zipfile.ZipFile, document_xml: str | None) -> str:
    source = document_xml or ""
    if not source:
        return "unknown"

    has_ambiguous_text_color = has_non_black_hex_color(source) or has_docx_named_highlight(source)
    media_files = [name for name in archive.namelist() if name.lower().startswith("word/media/")]

    if not media_files:
        return "unknown" if has_ambiguous_text_color or has_unresolved_docx_visuals(source) else "bw"

    return "unknown"


def has_non_black_hex_color(source: str) -> bool:
    for match in re.finditer(
        r"<(?:w:color|w:shd|a:srgbClr)\b[^>]*(?:w:val|w:fill|val)=\"([0-9a-fA-F]{6})\"",
        source,
        re.IGNORECASE,
    ):
        if match.group(1).upper() not in {"000000", "FFFFFF"}:
            return True
    return False


def has_docx_named_highlight(source: str) -> bool:
    for match in re.finditer(r"<w:highlight\b[^>]*w:val=\"([^\"]+)\"", source, re.IGNORECASE):
        if match.group(1).lower() not in {"auto", "black", "white"}:
            return True
    return False


def has_unresolved_docx_visuals(source: str) -> bool:
    return bool(re.search(r"<(?:w:drawing|w:pict|v:shape|c:chart)\b", source, re.IGNORECASE))


def count_pdf_pages(source: str) -> int | None:
    page_matches = re.findall(r"/Type\s*/Page\b", source)
    if page_matches:
        return len(page_matches)

    tree_counts = [int(value) for value in re.findall(r"/Count\s+(\d+)", source) if int(value) > 0]
    return max(tree_counts) if tree_counts else None


def detect_pdf_color_mode(source: str) -> str:
    if has_explicit_rgb_color(source) or has_explicit_cmyk_color(source):
        return "colored"

    has_rgb_space = bool(re.search(r"/DeviceRGB\b|/CalRGB\b|/Lab\b", source))
    has_cmyk_space = bool(re.search(r"/DeviceCMYK\b", source))
    has_gray_space = bool(re.search(r"/DeviceGray\b", source))

    if has_cmyk_space or (has_rgb_space and not has_gray_space):
        return "colored"

    if has_gray_space and not has_rgb_space and not has_cmyk_space:
        return "bw"

    return "unknown"


def has_explicit_rgb_color(source: str) -> bool:
    for match in re.finditer(
        r"(\d*\.?\d+)\s+(\d*\.?\d+)\s+(\d*\.?\d+)\s+rg\b",
        source,
        re.IGNORECASE,
    ):
        red, green, blue = match.groups()
        if not nearly_equal(float(red), float(green)) or not nearly_equal(float(green), float(blue)):
            return True

    return False


def has_explicit_cmyk_color(source: str) -> bool:
    for match in re.finditer(
        r"(\d*\.?\d+)\s+(\d*\.?\d+)\s+(\d*\.?\d+)\s+(\d*\.?\d+)\s+k\b",
        source,
        re.IGNORECASE,
    ):
        cyan, magenta, yellow, _ = match.groups()
        if float(cyan) > 0 or float(magenta) > 0 or float(yellow) > 0:
            return True

    return False


def nearly_equal(left: float, right: float) -> bool:
    return abs(left - right) <= 0.001


def get_extension(file_name: str) -> str:
    parts = file_name.lower().rsplit(".", 1)
    return parts[1] if len(parts) == 2 else ""
