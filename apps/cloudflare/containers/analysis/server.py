"""Small job server. The Worker polls it and copies finished files to R2."""

import json
import mimetypes
import os
import re
import shutil
import tempfile
import threading
import traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import audio
import media
import video

KINDS = {"audio": audio.analyze, "video-range": video.analyze}
JOB_ID = re.compile(r"^[A-Za-z0-9_-]{1,128}$")
FILE_NAME = re.compile(r"^[a-z0-9-]+\.[a-z0-9]+$")
WORK_DIR = tempfile.mkdtemp(prefix="hf-analysis-")

jobs = {}
jobs_lock = threading.Lock()
# One job already uses every core.
work_slot = threading.Semaphore(1)


def run_job(job_id, kind, params):
    folder = os.path.join(WORK_DIR, job_id)
    out_dir = os.path.join(folder, "out")
    os.makedirs(out_dir, exist_ok=True)
    try:
        with work_slot:
            source = media.download(params["url"], os.path.join(folder, "source"))
            result = KINDS[kind](source, out_dir, params)
        with open(os.path.join(out_dir, "result.json"), "w") as out:
            json.dump(result, out)
        update = {"status": "completed", "files": sorted(os.listdir(out_dir))}
    except media.InputError as error:
        update = {"status": "failed", "error": str(error), "retryable": False}
    except Exception as error:  # noqa: BLE001 - reported to the caller
        traceback.print_exc()
        update = {"status": "failed", "error": str(error)[:500], "retryable": True}
    finally:
        for name in ("source", "signal.wav", "proxy.mp4"):
            path = os.path.join(folder, name)
            if os.path.exists(path):
                os.remove(path)
    with jobs_lock:
        jobs[job_id] = update


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *_args):
        pass

    def send_json(self, status, body):
        payload = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def read_json(self):
        length = int(self.headers.get("Content-Length") or 0)
        if not 0 < length < 65536:
            raise media.InputError("A small JSON body is required")
        try:
            body = json.loads(self.rfile.read(length))
        except ValueError:
            raise media.InputError("Body must be JSON") from None
        if not isinstance(body, dict) or not isinstance(body.get("url"), str):
            raise media.InputError("url is required")
        return body

    def do_POST(self):
        try:
            body = self.read_json()
            if self.path == "/probe":
                handle, path = tempfile.mkstemp(dir=WORK_DIR)
                os.close(handle)
                try:
                    return self.send_json(200, media.probe(media.download(body["url"], path)))
                finally:
                    os.remove(path)
            if self.path == "/jobs":
                job_id, kind = body.get("id"), body.get("kind")
                if not isinstance(job_id, str) or not JOB_ID.match(job_id) or kind not in KINDS:
                    raise media.InputError("A valid id and kind are required")
                with jobs_lock:
                    current = jobs.get(job_id)
                    retry = current and current["status"] == "failed" and current.get("retryable")
                    start = current is None or retry
                    if start:
                        jobs[job_id] = {"status": "running"}
                if start:
                    shutil.rmtree(os.path.join(WORK_DIR, job_id), ignore_errors=True)
                    threading.Thread(target=run_job, args=(job_id, kind, body), daemon=True).start()
                return self.send_json(202, jobs[job_id])
            self.send_json(404, {"error": "Not found"})
        except media.InputError as error:
            self.send_json(400, {"error": str(error)})
        except Exception as error:  # noqa: BLE001
            traceback.print_exc()
            self.send_json(500, {"error": str(error)[:500]})

    def do_GET(self):
        if self.path == "/health":
            return self.send_json(200, {"ok": True})
        parts = self.path.strip("/").split("/")
        if len(parts) >= 2 and parts[0] == "jobs" and JOB_ID.match(parts[1]):
            job = jobs.get(parts[1])
            if len(parts) == 2:
                return self.send_json(200, job or {"status": "unknown"})
            if len(parts) == 4 and parts[2] == "files" and FILE_NAME.match(parts[3]):
                return self.send_file(os.path.join(WORK_DIR, parts[1], "out", parts[3]))
        self.send_json(404, {"error": "Not found"})

    def send_file(self, path):
        if not os.path.isfile(path):
            return self.send_json(404, {"error": "Not found"})
        self.send_response(200)
        self.send_header("Content-Type", mimetypes.guess_type(path)[0] or "application/octet-stream")
        self.send_header("Content-Length", str(os.path.getsize(path)))
        self.end_headers()
        with open(path, "rb") as source:
            shutil.copyfileobj(source, self.wfile)


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8080"))
    print(f"analysis on {port}")
    ThreadingHTTPServer(("0.0.0.0", port), Handler).serve_forever()
