#!/usr/bin/env python3
"""Capture M5 Design showcase screenshots for a Capy Bench Phoenix LiveView run.

Boots a lightweight loopback HTTP target and the run's loopback Phoenix server
(`web/` via `mix phx.server`), captures:
  - desktop-idle.png      (1280x900 viewport, initial empty state)
  - desktop-completed.png (1280x900 viewport, full-page after a completed run)
  - mobile.png            (390x844 viewport, after a completed run)

Optionally updates the matching run JSON's `screenshots` array (`--update-json`).

Example:
  python3 scripts/capture-m5-screenshots.py \
    --run-dir /Users/riza/code/capybench_runs/design-omp-deepseek-v4-flash-high_20261231052342 \
    --run-id design-omp-deepseek-v4-flash-high-20261231-0523 \
    --update-json
"""

from __future__ import annotations

import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import signal
import socket
import struct
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request


REPO_ROOT = Path(__file__).resolve().parent.parent


def find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


class _QuietOkHandler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:  # noqa: N802
        body = b"ok\n"
        self.send_response(200)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_HEAD(self) -> None:  # noqa: N802
        self.send_response(200)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", "3")
        self.end_headers()

    def log_message(self, format: str, *args: object) -> None:  # noqa: A002
        return


def start_target_server() -> tuple[ThreadingHTTPServer, str]:
    server = ThreadingHTTPServer(("127.0.0.1", 0), _QuietOkHandler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, f"http://127.0.0.1:{port}/"


def wait_for_http_ok(url: str, timeout_s: float, proc: subprocess.Popen[str]) -> None:
    deadline = time.monotonic() + timeout_s
    last_err: str | None = None
    while time.monotonic() < deadline:
        if proc.poll() is not None:
            raise RuntimeError(f"Phoenix server exited prematurely with code {proc.returncode}")
        try:
            with urllib.request.urlopen(url, timeout=2.0) as resp:
                if 200 <= resp.status < 400:
                    return
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            last_err = str(exc)
        time.sleep(0.4)
    raise TimeoutError(f"Timed out waiting for {url} ({last_err})")


def stop_process_group(proc: subprocess.Popen[str]) -> None:
    if proc.poll() is not None:
        return
    try:
        pgid = os.getpgid(proc.pid)
        os.killpg(pgid, signal.SIGTERM)
    except ProcessLookupError:
        return
    try:
        proc.wait(timeout=8)
    except subprocess.TimeoutExpired:
        try:
            os.killpg(os.getpgid(proc.pid), signal.SIGKILL)
        except ProcessLookupError:
            pass
        proc.wait(timeout=5)


def png_dimensions(path: Path) -> tuple[int, int]:
    data = path.read_bytes()
    if len(data) < 24 or data[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError(f"{path} is not a valid PNG file")
    width, height = struct.unpack(">II", data[16:24])
    return width, height


def wait_for_liveview_connected(page: object, timeout_ms: int = 15000) -> None:
    page.wait_for_function(
        """() => {
            const connectedEl = document.querySelector('.phx-connected');
            if (connectedEl) return true;
            return Boolean(window.liveSocket && window.liveSocket.isConnected && window.liveSocket.isConnected());
        }""",
        timeout=timeout_ms,
    )
    page.wait_for_timeout(400)


def fill_first_matching(page: object, selectors: list[str], value: str) -> bool:
    for selector in selectors:
        loc = page.locator(selector).first
        if loc.count() > 0:
            loc.fill(value)
            return True
    return False


def find_chromium_executable() -> str | None:
    env_bin = os.environ.get("CHROMIUM_EXECUTABLE_PATH")
    if env_bin and Path(env_bin).is_file():
        return env_bin

    cache_roots = [
        Path.home() / "Library" / "Caches" / "ms-playwright",
        Path.home() / ".cache" / "ms-playwright",
    ]
    patterns = [
        "chromium-*/chrome-mac*/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
        "chromium-*/chrome-linux/chrome",
        "chromium_headless_shell-*/chrome-headless-shell-mac*/chrome-headless-shell",
        "chromium_headless_shell-*/chrome-linux/headless_shell",
    ]
    for root in cache_roots:
        if not root.is_dir():
            continue
        for pattern in patterns:
            matches = sorted(root.glob(pattern), reverse=True)
            for candidate in matches:
                if candidate.is_file() and os.access(candidate, os.X_OK):
                    return str(candidate)

    mac_chrome = Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
    if mac_chrome.is_file():
        return str(mac_chrome)
    return None


def capture_screenshots(
    url: str,
    target_url: str,
    out_dir: Path,
    duration: str,
    rate: str,
    concurrency: str,
) -> dict[str, object]:
    try:
        from playwright.sync_api import sync_playwright
    except ImportError as exc:
        raise RuntimeError(
            "Python playwright is not installed. Install it or run with a Python environment that has playwright."
        ) from exc

    out_dir.mkdir(parents=True, exist_ok=True)
    idle_path = out_dir / "desktop-idle.png"
    completed_path = out_dir / "desktop-completed.png"
    mobile_path = out_dir / "mobile.png"

    with sync_playwright() as p:
        launch_kwargs: dict[str, object] = {"headless": True}
        try:
            browser = p.chromium.launch(**launch_kwargs)
        except Exception:
            exe = find_chromium_executable()
            if not exe:
                raise
            browser = p.chromium.launch(headless=True, executable_path=exe)
        try:
            context = browser.new_context(
                viewport={"width": 1280, "height": 900},
                device_scale_factor=1,
            )
            page = context.new_page()
            page.goto(url, wait_until="networkidle", timeout=30000)
            wait_for_liveview_connected(page)

            # 1. Desktop idle (1280x900)
            page.screenshot(path=str(idle_path), full_page=False)

            # 2. Fill workload form and run a real short benchmark against local HTTP target
            if not fill_first_matching(
                page,
                [
                    'input[name="workload[target]"]',
                    'input[name="run[target]"]',
                    'input[name*="target"]',
                    'input[name*="url"]',
                ],
                target_url,
            ):
                raise RuntimeError("Could not locate target URL input in workload form")

            fill_first_matching(
                page,
                ['input[name="workload[duration]"]', 'input[name*="duration"]'],
                duration,
            )
            fill_first_matching(
                page,
                ['input[name="workload[rate]"]', 'input[name*="rate"]'],
                rate,
            )
            fill_first_matching(
                page,
                ['input[name="workload[concurrency]"]', 'input[name*="concurrency"]'],
                concurrency,
            )
            page.wait_for_timeout(300)

            start_btn = page.locator('#start-run-button, button[type="submit"]').first
            start_btn.click()

            # Wait for run completion: history entry appears and start button becomes enabled again
            page.wait_for_function(
                """() => {
                    const start = document.querySelector('#start-run-button, button[type="submit"]');
                    const history = document.querySelector('#run-history');
                    if (!start || !history) return false;
                    const hasEmpty = Boolean(history.querySelector('#history-empty'));
                    const hasRow = Boolean(
                        history.querySelector('tbody tr, [id^="run-row-"], [id^="history-row-"], [phx-click*="select"], [phx-click*="inspect"], li')
                    );
                    return !start.disabled && !hasEmpty && hasRow;
                }""",
                timeout=30000,
            )
            page.wait_for_timeout(500)

            # Open report inspector if not already visible
            inspector = page.locator("#inspected-report")
            if inspector.count() == 0 or not inspector.first.is_visible():
                inspect_trigger = page.locator(
                    '#run-history button:has-text("Inspect"), #run-history a:has-text("Inspect"), #run-history [phx-click*="inspect"], #run-history [phx-click*="select"], #run-history tbody tr button'
                ).first
                if inspect_trigger.count() > 0:
                    inspect_trigger.click()
                    try:
                        inspector.first.wait_for(state="visible", timeout=5000)
                    except Exception:
                        page.wait_for_timeout(400)

            # Ensure meter/CSS transitions settle
            page.wait_for_timeout(400)

            # 3. Desktop completed (full-page at 1280 wide)
            page.screenshot(path=str(completed_path), full_page=True)

            # 4. Mobile responsive layout (390x844)
            page.set_viewport_size({"width": 390, "height": 844})
            page.evaluate("window.scrollTo(0, 0)")
            page.wait_for_timeout(350)
            mobile_overflow = bool(
                page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
            )
            page.screenshot(path=str(mobile_path), full_page=False)
        finally:
            browser.close()

    results: dict[str, object] = {"mobileOverflow": mobile_overflow, "files": {}}
    for path in (idle_path, completed_path, mobile_path):
        size = path.stat().st_size
        width, height = png_dimensions(path)
        if size < 5_000:
            raise RuntimeError(f"Captured screenshot {path} is unexpectedly small ({size} bytes)")
        results["files"][path.name] = {
            "path": str(path),
            "bytes": size,
            "width": width,
            "height": height,
        }
    return results


def build_screenshots_metadata(
    run_id: str,
    duration: str,
    rate: str,
    concurrency: str,
    mobile_overflow: bool,
) -> list[dict[str, str]]:
    mobile_note = (
        "Single-column mobile layout at 390x844 after a completed run."
        if mobile_overflow
        else "Single-column mobile layout at 390x844 after a completed run, with zero horizontal overflow."
    )
    return [
        {
            "src": f"/screenshots/runs/{run_id}/desktop-idle.png",
            "alt": "Capy Bench M5 telemetry console idle empty state at 1280x900 desktop viewport",
            "caption": "Initial console shell with workload controls, duration presets, rate steppers, and explicit idle empty states for live telemetry and session history.",
            "viewport": "1280x900",
        },
        {
            "src": f"/screenshots/runs/{run_id}/desktop-completed.png",
            "alt": f"Capy Bench M5 telemetry console after a completed {duration} run with KPI cards, highlighted history row, and report inspector open",
            "caption": f"Completed {duration} run ({rate} req/s, concurrency {concurrency}) showing start-window progress, clean-dispatch health banner, KPI cards, highlighted history row with row exports, and open inspector. Full-page capture at 1280 wide.",
            "viewport": "1280x900",
        },
        {
            "src": f"/screenshots/runs/{run_id}/mobile.png",
            "alt": "Capy Bench M5 telemetry console responsive single-column mobile layout at 390x844",
            "caption": mobile_note,
            "viewport": "390x844",
        },
    ]


def update_run_json(
    json_path: Path,
    run_id: str,
    duration: str,
    rate: str,
    concurrency: str,
    mobile_overflow: bool,
) -> None:
    data = json.loads(json_path.read_text(encoding="utf-8"))
    data["screenshots"] = build_screenshots_metadata(
        run_id=run_id,
        duration=duration,
        rate=rate,
        concurrency=concurrency,
        mobile_overflow=mobile_overflow,
    )
    json_path.write_text(f"{json.dumps(data, indent=2)}\n", encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Capture M5 Design showcase screenshots (desktop-idle, desktop-completed, mobile)."
    )
    parser.add_argument("--run-dir", required=True, help="Path to the M5 run repository containing web/")
    parser.add_argument("--run-id", required=True, help="Run ID slug (e.g. design-omp-model-high-YYYYMMDD-HHMM)")
    parser.add_argument(
        "--out-dir",
        help="Output directory for PNGs (defaults to public/screenshots/runs/<run-id>)",
    )
    parser.add_argument(
        "--update-json",
        nargs="?",
        const="__DEFAULT__",
        default=None,
        help="Update src/content/runs/<run-id>.json (or the given JSON path) with screenshots metadata",
    )
    parser.add_argument("--duration", default="2s", help="Benchmark run duration (default: 2s)")
    parser.add_argument("--rate", default="25", help="Benchmark request rate/s (default: 25)")
    parser.add_argument("--concurrency", default="8", help="Benchmark concurrency (default: 8)")
    parser.add_argument("--port", type=int, default=0, help="Phoenix loopback port (default: auto)")
    parser.add_argument("--timeout", type=float, default=90.0, help="Phoenix boot timeout in seconds")
    args = parser.parse_args()

    run_dir = Path(args.run_dir).expanduser().resolve()
    web_dir = run_dir / "web"
    if not web_dir.is_dir():
        print(f"Error: {web_dir} does not exist", file=sys.stderr)
        return 2

    out_dir = (
        Path(args.out_dir).expanduser().resolve()
        if args.out_dir
        else (REPO_ROOT / "public" / "screenshots" / "runs" / args.run_id)
    )
    phoenix_port = args.port if args.port > 0 else find_free_port()
    phoenix_url = f"http://127.0.0.1:{phoenix_port}/"

    target_server, target_url = start_target_server()
    env = os.environ.copy()
    env.pop("SSL_CERT_FILE", None)
    env["PORT"] = str(phoenix_port)
    env["MIX_ENV"] = "dev"
    env["PHX_SERVER"] = "true"

    proc = subprocess.Popen(
        ["mix", "phx.server"],
        cwd=str(web_dir),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        start_new_session=True,
    )

    try:
        wait_for_http_ok(phoenix_url, timeout_s=args.timeout, proc=proc)
        summary = capture_screenshots(
            url=phoenix_url,
            target_url=target_url,
            out_dir=out_dir,
            duration=args.duration,
            rate=args.rate,
            concurrency=args.concurrency,
        )
    except Exception as exc:
        stop_process_group(proc)
        logs = ""
        if proc.stdout is not None:
            try:
                logs = proc.stdout.read()[-2000:]
            except Exception:
                logs = ""
        print(f"[capture-m5-screenshots] Failed for {args.run_id}: {exc}", file=sys.stderr)
        if logs:
            print(f"--- Phoenix output tail ---\n{logs}", file=sys.stderr)
        return 1
    finally:
        stop_process_group(proc)
        target_server.shutdown()
        target_server.server_close()

    if args.update_json is not None:
        json_path = (
            REPO_ROOT / "src" / "content" / "runs" / f"{args.run_id}.json"
            if args.update_json == "__DEFAULT__"
            else Path(args.update_json).expanduser().resolve()
        )
        if not json_path.is_file():
            print(f"Error: run JSON not found at {json_path}", file=sys.stderr)
            return 2
        update_run_json(
            json_path=json_path,
            run_id=args.run_id,
            duration=args.duration,
            rate=args.rate,
            concurrency=args.concurrency,
            mobile_overflow=bool(summary["mobileOverflow"]),
        )
        summary["updatedJson"] = str(json_path)

    print(json.dumps({"runId": args.run_id, **summary}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
