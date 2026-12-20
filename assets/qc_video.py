#!/usr/bin/env python3
"""Gerbang QC frame untuk Shorts harian Lagi Rame.

Pakai:
    python3 qc_video.py video.mp4 --out check --min 25 --max 38

Diadaptasi dari dua skill animasi yang punya QC nyata:
  - Win-Hao/code-video: contact sheet (frame 0 + sebaran + frame terakhir) yang WAJIB dilihat
    sebelum video diserahkan, dan cek apakah loop menyambung (frame terakhir ke frame pertama).
  - leonxlnx/cinetic: video gagal kalau terlalu lama diam (frame berturut-turut tanpa gerakan)
    atau porsi frame diam terlalu besar.

Hasil di folder --out:
  contact-sheet.jpg  12 frame: 0; 0,5; 1; 2; 3 detik, 6 frame tersebar, frame terakhir
  seam.jpg           3 frame terakhir + 3 frame pertama (sambungan loop Shorts)
  still-*.jpg        frame tengah dari setiap bagian diam yang kena peringatan atau gagal
  report.json        semua angka dan status

Status: FAIL = wajib diperbaiki lalu render ulang; WARN = lihat frame-nya dan putuskan.
Exit code 0 kalau tidak ada FAIL, 1 kalau ada FAIL.
Butuh ffmpeg, ffprobe, numpy, Pillow.
"""
import argparse, json, os, re, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

# Ambang (bisa diubah di satu tempat)
W_EXP, H_EXP, FPS_EXP = 1080, 1920, 30
STILL_PIX = 0.002        # frame dianggap "diam" kalau < 0,2% piksel berubah jelas dari frame sebelumnya
STILL_WARN_S = 0.5       # diam lebih dari ini: WARN (Cinetic: 15 frame)
STILL_FAIL_S = 1.5       # diam lebih dari ini: FAIL
STILL_SHARE_FAIL = 0.15  # total frame diam lebih dari 15% durasi: FAIL (Cinetic)
BLACK_LUMA = 12          # rata-rata kecerahan di bawah ini dan nyaris seragam = frame kosong
BLACK_FAIL_S = 0.2
SEAM_WARN = 28           # selisih rata-rata warna (0-255) layout frame terakhir vs pertama
CLIP_DB = -0.1           # puncak audio di atas ini = clipping
FONT = "/usr/share/fonts/truetype/google-fonts/ofl/firasans/FiraSans-Bold.ttf"

def run(cmd):
    return subprocess.run(cmd, capture_output=True, text=True)

def probe(path):
    r = run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", path])
    d = json.loads(r.stdout)
    v = next(s for s in d["streams"] if s["codec_type"] == "video")
    a = [s for s in d["streams"] if s["codec_type"] == "audio"]
    num, den = v["r_frame_rate"].split("/")
    return {
        "width": int(v["width"]), "height": int(v["height"]),
        "fps": round(int(num) / int(den), 3), "vcodec": v["codec_name"],
        "duration": float(d["format"]["duration"]),
        "audio": bool(a), "acodec": a[0]["codec_name"] if a else None,
    }

def frames_small(path, w=108, h=192):
    """Semua frame dalam ukuran kecil RGB (cukup untuk mengukur gerakan, hemat memori)."""
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-vf", f"scale={w}:{h}:flags=area",
                        "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True)
    a = np.frombuffer(r.stdout, np.uint8)
    return a.reshape(-1, h, w, 3)

def grab(path, idx, w=270):
    """Frame ukuran penuh berdasarkan nomor frame (aman untuk frame terakhir)."""
    import tempfile
    idx = sorted(set(int(i) for i in idx))
    sel = "+".join(f"eq(n\\,{i})" for i in idx)
    with tempfile.TemporaryDirectory() as td:
        subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-vf", f"select='{sel}',scale={w}:-2",
                        "-fps_mode", "passthrough", os.path.join(td, "%04d.png")], check=True)
        files = sorted(os.listdir(td))
        return {i: Image.open(os.path.join(td, fn)).convert("RGB") for i, fn in zip(idx, files)}

def runs(mask):
    """Daftar (awal, panjang) untuk bagian True yang berurutan."""
    out, start = [], None
    for i, m in enumerate(list(mask) + [False]):
        if m and start is None: start = i
        if not m and start is not None: out.append((start, i - start)); start = None
    return out

def sheet(path, idx, out, cols, labels, w=270):
    try: font = ImageFont.truetype(FONT, 22)
    except OSError: font = ImageFont.load_default()
    got = grab(path, idx, w)
    ims = [got[int(i)] for i in idx]
    h = ims[0].height
    rows = (len(ims) + cols - 1) // cols
    canvas = Image.new("RGB", (cols * (w + 8) + 8, rows * (h + 40) + 8), (20, 20, 20))
    d = ImageDraw.Draw(canvas)
    for i, im in enumerate(ims):
        x, y = 8 + (i % cols) * (w + 8), 8 + (i // cols) * (h + 40)
        canvas.paste(im, (x, y + 32))
        d.text((x, y + 4), labels[i], fill=(255, 214, 0), font=font)
    canvas.save(out, quality=88)

def audio_check(path):
    r = run(["ffmpeg", "-v", "info", "-i", path, "-af", "volumedetect,ebur128=peak=true", "-f", "null", "-"])
    txt = r.stderr
    mx = re.search(r"max_volume:\s*(-?[\d.]+) dB", txt)
    lufs = re.findall(r"I:\s*(-?[\d.]+) LUFS", txt)
    r2 = run(["ffmpeg", "-v", "info", "-i", path, "-af", "silencedetect=noise=-40dB:d=1.0", "-f", "null", "-"])
    starts = [float(x) for x in re.findall(r"silence_start: (-?[\d.]+)", r2.stderr)]
    ends = [float(x) for x in re.findall(r"silence_end: (-?[\d.]+)", r2.stderr)]
    return {"max_db": float(mx.group(1)) if mx else None,
            "lufs": float(lufs[-1]) if lufs else None,
            "silences": [[round(s, 2), round(e, 2)] for s, e in zip(starts, ends + [None] * len(starts)) if e]}

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video"); ap.add_argument("--out", default="check")
    ap.add_argument("--min", type=float, default=25); ap.add_argument("--max", type=float, default=38)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    res, items = {}, []
    def add(status, name, msg): items.append({"status": status, "cek": name, "detail": msg})

    p = probe(a.video); res["probe"] = p
    ok = p["width"] == W_EXP and p["height"] == H_EXP
    add("PASS" if ok else "FAIL", "ukuran", f'{p["width"]}x{p["height"]} (harus {W_EXP}x{H_EXP})')
    add("PASS" if abs(p["fps"] - FPS_EXP) < 0.1 else "FAIL", "fps", f'{p["fps"]} (harus {FPS_EXP})')
    add("PASS" if p["vcodec"] == "h264" else "FAIL", "codec video", p["vcodec"])
    add("PASS" if a.min <= p["duration"] <= a.max else "FAIL", "durasi",
        f'{p["duration"]:.2f} detik (batas {a.min:g} sampai {a.max:g})')
    add("PASS" if p["audio"] and p["acodec"] == "aac" else "FAIL", "audio", f'stream audio: {p["acodec"]}')

    f = frames_small(a.video); n = len(f); fps = p["fps"] or FPS_EXP
    g = f.astype(np.int16).mean(axis=3)
    step = np.r_[1.0, (np.abs(np.diff(g, axis=0)) > 8).mean(axis=(1, 2))]   # porsi piksel berubah per frame
    still = step < STILL_PIX
    srun = [(s, l) for s, l in runs(still) if l / fps > STILL_WARN_S]
    share = still.mean()
    worst = max((l for _, l in srun), default=0) / fps
    res["still"] = {"share": round(float(share), 3), "runs": [[round(s / fps, 2), round(l / fps, 2)] for s, l in srun]}
    if srun:
        mids = [s + l // 2 for s, l in srun]
        got = grab(a.video, mids, 540)
        for (s, l), m in zip(srun, mids):
            got[m].save(os.path.join(a.out, f"still-{s / fps:05.1f}s.jpg"), quality=85)
    st = "FAIL" if worst > STILL_FAIL_S else ("WARN" if srun else "PASS")
    add(st, "frame diam berturut", "tidak ada" if not srun else
        "; ".join(f"{s / fps:.1f}s selama {l / fps:.1f}s" for s, l in srun) + f" (FAIL kalau > {STILL_FAIL_S}s)")
    add("FAIL" if share > STILL_SHARE_FAIL else "PASS", "porsi frame diam",
        f"{share:.0%} dari video (FAIL kalau > {STILL_SHARE_FAIL:.0%})")
    first_move = next((i for i in range(1, n) if step[i] >= STILL_PIX), n)
    add("PASS" if first_move / fps <= 0.5 else "FAIL", "gerakan awal",
        f"gerakan pertama di {first_move / fps:.2f}s (harus <= 0,5s)")

    black = (g.mean(axis=(1, 2)) < BLACK_LUMA) & (g.std(axis=(1, 2)) < 6)
    brun = [(s, l) for s, l in runs(black) if l / fps > BLACK_FAIL_S]
    add("FAIL" if brun or black[0] else "PASS", "frame kosong/hitam",
        "frame pertama kosong" if black[0] else ("tidak ada" if not brun else
        "; ".join(f"{s / fps:.1f}s selama {l / fps:.1f}s" for s, l in brun)))

    lay = lambda im: np.asarray(Image.fromarray(im).resize((27, 48), Image.BOX), np.float32)
    seam = float(np.abs(lay(f[-1]) - lay(f[0])).mean())
    res["seam"] = round(seam, 1)
    add("PASS" if seam <= SEAM_WARN else "WARN", "loop menyambung",
        f"selisih layout frame terakhir vs pertama {seam:.0f} (WARN kalau > {SEAM_WARN}); lihat seam.jpg")

    au = audio_check(a.video); res["audio"] = au
    if au["max_db"] is not None:
        add("FAIL" if au["max_db"] > CLIP_DB else ("WARN" if au["max_db"] > -1.5 else "PASS"),
            "clipping audio", f'puncak {au["max_db"]} dB (WARN di atas -1,5; FAIL di atas {CLIP_DB})')
    if au["lufs"] is not None:
        add("PASS" if -20 <= au["lufs"] <= -11 else "WARN", "kekerasan suara", f'{au["lufs"]} LUFS (target sekitar -16)')
    early = [s for s in au["silences"] if s[0] < 0.5]
    mid = [s for s in au["silences"] if s[0] >= 0.5 and s[1] < p["duration"] - 3]
    add("FAIL" if early else "PASS", "suara di awal", "sunyi di awal " + str(early) if early else "narasi/suara ada sejak awal")
    add("WARN" if mid else "PASS", "sunyi di tengah", str(mid) if mid else "tidak ada sunyi > 1 detik")

    L = n - 1
    spread = [round(L * k / 7) for k in range(1, 7)]
    idx = [0, round(0.5 * fps), round(fps), round(2 * fps), round(3 * fps)] + spread + [L]
    names = ["0s", "0,5s", "1s", "2s", "3s"] + [f"{i / fps:.1f}s" for i in spread] + ["akhir"]
    sheet(a.video, idx, os.path.join(a.out, "contact-sheet.jpg"), 6, names)
    sheet(a.video, [L - 2, L - 1, L, 0, 1, 2], os.path.join(a.out, "seam.jpg"), 6,
          ["akhir-2", "akhir-1", "akhir", "awal", "awal+1", "awal+2"])

    res["items"] = items
    res["result"] = "FAIL" if any(i["status"] == "FAIL" for i in items) else (
        "WARN" if any(i["status"] == "WARN" for i in items) else "PASS")
    json.dump(res, open(os.path.join(a.out, "report.json"), "w"), indent=1, ensure_ascii=False)
    for i in items: print(f'[{i["status"]}] {i["cek"]}: {i["detail"]}')
    print(f'HASIL: {res["result"]}  (lihat {a.out}/contact-sheet.jpg dan {a.out}/seam.jpg)')
    sys.exit(1 if res["result"] == "FAIL" else 0)

if __name__ == "__main__":
    main()
