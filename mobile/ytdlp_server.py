"""
Audixel Mobile — Local / Internet yt-dlp Audio Stream Bridge
==========================================================
Run this on your PC/laptop so your phone app can stream audio from yt-dlp
over your local Wi-Fi or over the internet (via ngrok).

How it avoids HTTP 403 AND starts playing fast in parts:
  1. Launches yt-dlp to download into `.stream_cache/<video_id>.<ext>.part`
     (using yt-dlp's own n-challenge solver, retries, and cookies — zero 403s).
  2. As soon as the first ~64 KB is written (~0.5-1.5s), immediately streams
     Range chunks from the growing file on disk to your phone in parts.

Usage:
  1. Same Wi-Fi (LAN):
       python ytdlp_server.py
  2. Over the Internet (via ngrok):
       python ytdlp_server.py --tunnel
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import socket
import subprocess
import sys
import threading
import time
from dataclasses import dataclass, field
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import ProxyHandler, build_opener

BASE_DIR = Path(__file__).resolve().parent
CACHE_DIR = BASE_DIR / ".stream_cache"
CACHE_DIR.mkdir(parents=True, exist_ok=True)

COOKIE_CANDIDATES = [
    BASE_DIR / "cookies.txt",
    BASE_DIR / "www.youtube.com_cookies.txt",
    BASE_DIR.parent / "www.youtube.com_cookies.txt",
    BASE_DIR.parent / "backend" / "cookies.txt",
]


@dataclass
class DownloadJob:
    video_id: str
    done: bool = False
    error: str | None = None
    final_path: Path | None = None
    cond: threading.Condition = field(default_factory=threading.Condition)


_JOBS: dict[str, DownloadJob] = {}
_JOBS_LOCK = threading.Lock()


def get_lan_ip() -> str:
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("8.8.8.8", 80))
            return s.getsockname()[0]
    except Exception:
        return "127.0.0.1"


def find_cookies_file() -> Path | None:
    for p in COOKIE_CANDIDATES:
        if p.is_file() and p.stat().st_size > 0:
            return p
    return None


def find_ytdlp_binary() -> str | None:
    on_path = shutil.which("yt-dlp")
    if on_path:
        return on_path
    bundled_win = BASE_DIR.parent / "frontend" / "node_modules" / "youtube-dl-exec" / "bin" / "yt-dlp.exe"
    if bundled_win.is_file():
        return str(bundled_win)
    return None


def find_cached_audio(video_id: str) -> Path | None:
    for ext in ("m4a", "webm", "opus", "mp3"):
        p = CACHE_DIR / f"{video_id}.{ext}"
        if p.is_file() and p.stat().st_size > 1024:
            return p
    return None


def find_active_part_or_final(video_id: str) -> tuple[Path | None, bool]:
    final = find_cached_audio(video_id)
    if final is not None:
        return final, True
    for ext in ("m4a", "webm", "opus", "mp3"):
        part = CACHE_DIR / f"{video_id}.{ext}.part"
        if part.is_file() and part.stat().st_size > 0:
            return part, False
    return None, False


def _content_type_for_path(p: Path) -> str:
    name = p.name.lower()
    if ".webm" in name:
        return "audio/webm"
    if ".opus" in name:
        return "audio/ogg"
    if ".mp3" in name:
        return "audio/mpeg"
    return "audio/mp4"


def cleanup_old_cache(max_age_hours: int = 24) -> None:
    cutoff = time.time() - max_age_hours * 3600
    for f in CACHE_DIR.iterdir():
        if f.is_file() and f.stat().st_mtime < cutoff:
            try:
                f.unlink()
            except OSError:
                pass


def _run_download_job(job: DownloadJob) -> None:
    video_id = job.video_id
    url = f"https://www.youtube.com/watch?v={video_id}"
    cookies = find_cookies_file()
    out_template = str(CACHE_DIR / f"{video_id}.%(ext)s")
    fmt = "bestaudio[ext=m4a]/bestaudio[ext=webm]/bestaudio/best"
    client_profiles = ["android_vr", "tv", "default"]

    def _finish(path: Path | None, err: str | None = None) -> None:
        with job.cond:
            job.final_path = path
            job.error = err
            job.done = True
            job.cond.notify_all()

    try:
        import yt_dlp  # type: ignore

        last_err: Exception | None = None
        for client in client_profiles:
            ydl_opts: dict = {
                "format": fmt,
                "outtmpl": out_template,
                "noplaylist": True,
                "quiet": True,
                "no_warnings": True,
                "retries": 3,
                "fragment_retries": 3,
                "socket_timeout": 15,
            }
            if cookies is not None:
                ydl_opts["cookiefile"] = str(cookies)
            if client != "default":
                ydl_opts["extractor_args"] = {"youtube": {"player_client": [client]}}
            try:
                with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                    ydl.download([url])
                final = find_cached_audio(video_id)
                if final is not None:
                    _finish(final)
                    return
            except Exception as exc:
                last_err = exc
        if last_err is not None:
            _finish(None, str(last_err))
            return
    except ImportError:
        pass

    binary = find_ytdlp_binary()
    if not binary:
        _finish(None, "yt-dlp not found. Install `pip install yt-dlp` or add yt-dlp to PATH.")
        return

    last_stderr = ""
    for client in client_profiles:
        cmd = [
            binary,
            "--format",
            fmt,
            "--no-playlist",
            "--no-warnings",
            "--retries",
            "3",
            "--fragment-retries",
            "3",
            "--socket-timeout",
            "15",
            "--output",
            out_template,
        ]
        if cookies is not None:
            cmd.extend(["--cookies", str(cookies)])
        if client != "default":
            cmd.extend(["--extractor-args", f"youtube:player_client={client}"])
        cmd.append(url)

        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=90)
        if proc.returncode == 0:
            final = find_cached_audio(video_id)
            if final is not None:
                _finish(final)
                return
        last_stderr = proc.stderr.strip() or proc.stdout.strip()

    _finish(None, last_stderr or f"yt-dlp failed for {video_id}")


def ensure_download_started(video_id: str) -> tuple[Path | None, DownloadJob | None]:
    cached = find_cached_audio(video_id)
    if cached is not None:
        return cached, None

    with _JOBS_LOCK:
        job = _JOBS.get(video_id)
        if job is None or (job.done and job.final_path is None):
            job = DownloadJob(video_id=video_id)
            _JOBS[video_id] = job
            threading.Thread(target=_run_download_job, args=(job,), daemon=True).start()
    return None, job


class StreamHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, format: str, *args) -> None:
        sys.stdout.write(f"[ytdlp-bridge] {self.address_string()} - {format % args}\n")
        sys.stdout.flush()

    def _send_json(self, code: int, payload: dict) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Range, Content-Type, Authorization, ngrok-skip-browser-warning")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_HEAD(self) -> None:
        self._handle_request(head_only=True)

    def do_GET(self) -> None:
        self._handle_request(head_only=False)

    def _handle_request(self, head_only: bool) -> None:
        parsed = urlparse(self.path)
        path = parsed.path.rstrip("/") or "/"
        want_full = "full=1" in (parsed.query or "")

        if path in ("/", "/health"):
            self._send_json(
                200,
                {
                    "status": "ok",
                    "service": "audixel-ytdlp-mobile-bridge",
                    "cookies": find_cookies_file() is not None,
                    "mode": "progressive-ytdlp-parts",
                },
            )
            return

        match = re.fullmatch(r"/stream/([A-Za-z0-9_-]{6,20})", path)
        if not match:
            self._send_json(404, {"error": "Not found"})
            return

        video_id = match.group(1)
        final_path, job = ensure_download_started(video_id)
        if final_path is not None:
            self._serve_complete_file(final_path, head_only=head_only)
            return

        # Wait briefly until either initial 64KB of .part exists or job completes
        deadline = time.time() + 25
        while time.time() < deadline:
            part_or_final, is_final = find_active_part_or_final(video_id)
            if is_final and part_or_final is not None:
                self._serve_complete_file(part_or_final, head_only=head_only)
                return
            if part_or_final is not None and part_or_final.stat().st_size >= 65536 and not want_full:
                self._serve_progressive_part(video_id, job, head_only=head_only)
                return
            if job and job.done:
                if job.final_path is not None:
                    self._serve_complete_file(job.final_path, head_only=head_only)
                    return
                self._send_json(502, {"error": job.error or "Download failed", "video_id": video_id})
                return
            time.sleep(0.15)

        self._send_json(504, {"error": "Timed out waiting for stream start", "video_id": video_id})

    def _serve_progressive_part(self, video_id: str, job: DownloadJob | None, head_only: bool) -> None:
        # Parse Range start (if any), and stream a bounded 512 KB part as soon as available
        range_header = self.headers.get("Range")
        start = 0
        req_end: int | None = None
        if range_header:
            m = re.match(r"bytes=(\d*)-(\d*)", range_header.strip())
            if m:
                if m.group(1):
                    start = int(m.group(1))
                if m.group(2):
                    req_end = int(m.group(2))

        # Wait up to 15s for `start` to become available on disk
        deadline = time.time() + 15
        path: Path | None = None
        is_final = False
        available = 0
        while time.time() < deadline:
            path, is_final = find_active_part_or_final(video_id)
            if path is not None and path.exists():
                available = path.stat().st_size
                if available > start + 8192 or (is_final and available > start):
                    break
            if job and job.done and job.final_path is None:
                self._send_json(502, {"error": job.error or "Download failed", "video_id": video_id})
                return
            time.sleep(0.12)

        if path is None or not path.exists() or available <= start:
            self._send_json(503, {"error": "Stream chunk not ready yet", "video_id": video_id})
            return

        if is_final:
            self._serve_complete_file(path, head_only=head_only)
            return

        # Serve up to 512 KB (or available bytes) as a 206 partial chunk while yt-dlp keeps writing
        end = min(available - 1, start + 524287)
        if req_end is not None:
            end = min(end, req_end)
        length = end - start + 1
        # Estimate total >= end + 1 while still downloading so players keep requesting next parts
        pseudo_total = max(available + 262144, end + 2)

        self.send_response(206)
        self.send_header("Content-Type", _content_type_for_path(path))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(length))
        self.send_header("Content-Range", f"bytes {start}-{end}/{pseudo_total}")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()

        if head_only:
            return

        try:
            with open(path, "rb") as f:
                f.seek(start)
                remaining = length
                while remaining > 0:
                    chunk = f.read(min(32768, remaining))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    remaining -= len(chunk)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError, OSError):
            pass

    def _serve_complete_file(self, file_path: Path, head_only: bool) -> None:
        file_size = file_path.stat().st_size
        range_header = self.headers.get("Range")
        start = 0
        end = file_size - 1
        status_code = 200

        if range_header:
            m = re.match(r"bytes=(\d*)-(\d*)", range_header.strip())
            if m:
                if m.group(1):
                    start = int(m.group(1))
                if m.group(2):
                    end = min(int(m.group(2)), file_size - 1)
                if start >= file_size or start > end:
                    self.send_response(416)
                    self.send_header("Content-Range", f"bytes */{file_size}")
                    self.send_header("Content-Length", "0")
                    self.end_headers()
                    return
                status_code = 206

        length = end - start + 1
        self.send_response(status_code)
        self.send_header("Content-Type", _content_type_for_path(file_path))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(length))
        if status_code == 206:
            self.send_header("Content-Range", f"bytes {start}-{end}/{file_size}")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", "public, max-age=3600")
        self.end_headers()

        if head_only:
            return

        try:
            with open(file_path, "rb") as f:
                f.seek(start)
                remaining = length
                while remaining > 0:
                    chunk = f.read(min(65536, remaining))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    remaining -= len(chunk)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError, OSError):
            pass


def start_ngrok_tunnel(port: int) -> subprocess.Popen | None:
    ngrok_bin = shutil.which("ngrok")
    if ngrok_bin:
        proc = subprocess.Popen(
            [ngrok_bin, "http", str(port), "--log=stdout", "--log-level=warn"],
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
        )
        log_lines: list[str] = []

        def _drain_logs() -> None:
            if not proc.stdout:
                return
            for line in proc.stdout:
                clean = line.strip()
                if clean:
                    log_lines.append(clean)
                    if len(log_lines) > 20:
                        log_lines.pop(0)

        threading.Thread(target=_drain_logs, daemon=True).start()

        def _poll_ngrok_api() -> None:
            opener = build_opener(ProxyHandler({}))
            for _ in range(30):
                if proc.poll() is not None:
                    time.sleep(0.1)
                    details = "\n    ".join(log_lines[-5:]) if log_lines else "No output from ngrok."
                    print(
                        f"\n[!] ngrok exited with code {proc.returncode}:\n    {details}\n"
                        "    (If needed, set token with `ngrok config add-authtoken <TOKEN>`,\n"
                        "     or close any other running ngrok session on the free plan.)\n"
                    )
                    sys.stdout.flush()
                    return
                try:
                    with opener.open("http://127.0.0.1:4040/api/tunnels", timeout=2) as resp:
                        data = json.loads(resp.read().decode("utf-8"))
                        tunnels = data.get("tunnels") or []
                        https_url = next(
                            (t.get("public_url") for t in tunnels if str(t.get("public_url", "")).startswith("https://")),
                            None,
                        )
                        if https_url:
                            print(
                                f"\n>>> PUBLIC NGROK URL (paste into Mobile Settings -> Stream Server):\n"
                                f"    {https_url}\n"
                            )
                            sys.stdout.flush()
                            return
                except Exception:
                    pass
                time.sleep(0.5)
            print("\n[!] Timed out waiting for ngrok tunnel URL. Check http://127.0.0.1:4040\n")

        threading.Thread(target=_poll_ngrok_api, daemon=True).start()
        return proc

    try:
        from pyngrok import ngrok  # type: ignore

        tunnel = ngrok.connect(port, "http")
        print(
            f"\n>>> PUBLIC NGROK URL (paste into Mobile Settings -> Stream Server):\n"
            f"    {tunnel.public_url}\n"
        )
        return None
    except ImportError:
        print(
            "\n[!] `ngrok` CLI was not found on PATH (and `pyngrok` is not installed).\n"
            "    Install ngrok from https://ngrok.com/download (or `winget install Ngrok.Ngrok`),\n"
            "    then run: ngrok config add-authtoken <YOUR_TOKEN>\n"
        )
        return None


def main() -> None:
    parser = argparse.ArgumentParser(description="Audixel Mobile yt-dlp audio bridge")
    parser.add_argument("--host", default="0.0.0.0", help="Bind host (default: 0.0.0.0)")
    parser.add_argument("--port", type=int, default=8001, help="Bind port (default: 8001)")
    parser.add_argument(
        "--tunnel",
        action="store_true",
        help="Start an ngrok tunnel so your phone can connect over the internet",
    )
    args = parser.parse_args()

    cleanup_old_cache()
    lan_ip = get_lan_ip()

    print("============================================================")
    print("  Audixel Mobile yt-dlp Stream Server (Progressive Parts)")
    print(f"  Local URL   : http://127.0.0.1:{args.port}")
    print(f"  Wi-Fi (LAN) : http://{lan_ip}:{args.port}")
    print(f"  Cookies     : {'loaded' if find_cookies_file() else 'none (public tracks only)'}")
    print("============================================================")

    tunnel_proc = start_ngrok_tunnel(args.port) if args.tunnel else None

    server = ThreadingHTTPServer((args.host, args.port), StreamHandler)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down...")
    finally:
        server.server_close()
        if tunnel_proc and tunnel_proc.poll() is None:
            tunnel_proc.terminate()


if __name__ == "__main__":
    main()
