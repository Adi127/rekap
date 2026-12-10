import math, cairocffi as cairo

SKIN = (0.98, 0.80, 0.62); SKIN_D = (0.86, 0.64, 0.47)
HAIR = (0.16, 0.12, 0.10); OUT = (0.08, 0.10, 0.16)
BLUE = (0.353, 0.667, 0.922); COPPER = (0.784, 0.490, 0.294)
WHITE = (1, 1, 1); TEAR = (0.55, 0.80, 1.0)

def rr(ctx, x, y, w, h, r):
    ctx.new_sub_path()
    ctx.arc(x + w - r, y + r, r, -math.pi / 2, 0); ctx.arc(x + w - r, y + h - r, r, 0, math.pi / 2)
    ctx.arc(x + r, y + h - r, r, math.pi / 2, math.pi); ctx.arc(x + r, y + r, r, math.pi, 3 * math.pi / 2)
    ctx.close_path()

def fill_stroke(ctx, col, lw=6):
    ctx.set_source_rgb(*col); ctx.fill_preserve(); ctx.set_source_rgb(*OUT); ctx.set_line_width(lw); ctx.stroke()

def limb(ctx, pts, col, w):
    ctx.set_line_cap(cairo.LINE_CAP_ROUND); ctx.set_line_join(cairo.LINE_JOIN_ROUND)
    ctx.move_to(*pts[0])
    for p in pts[1:]: ctx.line_to(*p)
    ctx.set_source_rgb(*OUT); ctx.set_line_width(w + 12); ctx.stroke_preserve()
    ctx.set_source_rgb(*col); ctx.set_line_width(w); ctx.stroke()

def draw(ctx, cx, cy, s=1.0, mood='senang', shirt=(0.85, 0.15, 0.20), t=0.0):
    """Suporter maskot Lagi Rame. cx,cy = titik kaki tengah; s = skala."""
    ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s)
    bob = 0
    if mood == 'senang': bob = -abs(math.sin(t * 6)) * 60
    if mood == 'sedih': bob = 8
    ctx.translate(0, bob)
    # kaki
    lk = 18 * math.sin(t * 6) if mood == 'senang' else 0
    limb(ctx, [(-38, -150), (-44 - lk, -60), (-50 - lk, 0)], (0.15, 0.18, 0.28), 34)
    limb(ctx, [(38, -150), (44 + lk, -60), (50 + lk, 0)], (0.15, 0.18, 0.28), 34)
    for sx in (-1, 1):
        ctx.save(); ctx.translate(sx * (50 + (lk if sx > 0 else -lk)), 0)
        ctx.scale(1, 0.55); ctx.arc(sx * 12, 0, 30, 0, 2 * math.pi); ctx.restore()
        fill_stroke(ctx, WHITE, 5)
    # lengan (di belakang badan sebagian)
    wave = math.sin(t * 10) * 18
    if mood == 'senang':
        L = [(-70, -330), (-140, -420 + wave), (-150, -510 + wave)]; R = [(70, -330), (140, -420 - wave), (150, -510 - wave)]
    elif mood == 'kaget':
        L = [(-70, -330), (-150, -380), (-120, -470)]; R = [(70, -330), (150, -380), (120, -470)]
    elif mood == 'marah':
        L = [(-70, -330), (-150, -300), (-110, -250)]; R = [(70, -330), (150, -300), (110, -250)]
    else:  # sedih
        L = [(-70, -330), (-95, -250), (-60, -380)]; R = [(70, -330), (95, -250), (60, -380)]
    for arm in (L, R):
        limb(ctx, arm, shirt, 36)
    # badan (jersey)
    rr(ctx, -95, -380, 190, 240, 55); fill_stroke(ctx, shirt, 7)
    ctx.set_source_rgba(1, 1, 1, 0.9); ctx.select_font_face('Fira Sans', 0, 1); ctx.set_font_size(78)
    ext = ctx.text_extents('12'); ctx.move_to(-ext[2] / 2 - ext[0], -215); ctx.show_text('12'); ctx.new_path()
    # tangan
    ctx.new_path()
    for arm in (L, R):
        hx, hy = arm[-1]; ctx.arc(hx, hy, 26, 0, 2 * math.pi); fill_stroke(ctx, SKIN, 5)
    # syal channel (biru-tembaga)
    ctx.save(); ctx.translate(0, -385)
    for i in range(6):
        rr(ctx, -95 + i * 32, -18, 32, 36, 6); ctx.set_source_rgb(*(BLUE if i % 2 == 0 else COPPER)); ctx.fill()
    rr(ctx, -95, -18, 192, 36, 12); ctx.set_source_rgb(*OUT); ctx.set_line_width(5); ctx.stroke()
    ctx.restore()
    # kepala
    hy = -545
    shake = math.sin(t * 40) * 6 if mood in ('marah', 'kaget') else 0
    ctx.save(); ctx.translate(shake, hy)
    ctx.arc(-128, 10, 30, 0, 2 * math.pi); fill_stroke(ctx, SKIN_D, 5)
    ctx.arc(128, 10, 30, 0, 2 * math.pi); fill_stroke(ctx, SKIN_D, 5)
    ctx.arc(0, 0, 135, 0, 2 * math.pi); fill_stroke(ctx, SKIN, 7)
    # rambut
    ctx.move_to(-132, -20)
    ctx.curve_to(-140, -150, 140, -170, 132, -20)
    ctx.curve_to(90, -80, 40, -60, 20, -95); ctx.curve_to(-10, -60, -70, -90, -132, -20); ctx.close_path()
    fill_stroke(ctx, HAIR, 6)
    # pipi
    if mood in ('senang', 'marah'):
        for sx in (-1, 1):
            ctx.arc(sx * 78, 45, 22, 0, 2 * math.pi); ctx.set_source_rgba(0.95, 0.40, 0.40, 0.45 if mood == 'senang' else 0.7); ctx.fill()
    ctx.set_source_rgb(*OUT); ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    # mata & alis
    for sx in (-1, 1):
        ex = sx * 48
        if mood == 'senang':
            ctx.set_line_width(10); ctx.arc_negative(ex, 0, 20, -0.2, math.pi + 0.2) if False else ctx.arc(ex, 8, 20, math.pi + 0.3, 2 * math.pi - 0.3); ctx.stroke()
        elif mood == 'kaget':
            ctx.arc(ex, -2, 26, 0, 2 * math.pi); ctx.set_source_rgb(*WHITE); ctx.fill_preserve(); ctx.set_source_rgb(*OUT); ctx.set_line_width(6); ctx.stroke()
            ctx.arc(ex, -2, 9, 0, 2 * math.pi); ctx.fill()
            ctx.set_line_width(9); ctx.move_to(ex - 22, -55); ctx.line_to(ex + 22, -62 if sx > 0 else -48); ctx.stroke()
        elif mood == 'marah':
            ctx.arc(ex, 8, 13, 0, 2 * math.pi); ctx.fill()
            ctx.set_line_width(11); ctx.move_to(ex - sx * 26, -14); ctx.line_to(ex + sx * 26, -44); ctx.stroke()
        else:
            ctx.arc(ex, 10, 12, 0, 2 * math.pi); ctx.fill()
            ctx.set_line_width(9); ctx.move_to(ex - sx * 24, -42); ctx.line_to(ex + sx * 24, -22); ctx.stroke()
    # mulut
    ctx.set_line_width(9)
    if mood == 'senang':
        ctx.move_to(-55, 50); ctx.curve_to(-35, 120, 35, 120, 55, 50); ctx.close_path()
        ctx.set_source_rgb(0.55, 0.10, 0.12); ctx.fill_preserve(); ctx.set_source_rgb(*OUT); ctx.stroke()
    elif mood == 'kaget':
        ctx.save(); ctx.translate(0, 75); ctx.scale(1, 1.3); ctx.arc(0, 0, 24, 0, 2 * math.pi); ctx.restore()
        ctx.set_source_rgb(0.55, 0.10, 0.12); ctx.fill_preserve(); ctx.set_source_rgb(*OUT); ctx.stroke()
    elif mood == 'marah':
        rr(ctx, -45, 60, 90, 34, 10); ctx.set_source_rgb(*WHITE); ctx.fill_preserve(); ctx.set_source_rgb(*OUT); ctx.stroke()
        ctx.set_line_width(4); ctx.move_to(-45, 77); ctx.line_to(45, 77); ctx.stroke()
    else:
        ctx.move_to(-40, 95); ctx.curve_to(-20, 55, 20, 55, 40, 95); ctx.stroke()
        # air mata mengalir
        for sx in (-1, 1):
            for k in range(3):
                ph = (t * 1.6 + k / 3) % 1
                ty = 30 + ph * 140; a = 1 - ph
                ctx.save(); ctx.translate(sx * 52, ty)
                ctx.move_to(0, -18); ctx.curve_to(14, 0, 12, 16, 0, 16); ctx.curve_to(-12, 16, -14, 0, 0, -18)
                ctx.set_source_rgba(*TEAR, a); ctx.fill(); ctx.restore()
    ctx.restore()
    # simbol emosi
    if mood == 'marah':
        ctx.save(); ctx.translate(120 + shake, hy - 130); ctx.set_source_rgb(0.9, 0.15, 0.15); ctx.set_line_width(12)
        for a in range(4):
            ctx.save(); ctx.rotate(a * math.pi / 2); ctx.move_to(10, 10); ctx.curve_to(10, 30, 30, 30, 30, 10); ctx.stroke(); ctx.restore()
        ctx.restore()
    if mood == 'kaget':
        ctx.save(); ctx.translate(0, hy - 200); ctx.set_source_rgb(1, 0.84, 0)
        ctx.select_font_face('Fira Sans', 0, 1); ctx.set_font_size(120); ext = ctx.text_extents('!!')
        ctx.move_to(-ext[2] / 2, 0); ctx.text_path('!!'); ctx.fill_preserve(); ctx.set_source_rgb(*OUT); ctx.set_line_width(5); ctx.stroke(); ctx.restore()
    ctx.restore()
