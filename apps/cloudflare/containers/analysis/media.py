"""Fetching and probing source media with FFmpeg."""

import json
import os
import subprocess
import urllib.request
from fractions import Fraction
from urllib.parse import urlparse

MEDIA_GATEWAY = os.environ.get("MEDIA_GATEWAY", "http://r2.internal")
MAX_MEDIA_BYTES = 300 * 1024 * 1024


class InputError(Exception):
    """The caller's media or parameters are unusable; retrying will not help."""


def allowed_hosts():
    raw = os.environ.get("ALLOWED_MEDIA_HOSTS", "")
    return {host.strip().lower() for host in raw.split(",") if host.strip()}


def download(url, target):
    """The public URL only supplies the object key; the Worker answers from R2."""
    parsed = urlparse(url)
    if parsed.scheme != "https" or (parsed.hostname or "").lower() not in allowed_hosts():
        raise InputError("Media host is not allowed")
    gateway_url = MEDIA_GATEWAY.rstrip("/") + "/" + parsed.path.lstrip("/")
    size = 0
    with urllib.request.urlopen(gateway_url, timeout=60) as response, open(target, "wb") as out:
        while chunk := response.read(1024 * 1024):
            size += len(chunk)
            if size > MAX_MEDIA_BYTES:
                raise InputError("Media is larger than 300 MB")
            out.write(chunk)
    return target


def run(args, timeout=900):
    result = subprocess.run(args, capture_output=True, timeout=timeout)
    if result.returncode != 0:
        tail = result.stderr.decode("utf8", "replace")[-600:]
        raise InputError(f"FFmpeg could not read the media: {tail}")
    return result


def probe(path):
    out = run(
        ["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", path],
        timeout=60,
    ).stdout
    info = json.loads(out)
    streams = info.get("streams", [])
    video = next(
        (
            s
            for s in streams
            if s.get("codec_type") == "video"
            and not s.get("disposition", {}).get("attached_pic")
        ),
        None,
    )
    audio = next((s for s in streams if s.get("codec_type") == "audio"), None)
    duration = float(info.get("format", {}).get("duration") or 0)
    result = {
        "duration": round(duration, 3),
        "hasAudio": audio is not None,
        "hasVideo": video is not None,
        "width": None,
        "height": None,
        "fps": None,
    }
    if video:
        width, height = int(video["width"]), int(video["height"])
        rotation = next(
            (
                int(d["rotation"])
                for d in video.get("side_data_list", [])
                if "rotation" in d
            ),
            0,
        )
        if abs(rotation) % 180 == 90:
            width, height = height, width
        rate = video.get("avg_frame_rate") or "0/1"
        numerator, denominator = rate.split("/")
        fps = float(Fraction(int(numerator), int(denominator))) if int(denominator) else 0
        result.update(width=width, height=height, fps=round(fps, 3) or None)
    return result
