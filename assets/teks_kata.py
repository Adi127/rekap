"""Caption per kata yang ikut suara narasi, untuk Shorts Lagi Rame.

Diadaptasi dari skill "captions" di github.com/fahniazz/claude-shorts-skills (MIT), dibakar langsung ke video
(bukan klip green screen) dan digambar dengan cairo.

Pakai:
    from narasi import buat_narasi
    from teks_kata import buat_potongan, gambar_caption, cek_zona_aman
    info = buat_narasi([...], "narasi.wav", mesin="edge")
    pot = buat_potongan(info["kata"], info["baris"])          # 2-3 kata per caption
    print(cek_zona_aman(pot))                                  # [] = aman
    # di setiap frame (t = detik video, ctx = cairocffi Context 1080x1920):
    gambar_caption(ctx, t, pot, kunci={"city", "chelsea"}, y=0.62)

Aturan tampilan (dari skill asli, sudah terbukti di channel jutaan views):
- HURUF BESAR putih, outline hitam tebal, bayangan hitam keras ke kanan bawah (tanpa blur).
- 2 sampai 3 kata per caption. Caption tidak melewati akhir kalimat atau jeda suara, tidak berakhir dengan
  kata sambung (yang, di, dan, ...), dan tidak memotong nama (pakai jaga={"Crystal Palace", ...}).
- Muncul tepat saat kata pertamanya diucapkan dengan pop 5 frame (0,85 -> 1,06 -> 1), bertahan sampai caption
  berikutnya; setelah jeda suara hilang 0,25 detik setelah kata terakhir.
- Kata kunci (kunci=...) berwarna kuning #FFD600, sisanya putih.
- Zona aman Shorts: kanan 16 % (tombol), bawah 25 % (judul/channel), atas 8 % (bar). Lebar maksimal 62 % (puncak pop 1,06 tetap di luar tombol kanan).
"""
import math, re

LEM = {"yang", "di", "ke", "dari", "dan", "atau", "dengan", "untuk", "buat", "itu", "ini", "si", "sang", "para",
       "juga", "aja", "pun", "ya", "kan", "the", "of", "a", "an", "to", "dalam", "pada", "oleh", "jadi", "tapi"}
W, H = 1080, 1920
FONT = "Fira Sans Black"
SAFE_KANAN, SAFE_BAWAH, SAFE_ATAS = 0.16, 0.25, 0.08


def _bersih(w):
    return re.sub(r"[^\w\-']", "", w.lower())


def buat_potongan(kata, baris=None, maks_kata=3, jeda=0.30, tahan=0.25, jaga=(), ukuran=0.040, lebar_maks=0.62):
    """kata: [(kata, mulai, selesai)], baris: info["baris"] (batas kalimat). Hasil: list dict teks/mulai/selesai/kata."""
    batas = sorted(b[2] for b in (baris or []))
    jaga_l = [tuple(_bersih(x) for x in j.split()) for j in jaga]
    import cairocffi as cairo
    _ctx = cairo.Context(cairo.ImageSurface(cairo.FORMAT_ARGB32, 10, 10))

    def terlalu_lebar(grup):
        return _ukur(_ctx, " ".join(g[0] for g in grup).upper(), ukuran * H)[4] * 1.06 > lebar_maks * W

    def akhir_kalimat(i):
        if i + 1 >= len(kata):
            return True
        e, s_next = kata[i][2], kata[i + 1][1]
        return (s_next - e) >= jeda or any(e - 0.05 <= b <= s_next + 0.05 for b in batas)

    # kelompokkan per frasa (dipisah jeda / akhir kalimat)
    frasa, cur = [], []
    for i, k in enumerate(kata):
        cur.append(k)
        if akhir_kalimat(i):
            frasa.append(cur); cur = []
    if cur:
        frasa.append(cur)

    pot = []
    for f in frasa:
        i = 0
        while i < len(f):
            n = min(maks_kata, len(f) - i)
            # jangan sisakan 1 kata sendirian di akhir frasa kalau bisa dibagi 2+2
            if len(f) - i == maks_kata + 1:
                n = 2
            # jangan memotong nama yang dijaga: perpanjang (maks +1 kata) atau potong sebelum nama
            for j in jaga_l:
                L = len(j)
                for st in range(i, i + n):
                    if st + L > i + n and tuple(_bersih(x[0]) for x in f[st:st + L]) == j:
                        n = (st + L - i) if (st + L - i) <= maks_kata + 1 else (st - i or L)
                        break
            # jangan terlalu lebar: kurangi kata daripada mengecilkan huruf
            while n > 1 and terlalu_lebar(f[i:i + n]):
                n -= 1
            # hindari satu kata tersisa sendirian di akhir frasa
            if len(f) - (i + n) == 1 and n >= 2 and not terlalu_lebar(f[i + n - 1:]):
                n -= 1
            # jangan berakhir dengan kata sambung
            while n > 1 and i + n < len(f) and _bersih(f[i + n - 1][0]) in LEM:
                n -= 1
            grup = f[i:i + n]
            pot.append({"teks": " ".join(g[0] for g in grup).upper(), "mulai": grup[0][1],
                        "selesai": grup[-1][2], "kata": [g[0] for g in grup], "akhir_frasa": i + n >= len(f)})
            i += n
    # waktu tampil: sampai caption berikutnya, atau +tahan setelah jeda
    for a, b in zip(pot, pot[1:] + [None]):
        if b is None or a["akhir_frasa"]:
            a["sampai"] = a["selesai"] + tahan if b is None else min(b["mulai"], a["selesai"] + tahan)
        else:
            a["sampai"] = b["mulai"]
    return pot


def _ukur(ctx, teks, ukuran):
    ctx.select_font_face(FONT, 0, 1)
    ctx.set_font_size(ukuran)
    return ctx.text_extents(teks)


def gambar_caption(ctx, t, pot, kunci=(), y=0.62, ukuran=0.040, lebar_maks=0.62, fps=30):
    """Gambar caption yang aktif di detik t. y = posisi tengah huruf (bagian tinggi frame)."""
    aktif = next((p for p in pot if p["mulai"] <= t < p["sampai"]), None)
    if not aktif:
        return
    kunci_l = {_bersih(k) for k in kunci}
    sz = ukuran * H
    # perkecil kalau terlalu lebar
    full = aktif["teks"]
    ext = _ukur(ctx, full, sz)
    if ext[4] > lebar_maks * W:
        sz *= lebar_maks * W / ext[4]
    # pop 0.85 -> 1.06 -> 1 dalam 5 frame
    fr = (t - aktif["mulai"]) * fps
    sk = 1.0 if fr >= 5 else (0.85 + 0.21 * fr / 3 if fr < 3 else 1.06 - 0.06 * (fr - 3) / 2)
    sz *= sk
    ctx.save()
    ctx.select_font_face(FONT, 0, 1)
    ctx.set_font_size(sz)
    kata = [k.upper() for k in aktif["kata"]]
    spasi = ctx.text_extents(" ")[4]
    lebar = [ctx.text_extents(k)[4] for k in kata]
    total = sum(lebar) + spasi * (len(kata) - 1)
    x0 = (W - total) / 2
    cap_h = ctx.text_extents("H")[3]
    yb = y * H + cap_h / 2
    garis = sz * 0.16
    bayang = sz * 0.07
    x = x0
    for k, lw in zip(kata, lebar):
        warna = (1.0, 0.839, 0.0) if _bersih(k) in kunci_l else (1.0, 1.0, 1.0)
        # bayangan keras
        ctx.move_to(x + bayang, yb + bayang); ctx.text_path(k)
        ctx.set_source_rgb(0, 0, 0); ctx.set_line_width(garis); ctx.set_line_join(1)
        ctx.stroke_preserve(); ctx.fill()
        # outline + isi
        ctx.move_to(x, yb); ctx.text_path(k)
        ctx.set_source_rgb(0, 0, 0); ctx.set_line_width(garis); ctx.stroke_preserve()
        ctx.set_source_rgb(*warna); ctx.fill()
        x += lw + spasi
    ctx.restore()


def cek_zona_aman(pot, y=0.62, ukuran=0.040, lebar_maks=0.62):
    """Kembalikan daftar peringatan caption yang keluar dari zona aman Shorts (pada puncak pop 1.06)."""
    import cairocffi as cairo
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, 10, 10)
    ctx = cairo.Context(s)
    out = []
    for p in pot:
        sz = ukuran * H
        e = _ukur(ctx, p["teks"], sz)
        if e[4] > lebar_maks * W:
            sz *= lebar_maks * W / e[4]
        e = _ukur(ctx, p["teks"], sz * 1.06)
        x1 = (W + e[4]) / 2
        atas, bawah = y * H - e[3] / 2, y * H + e[3] / 2 + sz * 0.1
        if x1 > (1 - SAFE_KANAN) * W or bawah > (1 - SAFE_BAWAH) * H or atas < SAFE_ATAS * H:
            out.append(f"PERINGATAN keluar zona aman Shorts: {p['teks']}")
    return out
