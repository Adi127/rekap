"""Maskot suporter Lagi Rame versi 3D (frame hasil render Blender).

Pakai persis seperti maskot 2D:
    from maskot3d import draw
    draw(ctx, cx, cy, s, mood, shirt, t)
ctx   : cairocffi Context (permukaan ARGB32)
cx,cy : titik kaki tengah dalam piksel
s     : skala, tinggi tokoh sekitar 690*s px (s 0,6 sampai 1,2)
mood  : 'senang' | 'kaget' | 'marah' | 'sedih'
shirt : warna jersey RGB 0..1 (warna tim, atau biru channel (0.353, 0.667, 0.922))
t     : detik sejak maskot muncul (animasi berulang tiap 1,2 detik)

Frame diambil dari folder maskot3d/ di sebelah file ini (isi maskot3d.tar.gz).
Kalau folder tidak ada, otomatis memakai maskot 2D (maskot.py) bila tersedia.
"""
import os
import numpy as np
import cv2
import cairocffi as cairo
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
DIR = os.environ.get("MASKOT3D_DIR", os.path.join(HERE, "maskot3d"))
FPS = 30
NFRAMES = 36
FEET = (320.0, 838.8)     # posisi kaki di frame 640x960
REST_H = 653.0            # tinggi tokoh diam di frame, piksel
MOODS = ("senang", "kaget", "marah", "sedih")

_raw = {}
_surf = {}


def _load(mood, i):
    k = (mood, i)
    if k not in _raw:
        a = np.asarray(Image.open(os.path.join(DIR, mood, f"{i:02d}.png")).convert("RGBA")).astype(np.float32)
        _raw[k] = a
    return _raw[k]


def _recolor(a, shirt):
    rgb = a[..., :3]; r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    m = np.clip((g - np.maximum(r, b) - 15.0) / 40.0, 0.0, 1.0)
    lum = np.clip(g / 215.0, 0.0, 1.4)[..., None]
    col = np.array(shirt, np.float32)
    new = np.clip(col[None, None, :] * 255.0 * lum + (lum - 1.0).clip(0) * 120.0, 0, 255)
    dsp = rgb.copy(); dsp[..., 1] = np.minimum(g, np.maximum(r, b))   # buang pantulan hijau
    out = dsp * (1 - m[..., None]) + new * m[..., None]
    light = 0.299 * col[0] + 0.587 * col[1] + 0.114 * col[2] > 0.62
    if light:
        # nomor 12 putih jadi navy di jersey terang
        seed = ((m > 0.5) & (a[..., 3] > 200)).astype(np.uint8)
        seed = cv2.erode(seed, np.ones((9, 9), np.uint8))
        near = cv2.dilate(seed, np.ones((35, 35), np.uint8)) > 0
        mn = rgb.min(axis=-1)
        sat = rgb.max(axis=-1) - mn
        wht = np.clip((mn - 150.0) / 60.0, 0, 1) * np.clip((40.0 - sat) / 20.0, 0, 1) * near * (1 - m)
        navy = np.array([20, 30, 70], np.float32)
        shade = (mn / 255.0)[..., None]
        out = out * (1 - wht[..., None]) + (navy * (0.6 + 0.5 * shade)) * wht[..., None]
    return np.concatenate([out, a[..., 3:4]], axis=-1)


def _surface(mood, i, shirt):
    key = (mood, i, tuple(round(c, 3) for c in shirt))
    if key in _surf:
        return _surf[key]
    a = _recolor(_load(mood, i), shirt)
    al = a[..., 3:4] / 255.0
    pre = (a[..., :3] * al).round().astype(np.uint8)
    bgra = np.dstack([pre[..., 2], pre[..., 1], pre[..., 0], a[..., 3].round().astype(np.uint8)])
    h, w = bgra.shape[:2]
    stride = cairo.ImageSurface.format_stride_for_width(cairo.FORMAT_ARGB32, w)
    buf = np.zeros((h, stride // 4, 4), np.uint8); buf[:, :w] = bgra
    s = cairo.ImageSurface.create_for_data(bytearray(buf.tobytes()), cairo.FORMAT_ARGB32, w, h, stride)
    if len(_surf) > 400:
        _surf.clear()
    _surf[key] = s
    return s


def available():
    return all(os.path.isfile(os.path.join(DIR, m, "00.png")) for m in MOODS)


def draw(ctx, cx, cy, s, mood, shirt=(0.353, 0.667, 0.922), t=0.0):
    if mood not in MOODS:
        mood = "senang"
    if not available():
        from maskot import draw as draw2d   # cadangan: maskot 2D
        return draw2d(ctx, cx, cy, s, mood, shirt, t)
    i = int(t * FPS) % NFRAMES
    surf = _surface(mood, i, shirt)
    k = 690.0 * s / REST_H
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(k, k)
    ctx.translate(-FEET[0], -FEET[1])
    ctx.set_source_surface(surf, 0, 0)
    ctx.get_source().set_filter(cairo.FILTER_GOOD)
    ctx.paint()
    ctx.restore()
