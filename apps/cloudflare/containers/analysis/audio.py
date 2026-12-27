"""Beats, loudness, silences, sections and transcription chunks."""

import json
import os
import re

import numpy as np

import media

SAMPLE_RATE = 22050
CHUNK_SECONDS = 600
WEIGHTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "weights", "small0.ckpt")
_tracker = None


def tracker():
    global _tracker
    if _tracker is None:
        from beat_this.inference import Audio2Beats

        _tracker = Audio2Beats(checkpoint_path=WEIGHTS, device="cpu", dbn=False)
    return _tracker


def warm_up():
    """Run at build time, so a bad model or dependency fails the image build."""
    noise = np.random.default_rng(0).normal(0, 0.01, SAMPLE_RATE * 5).astype("float32")
    tracker()(noise, SAMPLE_RATE)


def _round(values, digits=3):
    return [round(float(value), digits) for value in values]


def silences(path, duration):
    log = media.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-vn",
         "-af", "silencedetect=noise=-38dB:d=0.25", "-f", "null", "-"]
    ).stderr.decode("utf8", "replace")
    starts = [max(0.0, float(v)) for v in re.findall(r"silence_start: (-?[\d.]+)", log)]
    ends = [float(v) for v in re.findall(r"silence_end: (-?[\d.]+)", log)]
    ends += [duration] * (len(starts) - len(ends))
    return [[round(s, 3), round(e, 3)] for s, e in zip(starts, ends)]


def loudness(path):
    log = media.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-vn",
         "-af", "loudnorm=print_format=json", "-f", "null", "-"]
    ).stderr.decode("utf8", "replace")
    stats = json.loads(log[log.rindex("{"): log.rindex("}") + 1])

    def number(key):
        value = float(stats[key])
        return round(value, 1) if np.isfinite(value) else None

    return {
        "integratedLufs": number("input_i"),
        "truePeakDb": number("input_tp"),
        "rangeLu": number("input_lra"),
    }


def rhythm(signal):
    import librosa

    beats, downbeats = tracker()(signal, SAMPLE_RATE)
    beats = np.asarray(beats, dtype=float)
    onset = librosa.onset.onset_strength(y=signal, sr=SAMPLE_RATE)
    peak = float(np.percentile(onset, 99)) if onset.size else 0.0
    onsets = librosa.onset.onset_detect(onset_envelope=onset, sr=SAMPLE_RATE, units="time")
    if beats.size < 4 or peak <= 0:
        return {
            "beats": [], "downbeats": [], "beatStrengths": [], "bpm": None,
            "meter": None, "beatRegularity": 0, "onsets": _round(onsets),
        }

    # The tracker works in 20 ms steps, so look one onset frame either side.
    frames = librosa.time_to_frames(beats, sr=SAMPLE_RATE)
    strengths = [
        min(1.0, float(onset[max(0, f - 1): f + 2].max(initial=0)) / peak) for f in frames
    ]
    gaps = np.diff(beats)
    median = float(np.median(gaps))
    close = gaps[np.abs(gaps - median) < 0.2 * median]
    # The mean of near-median gaps removes the 20 ms rounding.
    period = float(close.mean()) if close.size else median
    per_bar = np.diff(np.searchsorted(beats, np.asarray(downbeats) - 0.03))
    per_bar = per_bar[per_bar > 0]
    return {
        "beats": _round(beats),
        "downbeats": _round(downbeats),
        "beatStrengths": _round(strengths, 2),
        "bpm": round(60 / period, 1),
        "meter": int(np.bincount(per_bar).argmax()) if per_bar.size else None,
        "beatRegularity": round(close.size / gaps.size, 2),
        "onsets": _round(onsets),
    }


def sections(signal, duration):
    """Rough structure: where timbre and harmony change, with relative energy."""
    import librosa

    hop = 2048
    rms = librosa.feature.rms(y=signal, hop_length=hop)[0]
    top = float(rms.max(initial=0))
    if duration < 20 or top <= 0:
        return [{"start": 0, "end": round(duration, 3), "energy": 1 if top > 0 else 0}]
    mfcc = librosa.feature.mfcc(y=signal, sr=SAMPLE_RATE, hop_length=hop, n_mfcc=13)
    chroma = librosa.feature.chroma_stft(y=signal, sr=SAMPLE_RATE, hop_length=hop)
    features = np.vstack([librosa.util.normalize(mfcc, axis=1), chroma])
    step = max(1, round(SAMPLE_RATE / hop))
    pooled = librosa.util.sync(features, range(0, features.shape[1], step))
    count = int(np.clip(round(duration / 25), 2, 24))
    count = min(count, pooled.shape[1])
    edges = librosa.segment.agglomerative(pooled, count) * step * hop / SAMPLE_RATE
    edges = [0.0, *[float(e) for e in edges if 0 < e < duration], duration]
    result = []
    for start, end in zip(edges, edges[1:]):
        part = rms[int(start * SAMPLE_RATE / hop): max(1, int(end * SAMPLE_RATE / hop))]
        energy = float(part.mean()) / top if part.size else 0
        result.append({"start": round(start, 3), "end": round(end, 3), "energy": round(energy, 2)})
    return result


def peaks(signal, points=1000):
    if not signal.size:
        return []
    blocks = np.array_split(np.abs(signal), min(points, signal.size))
    values = np.array([block.max() for block in blocks])
    return _round(values / max(float(values.max()), 1e-6), 2)


def chunk_edges(duration, quiet):
    """Split for transcription, in a pause when one is near the limit."""
    edges = [0.0]
    while duration - edges[-1] > CHUNK_SECONDS:
        limit = edges[-1] + CHUNK_SECONDS
        pauses = [(s + e) / 2 for s, e in quiet if limit - 60 < (s + e) / 2 < limit]
        edges.append(round(pauses[-1] if pauses else limit, 3))
    return [*edges, duration]


def analyze(source, out_dir, _params):
    import soundfile

    info = media.probe(source)
    if not info["hasAudio"]:
        raise media.InputError("The media has no audio track")
    wav = os.path.join(out_dir, "..", "signal.wav")
    media.run(["ffmpeg", "-v", "error", "-y", "-i", source, "-vn", "-ac", "1",
               "-ar", str(SAMPLE_RATE), wav])
    signal, _ = soundfile.read(wav, dtype="float32")
    duration = len(signal) / SAMPLE_RATE
    if duration < 0.5:
        raise media.InputError("The audio is too short to analyse")
    quiet = silences(wav, duration)

    chunks = []
    edges = chunk_edges(duration, quiet)
    for index, (start, end) in enumerate(zip(edges, edges[1:])):
        name = f"speech-{index:03d}.mp3"
        media.run(["ffmpeg", "-v", "error", "-y", "-ss", str(start), "-t", str(end - start),
                   "-i", wav, "-ar", "16000", "-b:a", "64k", os.path.join(out_dir, name)])
        chunks.append({"file": name, "start": start, "duration": round(end - start, 3)})

    return {
        "duration": round(duration, 3),
        **rhythm(signal),
        "sections": sections(signal, duration),
        "silences": quiet,
        "loudness": loudness(source),
        "waveformPeaks": peaks(signal),
        "chunks": chunks,
    }
