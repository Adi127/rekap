"""Narasi suara AI Lagi Rame (gaya santai, bahasa Indonesia).

Pakai:
    from narasi import buat_narasi
    info = buat_narasi([("Eh, kamu sadar nggak?", 0.3), ("City gagal menang lagi.", 0.4)],
                       "narasi.wav", model="id_ID-news_tts-medium.onnx")
    # info = {"sr": 24000, "durasi": 12.3, "baris": [(teks, mulai, selesai), ...],
    #         "kata": [(kata, mulai, selesai), ...] untuk caption per kata (lihat teks_kata.py), "mesin": "edge"}

- Tiap baris disintesis terpisah dengan kecepatan dan volume sedikit acak supaya tidak monoton.
- Jeda (detik) setelah tiap baris bisa diatur; pakai jeda lebih panjang sebelum punchline.
- Hasil: WAV mono 22050 Hz, sudah dinormalisasi kasar. Proses akhir (EQ, gema tipis, loudnorm)
  dan pencampuran dengan musik dilakukan dengan ffmpeg, lihat contoh di bawah.

Mesin suara:
    mesin="edge" (default): Microsoft Edge TTS, suara id-ID-ArdiNeural (laki-laki) atau id-ID-GadisNeural.
        Butuh: pip install --break-system-packages edge-tts ; akses ke speech.platform.bing.com.
        Kalau Edge gagal (jaringan, diblokir, error lain), otomatis pindah ke Piper kalau file model ada.
    mesin="piper": model lokal, lihat di bawah.
    info["mesin"] memberi tahu mesin yang akhirnya dipakai ("edge" atau "piper").

Model suara Piper (cadangan, sekali unduh, sekitar 63 MB):
    https://huggingface.co/rhasspy/piper-voices/resolve/main/id/id_ID/news_tts/medium/id_ID-news_tts-medium.onnx
    https://huggingface.co/rhasspy/piper-voices/resolve/main/id/id_ID/news_tts/medium/id_ID-news_tts-medium.onnx.json
Butuh: pip install --break-system-packages piper-tts

Contoh mixing (narasi jelas, musik turun otomatis saat ada suara):
    ffmpeg -i narasi.wav -i musik_sfx.wav -filter_complex \
      "[0:a]highpass=f=80,equalizer=f=200:t=q:w=1:g=2,equalizer=f=3500:t=q:w=1:g=2,aecho=0.8:0.6:25:0.12,acompressor=threshold=-20dB:ratio=3,loudnorm=I=-16,asplit[v1][v2];\
       [1:a][v1]sidechaincompress=threshold=0.05:ratio=8:attack=20:release=300[bg];\
       [bg][v2]amix=inputs=2:normalize=0[out]" -map "[out]" -ar 44100 audio_final.wav
"""
import random
import numpy as np

_voice = None


def _load(model):
    global _voice
    if _voice is None:
        try:
            from piper_tts import PiperVoice
        except ImportError:
            from piper import PiperVoice
        _voice = PiperVoice.load(model)
    return _voice


def _synth(voice, text, length_scale):
    try:
        from piper_tts import SynthesisConfig
    except ImportError:
        from piper import SynthesisConfig
    cfg = SynthesisConfig(length_scale=length_scale, noise_scale=0.8, noise_w_scale=1.0)
    parts, sr = [], 22050
    for ch in voice.synthesize(text, syn_config=cfg):
        sr = ch.sample_rate
        parts.append(ch.audio_float_array.astype(np.float32))
    a = np.concatenate(parts) if parts else np.zeros(1, np.float32)
    idx = np.where(np.abs(a) > 0.01)[0]
    if len(idx):
        a = a[max(0, idx[0] - 200): idx[-1] + 400]
    return a, sr


def _edge_synth(text, suara, rate_pct, sr=24000):
    """Kembalikan (audio float32, sr, kata) dengan kata = [(kata, mulai_s, selesai_s)] relatif ke awal audio yang sudah dipotong."""
    import asyncio, os, subprocess
    import certifi
    bundle = "/root/.ccr/ca-bundle.crt"
    if os.path.exists(bundle):
        certifi.where = lambda: bundle
    import edge_tts
    rate = f"{rate_pct:+d}%"
    chunks, kata = [], []

    async def go():
        c = edge_tts.Communicate(text, suara, rate=rate, boundary="WordBoundary")
        async for ev in c.stream():
            if ev["type"] == "audio":
                chunks.append(ev["data"])
            elif ev["type"] == "WordBoundary":
                kata.append((ev["text"], ev["offset"] / 1e7, (ev["offset"] + ev["duration"]) / 1e7))
    asyncio.run(asyncio.wait_for(go(), timeout=60))
    mp3 = b"".join(chunks)
    if len(mp3) < 1000:
        raise RuntimeError("audio Edge kosong")
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", "pipe:0", "-f", "f32le", "-ac", "1", "-ar", str(sr), "-"],
                         input=mp3, capture_output=True, check=True).stdout
    a = np.frombuffer(raw, np.float32).copy()
    idx = np.where(np.abs(a) > 0.01)[0]
    t0 = 0.0
    if len(idx):
        s0 = max(0, idx[0] - 200)
        a = a[s0: idx[-1] + 400]
        t0 = s0 / sr
    kata = [(w, max(0.0, s - t0), max(0.0, e - t0)) for (w, s, e) in kata]
    return a, sr, kata


def buat_narasi(baris, out_wav, model="id_ID-news_tts-medium.onnx", kecepatan=0.9, seed=7,
                mesin="edge", suara="id-ID-ArdiNeural"):
    """baris: list (teks, jeda_detik). kecepatan < 1 = lebih cepat (0.85 sampai 1.0)."""
    import wave, os
    if mesin == "edge":
        try:
            return _buat(baris, out_wav, model, kecepatan, seed, "edge", suara)
        except Exception as e:
            if not os.path.exists(model):
                raise
            print(f"[narasi] Edge TTS gagal ({e}), pindah ke Piper")
    return _buat(baris, out_wav, model, kecepatan, seed, "piper", suara)


def _buat(baris, out_wav, model, kecepatan, seed, mesin, suara):
    import wave
    random.seed(seed)
    voice = _load(model) if mesin == "piper" else None
    out, t, info, sr, kata = [], 0.0, [], 22050, []
    for teks, jeda in baris:
        f = kecepatan * random.uniform(0.94, 1.05)
        if mesin == "edge":
            # kecepatan 0.9 di Piper kira-kira setara +8% di Edge
            a, sr, kk = _edge_synth(teks, suara, int(round((1.0 / f - 1.0) * 100)))
        else:
            a, sr = _synth(voice, teks, f)
            kk = None
        a = a * random.uniform(0.88, 1.0)
        mulai = t
        t += len(a) / sr
        info.append((teks, round(mulai, 2), round(t, 2)))
        if kk is None:  # Piper: perkirakan waktu kata dari panjang huruf
            ws = teks.split(); tot = sum(len(w) for w in ws) or 1; c = mulai
            for w in ws:
                d = (t - mulai) * len(w) / tot
                kata.append((w, round(c, 3), round(c + d, 3))); c += d
        else:
            kata.extend((w, round(mulai + s, 3), round(mulai + e, 3)) for (w, s, e) in kk)
        out.append(a)
        z = int(sr * max(0.0, jeda))
        out.append(np.zeros(z, np.float32))
        t += z / sr
    y = np.concatenate(out)
    peak = float(np.max(np.abs(y))) or 1.0
    y = y / peak * 0.9
    with wave.open(out_wav, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((y * 32767).astype(np.int16).tobytes())
    return {"sr": sr, "durasi": round(t, 2), "baris": info, "kata": kata, "mesin": mesin}


if __name__ == "__main__":
    import sys, json
    contoh = [("Enam gol, tapi nggak ada yang menang?", 0.35), ("City tiga, Chelsea tiga.", 0.3),
              ("Dan bintangnya justru Colwill.", 0.25), ("Cetak gol buat dua tim sekaligus.", 0.6)]
    print(json.dumps(buat_narasi(contoh, sys.argv[1] if len(sys.argv) > 1 else "tes_narasi.wav"), ensure_ascii=False))
