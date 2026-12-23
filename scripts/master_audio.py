import json
import re
import subprocess
from pathlib import Path

AUDIO_DIR = Path("/home/antigravity/anime-fight/assets/audio")


def main():
    amb = AUDIO_DIR / "ambience_bed.wav"
    sfx = AUDIO_DIR / "sfx_layer.wav"
    bgm = AUDIO_DIR / "bgm_intermittent.wav"
    vexis = AUDIO_DIR / "vexis_line.wav"
    kairo = AUDIO_DIR / "kairo_line.wav"
    premaster = AUDIO_DIR / "premaster.wav"
    master = AUDIO_DIR / "master_mix.wav"

    # Build FFmpeg filter_complex:
    # - Delay VEXIS to 4300ms, KAIRO to 15800ms
    # - Slight BGM ducking during VEXIS line [4.25..6.10]
    # - Strict 30.0s trim
    filter_complex = (
        "[0:a]volume=0.55[amb];"
        "[1:a]volume=1.05[sfx];"
        "[2:a]volume='if(between(t,4.25,6.10),0.45,0.68)':eval=frame[bgm];"
        "[3:a]adelay=4300|4300,volume=1.25[v_vexis];"
        "[4:a]adelay=15800|15800,volume=1.35[v_kairo];"
        "[amb][sfx][bgm][v_vexis][v_kairo]amix=inputs=5:duration=first:dropout_transition=0:normalize=0,"
        "atrim=0:30.0,asetpts=PTS-STARTPTS[mix]"
    )

    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-i", str(amb),
            "-i", str(sfx),
            "-i", str(bgm),
            "-i", str(vexis),
            "-i", str(kairo),
            "-filter_complex", filter_complex,
            "-map", "[mix]",
            "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le",
            str(premaster),
        ],
        check=True,
    )

    # Two-pass loudnorm to hit exact -14 LUFS and <= -1.5 dBTP
    pass1 = subprocess.run(
        [
            "ffmpeg", "-y", "-i", str(premaster),
            "-af", "loudnorm=I=-14:TP=-1.5:LRA=9:print_format=json",
            "-f", "null", "-",
        ],
        capture_output=True, text=True, check=True,
    )
    m = re.search(r"\{[\s\S]*\}", pass1.stderr)
    stats = json.loads(m.group(0))

    loudnorm_p2 = (
        f"loudnorm=I=-14:TP=-1.5:LRA=9:"
        f"measured_I={stats['input_i']}:measured_TP={stats['input_tp']}:"
        f"measured_LRA={stats['input_lra']}:measured_thresh={stats['input_thresh']}:"
        f"offset={stats['target_offset']}:linear=true:print_format=json"
    )
    pass2 = subprocess.run(
        [
            "ffmpeg", "-y", "-i", str(premaster),
            "-af", loudnorm_p2,
            "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le",
            str(master),
        ],
        capture_output=True, text=True, check=True,
    )
    m2 = re.search(r"\{[\s\S]*\}", pass2.stderr)
    out_stats = json.loads(m2.group(0))
    print("Mastered audio stats:", json.dumps({
        "output_i": out_stats["output_i"],
        "output_tp": out_stats["output_tp"],
        "output_lra": out_stats["output_lra"],
    }, indent=2))


if __name__ == "__main__":
    main()
