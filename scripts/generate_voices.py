import asyncio
import json
import os
import subprocess
from pathlib import Path

import edge_tts
from faster_whisper import WhisperModel

AUDIO_DIR = Path("/home/antigravity/anime-fight/assets/audio")
AUDIO_DIR.mkdir(parents=True, exist_ok=True)


async def synth_edge_tts(text: str, voice: str, rate: str, pitch: str, out_mp3: Path):
    communicate = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch)
    await communicate.save(str(out_mp3))


def run_ffmpeg(args):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *args], check=True)


def get_duration(path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(path),
        ],
        text=True,
    ).strip()
    return float(out)


def process_voice(raw_mp3: Path, out_wav: Path, target_max_dur: float, is_vexis: bool):
    # Trim leading/trailing silence first
    trimmed = raw_mp3.with_suffix(".trimmed.wav")
    run_ffmpeg([
        "-i", str(raw_mp3),
        "-af", "silenceremove=start_periods=1:start_silence=0.02:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_silence=0.02:start_threshold=-45dB,areverse",
        "-ar", "48000", "-ac", "1", str(trimmed),
    ])
    dur = get_duration(trimmed)
    tempo = 1.0
    if dur > target_max_dur:
        tempo = min(1.5, max(1.0, dur / target_max_dur))

    if is_vexis:
        # Sharp, raspy, fast mid-pitch with subtle metallic echo
        af = (
            f"atempo={tempo:.3f},"
            "highpass=f=180,treble=g=4:f=3500,"
            "acompressor=threshold=-16dB:ratio=4:attack=5:release=60,"
            "aecho=0.8:0.65:22|44:0.32|0.18,"
            "loudnorm=I=-16:TP=-2:LRA=7"
        )
    else:
        # Deep, calm, composed young male baritone
        af = (
            f"atempo={tempo:.3f},"
            "highpass=f=85,equalizer=f=140:width_type=o:width=1.2:g=3.5,equalizer=f=2800:width_type=o:width=1.0:g=2.0,"
            "acompressor=threshold=-18dB:ratio=3:attack=10:release=80,"
            "loudnorm=I=-16:TP=-2:LRA=7"
        )

    run_ffmpeg(["-i", str(trimmed), "-af", af, "-ar", "48000", "-ac", "2", str(out_wav)])
    if trimmed.exists():
        trimmed.unlink()
    return get_duration(out_wav)


def align_words(model: WhisperModel, wav_path: Path, offset_sec: float, speaker: str, fallback_text: str):
    import numpy as np
    from scipy.io import wavfile

    wav16 = wav_path.with_suffix(".16k.wav")
    run_ffmpeg(["-i", str(wav_path), "-ar", "16000", "-ac", "1", str(wav16)])
    _, data = wavfile.read(str(wav16))
    wav16.unlink(missing_ok=True)
    audio_np = data.astype(np.float32) / 32768.0

    segments, _ = model.transcribe(audio_np, word_timestamps=True, language="en")
    words = []
    for seg in segments:
        if seg.words:
            for w in seg.words:
                token = w.word.strip()
                if token:
                    words.append({
                        "word": token,
                        "start": round(offset_sec + w.start, 3),
                        "end": round(offset_sec + w.end, 3),
                        "speaker": speaker,
                    })
    if not words:
        dur = get_duration(wav_path)
        parts = fallback_text.split()
        step = dur / max(1, len(parts))
        for i, p in enumerate(parts):
            words.append({
                "word": p,
                "start": round(offset_sec + i * step, 3),
                "end": round(offset_sec + (i + 1) * step, 3),
                "speaker": speaker,
            })
    return words


async def main():
    vexis_text = "Blink once... and I'll cut the sky in half!"
    kairo_text = "You're already losing your balance."

    vexis_raw = AUDIO_DIR / "vexis_raw.mp3"
    kairo_raw = AUDIO_DIR / "kairo_raw.mp3"
    vexis_wav = AUDIO_DIR / "vexis_line.wav"
    kairo_wav = AUDIO_DIR / "kairo_line.wav"

    await synth_edge_tts(vexis_text, "en-US-EricNeural", "+15%", "+4Hz", vexis_raw)
    await synth_edge_tts(kairo_text, "en-US-AndrewNeural", "-4%", "-14Hz", kairo_raw)

    vexis_dur = process_voice(vexis_raw, vexis_wav, target_max_dur=1.65, is_vexis=True)
    kairo_dur = process_voice(kairo_raw, kairo_wav, target_max_dur=1.25, is_kairo=False) if False else process_voice(kairo_raw, kairo_wav, target_max_dur=1.25, is_vexis=False)

    print(f"VEXIS line duration: {vexis_dur:.3f}s (window 04.30-06.00)")
    print(f"KAIRO line duration: {kairo_dur:.3f}s (window 15.80-17.10)")

    model = WhisperModel("tiny.en", device="cpu", compute_type="int8")
    vexis_words = align_words(model, vexis_wav, 4.30, "VEXIS", vexis_text)
    kairo_words = align_words(model, kairo_wav, 15.80, "KAIRO", kairo_text)

    captions = {
        "lines": [
            {
                "id": "cap-vexis",
                "speaker": "VEXIS",
                "color": "#ff2e4c",
                "start": 4.30,
                "end": round(4.30 + vexis_dur + 0.15, 3),
                "text": vexis_text,
                "words": vexis_words,
            },
            {
                "id": "cap-kairo",
                "speaker": "KAIRO",
                "color": "#ffd166",
                "start": 15.80,
                "end": round(15.80 + kairo_dur + 0.15, 3),
                "text": kairo_text,
                "words": kairo_words,
            },
        ]
    }
    cap_path = AUDIO_DIR / "captions.json"
    cap_path.write_text(json.dumps(captions, indent=2))
    print(f"Saved Whisper word-aligned captions to {cap_path}")
    print(json.dumps(captions, indent=2))


if __name__ == "__main__":
    asyncio.run(main())
