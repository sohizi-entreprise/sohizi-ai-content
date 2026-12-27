"""Cuts, palette, motion, proxy clips and contact sheets for one time range."""

import os

import cv2
import numpy as np

import media

PAD_SECONDS = 2.0
PROXY_SECONDS = 120.0
SHEET_COLUMNS = 5
SHEET_ROWS = 5
CELL_WIDTH = 320
FLAT_LUMA_BLACK = 14
FLAT_LUMA_WHITE = 241


def detect_cuts(path):
    from scenedetect import AdaptiveDetector, detect

    scenes = detect(path, AdaptiveDetector(min_scene_len=5))
    return [scene[0].get_seconds() for scene in scenes[1:]]


def flat_runs(lumas, fps):
    """Black and white dips, which a cut detector does not see as cuts."""
    runs = []
    kind_of = lambda v: "black" if v < FLAT_LUMA_BLACK else "white" if v > FLAT_LUMA_WHITE else None
    index = 0
    while index < len(lumas):
        kind = kind_of(lumas[index])
        start = index
        while index < len(lumas) and kind_of(lumas[index]) == kind:
            index += 1
        if kind and index - start >= 2:
            runs.append({"kind": kind, "start": start / fps, "end": index / fps})
    return runs


def read_frames(path):
    """One pass: luma and motion for every frame, plus a small colour copy."""
    capture = cv2.VideoCapture(path)
    fps = capture.get(cv2.CAP_PROP_FPS) or 30
    lumas, motion, small = [], [], []
    previous = None
    while True:
        ok, frame = capture.read()
        if not ok:
            break
        tiny = cv2.resize(frame, (64, 64), interpolation=cv2.INTER_AREA)
        gray = cv2.cvtColor(tiny, cv2.COLOR_BGR2GRAY).astype("int16")
        lumas.append(float(gray.mean()))
        motion.append(0.0 if previous is None else float(np.abs(gray - previous).mean()))
        small.append(tiny)
        previous = gray
    capture.release()
    if not lumas:
        raise media.InputError("No video frames could be decoded")
    return fps, lumas, motion, small


def palette(frames, count=5):
    if not len(frames):
        return []
    picks = [frames[i] for i in np.linspace(0, len(frames) - 1, min(len(frames), 6)).astype(int)]
    pixels = np.concatenate([p.reshape(-1, 3) for p in picks]).astype("float32")
    lab = cv2.cvtColor((pixels / 255)[None], cv2.COLOR_BGR2LAB)[0]
    cv2.setRNGSeed(7)
    criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 20, 0.5)
    _, labels, centers = cv2.kmeans(lab, count, None, criteria, 2, cv2.KMEANS_PP_CENTERS)
    weights = np.bincount(labels.ravel(), minlength=count) / len(labels)
    colors = cv2.cvtColor(centers[None], cv2.COLOR_LAB2BGR)[0]
    colors = np.clip(np.round(colors * 255), 0, 255).astype(int)
    return [
        {"hex": "#{:02X}{:02X}{:02X}".format(*colors[i][::-1]), "weight": round(float(weights[i]), 3)}
        for i in np.argsort(-weights)
        if weights[i] > 0.02
    ]


def contact_sheets(path, shots, offset, out_dir):
    """One labelled mid-shot frame per shot, so a model can see the whole film."""
    capture = cv2.VideoCapture(path)
    cells = []
    for shot in shots:
        at = (shot["start"] + shot["end"]) / 2
        capture.set(cv2.CAP_PROP_POS_MSEC, (at - offset) * 1000)
        ok, frame = capture.read()
        if not ok:
            continue
        height = round(frame.shape[0] * CELL_WIDTH / frame.shape[1])
        cell = cv2.resize(frame, (CELL_WIDTH, height), interpolation=cv2.INTER_AREA)
        cv2.rectangle(cell, (0, 0), (110, 24), (0, 0, 0), -1)
        cv2.putText(cell, f"{at:.2f}s", (6, 17), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 255, 255), 1, cv2.LINE_AA)
        cells.append((at, cell))
    capture.release()

    sheets = []
    per_sheet = SHEET_COLUMNS * SHEET_ROWS
    for index in range(0, len(cells), per_sheet):
        group = cells[index: index + per_sheet]
        images = [cell for _, cell in group]
        images += [np.zeros_like(images[0])] * (-len(images) % SHEET_COLUMNS)
        rows = [np.hstack(images[i: i + SHEET_COLUMNS]) for i in range(0, len(images), SHEET_COLUMNS)]
        name = f"sheet-{index // per_sheet:03d}.jpg"
        cv2.imwrite(os.path.join(out_dir, name), np.vstack(rows), [cv2.IMWRITE_JPEG_QUALITY, 82])
        sheets.append({"file": name, "times": [round(at, 3) for at, _ in group]})
    return sheets


def proxy_edges(start, end, cuts):
    """Clips of about two minutes, ending on the nearest real cut."""
    count = max(1, round((end - start) / PROXY_SECONDS))
    edges = [start]
    for index in range(1, count):
        target = start + (end - start) * index / count
        near = [c for c in cuts if abs(c - target) < 30 and c > edges[-1] + 1]
        edges.append(min(near, key=lambda c: abs(c - target)) if near else target)
    return [*edges, end]


def analyze(source, out_dir, params):
    start, end = float(params["start"]), float(params["end"])
    info = media.probe(source)
    if not info["hasVideo"]:
        raise media.InputError("The media has no video track")
    end = min(end, info["duration"])
    if not 0 <= start < end:
        raise media.InputError("The range is outside the video")

    # Context past both edges lets the detector judge a cut that sits on one.
    offset = max(0.0, start - PAD_SECONDS)
    window = min(info["duration"], end + PAD_SECONDS) - offset
    fps = min(info["fps"] or 30, 30)
    proxy = os.path.join(out_dir, "..", "proxy.mp4")
    media.run(
        ["ffmpeg", "-v", "error", "-y", "-ss", str(offset), "-t", str(window), "-i", source,
         "-map", "0:v:0", "-map", "0:a:0?", "-vf",
         f"scale='if(gt(iw,ih),-2,480)':'if(gt(iw,ih),480,-2)',setsar=1,fps={fps}",
         "-c:v", "libx264", "-preset", "veryfast", "-crf", "27", "-pix_fmt", "yuv420p",
         "-g", "30", "-c:a", "aac", "-b:a", "64k", "-ac", "1", proxy]
    )

    fps, lumas, motion, small = read_frames(proxy)
    runs = flat_runs(lumas, fps)
    cuts = [c + offset for c in detect_cuts(proxy)]
    for run in runs:
        middle = (run["start"] + run["end"]) / 2 + offset
        if all(abs(middle - c) > (run["end"] - run["start"]) / 2 + 0.3 for c in cuts):
            cuts.append(middle)
    cuts = sorted(c for c in cuts if (start < c < end) or (c == start and start > 0))

    edges = [start, *[c for c in cuts if c > start], end]
    shots = []
    for index, (a, b) in enumerate(zip(edges, edges[1:])):
        first = int(round((a - offset) * fps))
        last = max(first + 1, int(round((b - offset) * fps)))
        # The first frame's difference is the cut itself, not motion.
        moves = np.array(motion[first + 1: last])
        frames = small[first: last]
        key_frames = []
        if moves.size:
            order = np.argsort(-moves)[:3]
            key_frames = sorted(round(a + (int(i) + 1) / fps, 3) for i in order)
        shots.append({
            "start": round(a, 3),
            "end": round(b, 3),
            "startsWithCut": index > 0 or start == 0 or start in cuts,
            "motion": round(float(moves.mean()), 2) if moves.size else 0,
            "keyframes": key_frames,
            "palette": palette(frames),
        })

    clips = []
    clip_edges = proxy_edges(start, end, cuts)
    for index, (a, b) in enumerate(zip(clip_edges, clip_edges[1:])):
        name = f"clip-{index:03d}.mp4"
        media.run(
            ["ffmpeg", "-v", "error", "-y", "-ss", str(a - offset), "-t", str(b - a), "-i", proxy,
             "-c:v", "libx264", "-preset", "veryfast", "-crf", "28", "-c:a", "aac", "-b:a", "64k",
             "-movflags", "+faststart", os.path.join(out_dir, name)]
        )
        clips.append({"file": name, "start": round(a, 3), "end": round(b, 3)})

    return {
        "start": start,
        "end": round(end, 3),
        "fps": round(fps, 3),
        "shots": shots,
        "fades": [
            {"kind": r["kind"], "start": round(r["start"] + offset, 3), "end": round(r["end"] + offset, 3)}
            for r in runs
            if r["end"] + offset > start and r["start"] + offset < end
        ],
        "clips": clips,
        "sheets": contact_sheets(proxy, shots, offset, out_dir),
    }
