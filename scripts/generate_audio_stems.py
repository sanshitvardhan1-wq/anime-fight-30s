import json
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, filtfilt

SR = 48000
DUR = 30.0
N = int(SR * DUR)
AUDIO_DIR = Path("/home/antigravity/anime-fight/assets/audio")
AUDIO_DIR.mkdir(parents=True, exist_ok=True)


def rng_seed(seed=42):
    return np.random.default_rng(seed)


def bp(sig, lo, hi, order=3):
    nyq = 0.5 * SR
    b, a = butter(order, [max(10, lo) / nyq, min(SR * 0.48, hi) / nyq], btype="band")
    return filtfilt(b, a, sig)


def lp(sig, hi, order=3):
    nyq = 0.5 * SR
    b, a = butter(order, min(SR * 0.48, hi) / nyq, btype="low")
    return filtfilt(b, a, sig)


def hp(sig, lo, order=3):
    nyq = 0.5 * SR
    b, a = butter(order, max(10, lo) / nyq, btype="high")
    return filtfilt(b, a, sig)


def add_stereo(buf, t_sec, mono_sig, pan=0.0, gain=1.0):
    """pan in [-1.0 (left), +1.0 (right)]"""
    idx = int(round(t_sec * SR))
    if idx >= N or idx + len(mono_sig) <= 0:
        return
    start_dst = max(0, idx)
    start_src = max(0, -idx)
    length = min(len(mono_sig) - start_src, N - start_dst)
    if length <= 0:
        return
    s = mono_sig[start_src : start_src + length] * gain
    angle = (pan + 1.0) * 0.25 * np.pi
    buf[start_dst : start_dst + length, 0] += s * np.cos(angle)
    buf[start_dst : start_dst + length, 1] += s * np.sin(angle)


def synth_tak_hit(rng, freq_base=140.0, crisp=1.0):
    d = 0.24
    t = np.linspace(0, d, int(SR * d), endpoint=False)
    # Tight pitch-drop punch + razor transient
    f = freq_base * (1.0 + 3.8 * np.exp(-t * 65.0))
    phase = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(phase) * np.exp(-t * 22.0)
    click = bp(rng.standard_normal(len(t)), 1800, 9500) * np.exp(-t * 85.0) * 1.4 * crisp
    snap = hp(rng.standard_normal(len(t)), 4500) * np.exp(-t * 140.0) * 1.2
    sig = np.tanh((body * 1.3 + click + snap) * 1.6)
    return sig


def synth_metal_shing(rng, dur=0.55, pitch=3200.0):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    ratios = [1.0, 1.47, 2.09, 2.83, 3.71]
    sig = np.zeros_like(t)
    for i, r in enumerate(ratios):
        sig += np.sin(2 * np.pi * pitch * r * t) * np.exp(-t * (6.0 + i * 3.0)) / (i + 1)
    scrape = bp(rng.standard_normal(len(t)), 2800, 11000) * np.exp(-t * 16.0) * 0.5
    return (sig * 0.6 + scrape) * np.minimum(1.0, t / 0.004)


def synth_whoosh(rng, dur=0.35, f_start=300, f_end=2200):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    noise = rng.standard_normal(len(t))
    env = np.sin(np.pi * t / dur) ** 1.6
    # Time-varying feel via layered bandpasses
    low = bp(noise, f_start, max(f_start + 300, f_end * 0.5)) * (1.0 - t / dur)
    high = bp(noise, max(400, f_end * 0.4), f_end) * (t / dur)
    return (low + high) * env * 1.5


def synth_boom(rng, dur=1.1, sub_f=55.0):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    f = sub_f * (1.0 + 2.5 * np.exp(-t * 28.0))
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 3.6)
    blast = lp(rng.standard_normal(len(t)), 900) * np.exp(-t * 6.5) * 1.4
    crack = bp(rng.standard_normal(len(t)), 1500, 7000) * np.exp(-t * 40.0) * 0.9
    return np.tanh((sub * 1.5 + blast + crack) * 1.4)


def synth_finger_snap(rng):
    d = 0.14
    t = np.linspace(0, d, int(SR * d), endpoint=False)
    tone = np.sin(2 * np.pi * 2400 * np.exp(-t * 18.0) * t) * np.exp(-t * 55.0)
    crack = bp(rng.standard_normal(len(t)), 1800, 6500) * np.exp(-t * 95.0) * 1.6
    return np.tanh((tone * 0.9 + crack) * 1.8)


def synth_glass_charge(rng, dur=1.4, f0=1800.0, f1=7200.0):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    f = np.linspace(f0, f1, len(t))
    phase = 2 * np.pi * np.cumsum(f) / SR
    shimmer = np.sin(phase) * 0.35 + np.sin(phase * 1.503) * 0.25
    grit = bp(rng.standard_normal(len(t)), 3500, 12000) * 0.25
    env = (t / dur) ** 1.5 * np.minimum(1.0, (dur - t) / 0.03)
    return (shimmer + grit) * env


def synth_breath(rng, dur=0.55):
    t = np.linspace(0, dur, int(SR * dur), endpoint=False)
    env = np.sin(np.pi * t / dur) ** 1.2
    air = bp(rng.standard_normal(len(t)), 500, 2600) * env
    return air * 0.45


def build_ambience_and_sfx():
    rng = rng_seed(101)
    amb = np.zeros((N, 2), dtype=np.float64)
    sfx = np.zeros((N, 2), dtype=np.float64)

    t_all = np.linspace(0, DUR, N, endpoint=False)

    # 1. Continuous midnight bridge wind + streetlight 60Hz/120Hz hum + distant thunder
    wind_l = bp(rng.standard_normal(N), 140, 650) * (0.12 + 0.06 * np.sin(2 * np.pi * 0.18 * t_all))
    wind_r = bp(rng.standard_normal(N), 150, 680) * (0.12 + 0.06 * np.cos(2 * np.pi * 0.21 * t_all))
    hum = (np.sin(2 * np.pi * 60 * t_all) * 0.015 + np.sin(2 * np.pi * 120 * t_all) * 0.01)
    flicker = 0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 7.3 * t_all) + 0.6)
    amb[:, 0] += wind_l + hum * flicker
    amb[:, 1] += wind_r + hum * flicker

    # Distant thunder rumbles
    add_stereo(amb, 1.9, lp(rng.standard_normal(int(SR * 2.0)), 180) * np.exp(-np.linspace(0, 2, int(SR * 2.0)) * 1.4) * 0.22, pan=-0.3)
    add_stereo(amb, 12.2, lp(rng.standard_normal(int(SR * 2.5)), 160) * np.exp(-np.linspace(0, 2.5, int(SR * 2.5)) * 1.2) * 0.25, pan=0.4)

    # 2. HOOKS (00.0 - 03.5): TAK #1, TAK #2, TAK #3
    add_stereo(sfx, 0.05, synth_tak_hit(rng, 165, 1.1), pan=0.25, gain=0.95)
    add_stereo(sfx, 0.14, synth_metal_shing(rng, 0.45, 3600), pan=0.45, gain=0.55)
    add_stereo(sfx, 2.60, synth_tak_hit(rng, 115, 1.3), pan=-0.35, gain=1.05)
    add_stereo(sfx, 2.62, synth_boom(rng, 0.45, 52.0), pan=-0.2, gain=0.55)
    add_stereo(sfx, 2.65, synth_whoosh(rng, 0.35, 250, 1900), pan=-0.25, gain=0.55)
    add_stereo(sfx, 3.45, synth_tak_hit(rng, 190, 1.5), pan=0.0, gain=1.15)

    # 3. MICRO BREATH (03.5 - 04.2): Rushing sideways wind
    add_stereo(sfx, 3.55, synth_whoosh(rng, 0.62, 220, 1400), pan=-0.4, gain=0.6)

    # 4. FIRST CLASH & FLURRY (04.2 - 11.0)
    add_stereo(sfx, 4.20, synth_boom(rng, 0.7, 65), pan=0.2, gain=0.8)
    add_stereo(sfx, 4.22, synth_metal_shing(rng, 0.5, 2900), pan=0.3, gain=0.7)
    add_stereo(sfx, 5.05, synth_boom(rng, 0.9, 50), pan=-0.1, gain=0.95)
    add_stereo(sfx, 5.06, synth_tak_hit(rng, 140, 1.2), pan=-0.2, gain=0.85)
    # 6-hit flurry
    for i, t_hit in enumerate([6.6, 7.1, 7.6, 8.2, 8.85, 9.5]):
        pan = -0.5 if i % 2 == 0 else 0.5
        add_stereo(sfx, t_hit, synth_metal_shing(rng, 0.28, 3100 + i * 240), pan=pan, gain=0.55)
        add_stereo(sfx, t_hit, synth_tak_hit(rng, 170 + i * 10, 1.0), pan=pan, gain=0.65)
        add_stereo(sfx, t_hit - 0.08, synth_whoosh(rng, 0.22, 400, 2600), pan=pan, gain=0.5)
    add_stereo(sfx, 10.1, synth_boom(rng, 0.7, 60), pan=0.35, gain=0.75)

    # 5. ECHO-RIFT BARRAGE (11.0 - 15.5) - NO BGM, raw soundscape!
    for i, t_slash in enumerate([11.2, 11.55, 11.9, 12.25]):
        add_stereo(sfx, t_slash, synth_whoosh(rng, 0.22, 800, 3800), pan=0.55, gain=0.65)
        add_stereo(sfx, t_slash + 0.02, synth_metal_shing(rng, 0.25, 4200), pan=0.55, gain=0.45)
    add_stereo(sfx, 11.4, synth_glass_charge(rng, 1.2, 2200, 7800), pan=0.3, gain=0.45)
    for i, t_det in enumerate([12.6, 13.2, 13.85, 14.5]):
        pan = -0.6 + i * 0.4
        add_stereo(sfx, t_det, synth_boom(rng, 0.85, 48), pan=pan, gain=0.9)
        add_stereo(sfx, t_det + 0.02, synth_metal_shing(rng, 0.35, 2400), pan=pan, gain=0.5)

    # 6. GRAVITY SNAP & 0.3s TOTAL VACUUM SILENCE (15.5 - 17.2)
    add_stereo(sfx, 15.50, synth_finger_snap(rng), pan=-0.15, gain=1.0)
    # Apply total vacuum silence gate on ambience & sfx during [15.54, 15.80]
    v_start = int(15.54 * SR)
    v_end = int(15.80 * SR)
    amb[v_start:v_end, :] = 0.0
    sfx[v_start:v_end, :] = 0.0

    # 7. GRAVITY REVERSAL (17.2 - 21.0)
    add_stereo(sfx, 17.20, synth_boom(rng, 1.2, 42), pan=-0.2, gain=1.0)
    for i, t_b in enumerate([17.9, 18.4, 18.9]):
        add_stereo(sfx, t_b, synth_whoosh(rng, 0.28, 300, 1800), pan=-0.3 + i * 0.3, gain=0.65)
        add_stereo(sfx, t_b + 0.1, synth_tak_hit(rng, 130, 1.1), pan=0.3, gain=0.75)
    add_stereo(sfx, 19.50, synth_whoosh(rng, 0.18, 1200, 5500), pan=0.0, gain=0.8)
    add_stereo(sfx, 19.80, synth_boom(rng, 1.4, 38), pan=0.0, gain=1.25)
    add_stereo(sfx, 19.80, synth_tak_hit(rng, 95, 1.5), pan=0.0, gain=1.1)

    # 8. ULTIMATE CLASH (21.0 - 26.0)
    add_stereo(sfx, 21.4, synth_glass_charge(rng, 1.8, 900, 4800), pan=0.45, gain=0.55)
    add_stereo(sfx, 21.6, synth_glass_charge(rng, 1.8, 440, 2200), pan=-0.45, gain=0.5)
    add_stereo(sfx, 23.50, synth_boom(rng, 2.3, 36), pan=0.0, gain=1.3)
    # Roaring clash noise bed 23.5 - 26.0
    clash_len = int(2.5 * SR)
    clash_noise = bp(rng.standard_normal(clash_len), 180, 4200) * np.linspace(1.0, 0.4, clash_len) * 0.45
    add_stereo(sfx, 23.50, clash_noise, pan=0.0, gain=0.9)
    # Heartbeat pulse at 23.8, 24.25, 24.7, 25.15, 25.6
    for t_hb in [23.8, 24.25, 24.7, 25.15, 25.6]:
        add_stereo(sfx, t_hb, synth_boom(rng, 0.25, 48), pan=0.0, gain=0.75)

    # 9. AFTERMATH (26.0 - 30.0) - BGM OFF
    add_stereo(sfx, 26.80, synth_breath(rng, 0.55), pan=-0.55, gain=0.7)
    add_stereo(sfx, 27.90, synth_breath(rng, 0.60), pan=0.55, gain=0.7)
    # Sharp metallic ring at 29.0s
    add_stereo(sfx, 29.00, synth_metal_shing(rng, 0.95, 3850), pan=0.0, gain=0.85)

    return amb, sfx


def build_intermittent_bgm():
    """
    STRICTLY INTERMITTENT BGM:
    - ON  04.20 - 11.00 (High-Energy Orchestral-Electronic Percussion)
    - ON  17.20 - 26.00 (Full Aggressive Synth + Taiko Drums + Strings)
    - OFF everywhere else (exact 0.000)
    """
    rng = rng_seed(202)
    bgm = np.zeros((N, 2), dtype=np.float64)
    t = np.linspace(0, DUR, N, endpoint=False)

    # Helper to add a driving electronic-orchestral section inside [t0, t1)
    def render_section(t0, t1, bpm, intensity=1.0):
        step_sec = 60.0 / bpm / 2.0  # eighth-note pulse
        # Bassline notes (D minor / Phrygian: D2=73.42, F2=87.31, G2=98.00, Bb2=116.54, A2=110.0)
        bass_seq = [73.42, 73.42, 87.31, 73.42, 98.00, 73.42, 116.54, 110.0]
        cur = t0
        step_idx = 0
        while cur < t1:
            idx0 = int(cur * SR)
            idx1 = min(N, int((cur + step_sec * 0.92) * SR))
            if idx1 <= idx0:
                break
            lt = np.linspace(0, (idx1 - idx0) / SR, idx1 - idx0, endpoint=False)
            bf = bass_seq[step_idx % len(bass_seq)]
            # Aggressive saw-like synth bass
            bass = (
                np.sin(2 * np.pi * bf * lt) * 0.6
                + np.sin(2 * np.pi * bf * 2 * lt) * 0.35
                + np.sin(2 * np.pi * bf * 3 * lt) * 0.2
            ) * np.exp(-lt * 6.0)
            # Taiko / kick on downbeats
            drum = np.zeros_like(lt)
            if step_idx % 2 == 0:
                df = 62.0 * (1.0 + 2.5 * np.exp(-lt * 35.0))
                drum = np.sin(2 * np.pi * np.cumsum(df) / SR) * np.exp(-lt * 10.0) * 1.1
            # Snare/clack on offbeats
            if step_idx % 4 == 2:
                drum += bp(rng.standard_normal(len(lt)), 900, 5000) * np.exp(-lt * 22.0) * 0.55

            # High orchestral string/synth ostinato
            sf = bf * 4.0 * (1.5 if step_idx % 4 == 3 else 1.0)
            strings = (
                np.sin(2 * np.pi * sf * lt) * 0.22
                + np.sin(2 * np.pi * (sf * 1.004) * lt) * 0.22
            ) * np.minimum(1.0, lt / 0.02) * np.exp(-lt * 2.5)

            mix = (bass * 0.45 + drum * 0.65 + strings * 0.45 * intensity) * intensity
            bgm[idx0:idx1, 0] += mix
            bgm[idx0:idx1, 1] += mix * 0.96
            cur += step_sec
            step_idx += 1

    # Window 1: 04.20 - 11.00
    render_section(4.20, 11.00, bpm=156.0, intensity=0.85)
    # Window 2: 17.20 - 26.00 (swells at 21.0+)
    render_section(17.20, 21.00, bpm=164.0, intensity=0.95)
    render_section(21.00, 26.00, bpm=172.0, intensity=1.18)

    # STRICT HARD-CUT GATE: zero out everything outside [4.20, 11.00) and [17.20, 26.00)
    mask = np.zeros(N, dtype=np.float64)
    mask[int(4.20 * SR) : int(11.00 * SR)] = 1.0
    mask[int(17.20 * SR) : int(26.00 * SR)] = 1.0
    bgm[:, 0] *= mask
    bgm[:, 1] *= mask

    return np.tanh(bgm * 0.85)


def write_wav(path: Path, data: np.ndarray):
    clipped = np.clip(data, -0.99, 0.99)
    pcm = (clipped * 32767.0).astype(np.int16)
    wavfile.write(str(path), SR, pcm)


def main():
    amb, sfx = build_ambience_and_sfx()
    bgm = build_intermittent_bgm()

    write_wav(AUDIO_DIR / "ambience_bed.wav", amb)
    write_wav(AUDIO_DIR / "sfx_layer.wav", sfx)
    write_wav(AUDIO_DIR / "bgm_intermittent.wav", bgm)

    # Verify BGM silence windows programmatically
    windows_off = [(0.0, 4.19), (11.01, 17.19), (26.01, 30.0)]
    for a, b in windows_off:
        seg = bgm[int(a * SR) : int(b * SR)]
        peak = float(np.max(np.abs(seg)))
        assert peak == 0.0, f"BGM leaked in OFF window [{a}, {b}]: {peak}"
    print("Audio stems generated and BGM OFF-windows verified (exact 0.000 digital silence).")


if __name__ == "__main__":
    main()
