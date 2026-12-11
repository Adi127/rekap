import bpy, bmesh, math, sys, os, time
from mathutils import Vector

FONT = "/usr/share/fonts/truetype/google-fonts/ofl/firasans/FiraSans-Black.ttf"
W, H = 640, 960
GREEN = (0.0, 0.85, 0.0)   # warna kunci jersey, diganti warna tim saat compositing


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, col, rough=0.5, emit=0.0, sss=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*col, 1)
    b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = (*col, 1)
        b.inputs["Emission Strength"].default_value = emit
    if sss:
        b.inputs["Subsurface Weight"].default_value = sss
        b.inputs["Subsurface Radius"].default_value = (0.3, 0.12, 0.08)
        b.inputs["Subsurface Scale"].default_value = 0.08
    return m


def scarf_mat():
    m = bpy.data.materials.new("scarf"); m.use_nodes = True
    nt = m.node_tree; n = nt.nodes; l = nt.links
    b = n["Principled BSDF"]; b.inputs["Roughness"].default_value = 0.8
    tc = n.new("ShaderNodeTexCoord")
    sep = n.new("ShaderNodeSeparateXYZ")
    at = n.new("ShaderNodeMath"); at.operation = "ARCTAN2"
    mul = n.new("ShaderNodeMath"); mul.operation = "MULTIPLY"; mul.inputs[1].default_value = 7 / math.pi
    fr = n.new("ShaderNodeMath"); fr.operation = "PINGPONG"; fr.inputs[1].default_value = 1.0
    gt = n.new("ShaderNodeMath"); gt.operation = "GREATER_THAN"; gt.inputs[1].default_value = 0.5
    mix = n.new("ShaderNodeMix"); mix.data_type = "RGBA"
    mix.inputs[6].default_value = (0.12, 0.42, 0.85, 1)
    mix.inputs[7].default_value = (0.78, 0.40, 0.18, 1)
    l.new(tc.outputs["Object"], sep.inputs[0])
    l.new(sep.outputs[1], at.inputs[0]); l.new(sep.outputs[0], at.inputs[1])
    l.new(at.outputs[0], mul.inputs[0]); l.new(mul.outputs[0], fr.inputs[0])
    l.new(fr.outputs[0], gt.inputs[0]); l.new(gt.outputs[0], mix.inputs[0])
    l.new(mix.outputs[2], b.inputs["Base Color"])
    return m


def stripe_mat():
    m = bpy.data.materials.new("scarftail"); m.use_nodes = True
    nt = m.node_tree; n = nt.nodes; l = nt.links
    b = n["Principled BSDF"]; b.inputs["Roughness"].default_value = 0.8
    tc = n.new("ShaderNodeTexCoord"); sep = n.new("ShaderNodeSeparateXYZ")
    mul = n.new("ShaderNodeMath"); mul.operation = "MULTIPLY"; mul.inputs[1].default_value = 4.0
    fr = n.new("ShaderNodeMath"); fr.operation = "PINGPONG"; fr.inputs[1].default_value = 1.0
    gt = n.new("ShaderNodeMath"); gt.operation = "GREATER_THAN"; gt.inputs[1].default_value = 0.5
    mix = n.new("ShaderNodeMix"); mix.data_type = "RGBA"
    mix.inputs[6].default_value = (0.12, 0.42, 0.85, 1)
    mix.inputs[7].default_value = (0.78, 0.40, 0.18, 1)
    l.new(tc.outputs["Object"], sep.inputs[0]); l.new(sep.outputs[2], mul.inputs[0])
    l.new(mul.outputs[0], fr.inputs[0]); l.new(fr.outputs[0], gt.inputs[0])
    l.new(gt.outputs[0], mix.inputs[0]); l.new(mix.outputs[2], b.inputs["Base Color"])
    return m


def empty(name, loc, parent=None):
    o = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(o)
    o.location = loc; o.parent = parent; return o


def obj(kind, loc, scale=(1, 1, 1), rot=(0, 0, 0), m=None, parent=None, **kw):
    f = {"sphere": bpy.ops.mesh.primitive_uv_sphere_add,
         "cyl": bpy.ops.mesh.primitive_cylinder_add,
         "torus": bpy.ops.mesh.primitive_torus_add,
         "cube": bpy.ops.mesh.primitive_cube_add}[kind]
    if kind == "sphere":
        kw.setdefault("segments", 48); kw.setdefault("ring_count", 24)
    if kind == "cyl":
        kw.setdefault("vertices", 40)
    f(location=(0, 0, 0), **kw)
    o = bpy.context.object
    o.scale = scale; o.rotation_euler = rot
    if m: o.data.materials.append(m)
    bpy.ops.object.shade_smooth()
    o.parent = parent; o.location = loc
    return o


def bevel(o, w=0.08, seg=4):
    md = o.modifiers.new("b", "BEVEL"); md.width = w; md.segments = seg
    o.modifiers.new("ws", "WEIGHTED_NORMAL")


def curve(name, pts, m, parent, depth=0.045):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"
    cu.bevel_depth = depth; cu.bevel_resolution = 4; cu.use_fill_caps = True
    sp = cu.splines.new("BEZIER"); sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts):
        bp.co = p; bp.handle_left_type = bp.handle_right_type = "AUTO"
    o = bpy.data.objects.new(name, cu); bpy.context.collection.objects.link(o)
    o.data.materials.append(m); o.parent = parent
    return o


def build():
    reset()
    sc = bpy.context.scene
    M = dict(
        skin=mat("skin", (0.80, 0.50, 0.34), 0.55, sss=0.15),
        shirt=mat("shirt", GREEN, 0.6),
        shorts=mat("shorts", (0.015, 0.02, 0.06), 0.6),
        hair=mat("hair", (0.06, 0.04, 0.03), 0.45),
        white=mat("white", (0.97, 0.97, 0.97), 0.25),
        pupil=mat("pupil", (0.03, 0.03, 0.05), 0.15),
        shine=mat("shine", (1, 1, 1), 0.1, emit=3.0),
        mouth=mat("mouth", (0.25, 0.04, 0.05), 0.5),
        blush=mat("blush", (1.0, 0.35, 0.4), 0.6),
        tear=mat("tear", (0.3, 0.65, 1.0), 0.05, emit=1.2),
        shoe=mat("shoe", (0.95, 0.95, 0.95), 0.35),
        sole=mat("sole", (0.15, 0.15, 0.18), 0.5),
        num=mat("num", (1, 1, 1), 0.4),
        steam=mat("steam", (0.85, 0.85, 0.9), 0.6),
    )
    scarf = scarf_mat(); tail = stripe_mat()

    root = empty("root", (0, 0, 0))
    body = empty("body", (0, 0, 0), root)
    # kaki dan sepatu
    for x in (-0.3, 0.3):
        obj("cyl", (x, 0, 0.55), (0.17, 0.17, 0.32), m=M["skin"], parent=body)
        obj("cyl", (x, 0, 0.36), (0.18, 0.18, 0.12), m=M["white"], parent=body)
        s = obj("sphere", (x, -0.1, 0.15), (0.24, 0.36, 0.16), m=M["shoe"], parent=body)
        obj("cyl", (x, -0.1, 0.03), (0.24, 0.36, 0.03), m=M["sole"], parent=body)
    # celana
    sh = obj("cyl", (0, 0, 1.08), (0.6, 0.5, 0.2), m=M["shorts"], parent=body); bevel(sh, 0.08)
    for x in (-0.3, 0.3):
        lg = obj("cyl", (x, 0, 0.86), (0.25, 0.25, 0.16), m=M["shorts"], parent=body); bevel(lg, 0.05)
    # badan jersey
    obj("sphere", (0, 0, 1.75), (0.82, 0.68, 0.92), m=M["shirt"], parent=body)
    # nomor 12
    bpy.ops.object.text_add(location=(0, 0, 0))
    t = bpy.context.object; t.data.body = "12"
    t.data.font = bpy.data.fonts.load(FONT)
    t.data.align_x = "CENTER"; t.data.align_y = "CENTER"; t.data.size = 0.62; t.data.extrude = 0.025
    t.data.materials.append(M["num"])
    bpy.ops.object.convert(target="MESH")
    t = bpy.context.object
    t.rotation_euler = (math.radians(90), 0, 0)
    t.parent = body; t.location = (0, -0.72, 1.72)
    sw = t.modifiers.new("sw", "SHRINKWRAP"); sw.wrap_method = "PROJECT"
    sw.use_project_y = True; sw.use_negative_direction = True; sw.use_positive_direction = True
    sw.target = [o for o in body.children if o.name.startswith("Sphere") and abs(o.location.z - 1.75) < 0.01][0]
    sw.offset = 0.012
    sw.wrap_mode = "OUTSIDE_SURFACE"

    # lengan
    arms = {}
    for side, x in (("L", -0.74), ("R", 0.74)):
        p = empty("arm" + side, (x, 0, 2.18), body)
        obj("sphere", (0, 0, -0.05), (0.27, 0.27, 0.27), m=M["shirt"], parent=p)
        obj("cyl", (0, 0, -0.25), (0.24, 0.24, 0.22), m=M["shirt"], parent=p)
        obj("cyl", (0, 0, -0.62), (0.13, 0.13, 0.28), m=M["skin"], parent=p)
        obj("sphere", (0, 0, -0.95), (0.2, 0.18, 0.21), m=M["skin"], parent=p)
        arms[side] = p

    # syal
    obj("torus", (0, 0, 2.47), (1, 1, 1.1), m=scarf, parent=body,
        major_radius=0.56, minor_radius=0.19, major_segments=64, minor_segments=24)
    for x, r in ((-0.42, 0.18), (-0.2, 0.05)):
        tl = obj("cube", (x, -0.58, 2.12), (0.1, 0.05, 0.3), (0.2, r, 0), m=tail, parent=body)
        bevel(tl, 0.04, 3)

    # kepala
    head = empty("head", (0, 0, 2.5), body)
    HC = Vector((0, 0, 0.85))   # pusat kepala relatif pivot leher
    R = 1.0
    obj("sphere", HC, (1.0, 0.96, 0.98), m=M["skin"], parent=head)
    for x in (-1.0, 1.0):
        obj("sphere", HC + Vector((x, 0.05, 0.0)), (0.17, 0.1, 0.22), m=M["skin"], parent=head)
    # rambut
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=1.06, location=(0, 0, 0))
    hr = bpy.context.object
    bm = bmesh.new(); bm.from_mesh(hr.data)
    kill = [v for v in bm.verts if (v.co.z < 0.56 and v.co.y < 0.25) or (v.co.z < -0.15)]
    bmesh.ops.delete(bm, geom=kill, context="VERTS"); bm.to_mesh(hr.data); bm.free()
    sol = hr.modifiers.new("s", "SOLIDIFY"); sol.thickness = 0.06
    hr.data.materials.append(M["hair"]); bpy.ops.object.shade_smooth()
    hr.parent = head; hr.location = HC + Vector((0, 0.04, 0.06))
    # jambul
    obj("sphere", HC + Vector((0.15, -0.55, 0.92)), (0.38, 0.28, 0.18), (0.4, 0.3, 0), m=M["hair"], parent=head)

    def surf(x, z, off=0.0):
        y = -math.sqrt(max(0.0, 1 - x * x - z * z)) * 0.96
        return HC + Vector((x, y - off, z))

    face = {}
    eyes = []
    for x in (-0.34, 0.34):
        e = empty("eye", surf(x, 0.08, -0.02), head)
        w = obj("sphere", (0, 0, 0), (0.21, 0.12, 0.25), m=M["white"], parent=e)
        pu = obj("sphere", (0, -0.1, -0.02), (0.11, 0.06, 0.13), m=M["pupil"], parent=e)
        obj("sphere", (0.04, -0.15, 0.04), (0.035, 0.02, 0.035), m=M["shine"], parent=e)
        eyes.append((e, pu))
    face["eyes"] = eyes
    brows = []
    for x in (-0.34, 0.34):
        b = obj("cyl", surf(x, 0.36, 0.03), (0.065, 0.065, 0.16), (0, math.radians(90), 0), m=M["hair"], parent=head)
        brows.append(b)
    face["brows"] = brows
    obj("sphere", surf(0, -0.12, 0.01), (0.1, 0.08, 0.09), m=M["skin"], parent=head)
    blush = [obj("sphere", surf(x, -0.2, -0.01), (0.16, 0.05, 0.09), m=M["blush"], parent=head) for x in (-0.55, 0.55)]
    face["blush"] = blush

    def arc(pts):
        return [surf(x, z, 0.0) for x, z in pts]

    mouths = {
        "senang": curve("m_s", arc([(-0.3, -0.32), (-0.15, -0.43), (0, -0.46), (0.15, -0.43), (0.3, -0.32)]), M["mouth"], head, 0.055),
        "sedih": curve("m_d", arc([(-0.22, -0.48), (-0.1, -0.41), (0, -0.4), (0.1, -0.41), (0.22, -0.48)]), M["mouth"], head, 0.045),
        "marah": curve("m_m", arc([(-0.26, -0.5), (-0.12, -0.42), (0, -0.4), (0.12, -0.42), (0.26, -0.5)]), M["mouth"], head, 0.06),
    }
    o = obj("sphere", surf(0, -0.42, -0.02), (0.13, 0.06, 0.17), m=M["mouth"], parent=head)
    mouths["kaget"] = o
    face["mouths"] = mouths
    tears = [obj("sphere", surf(x, -0.05, 0.05), (0.08, 0.06, 0.12), m=M["tear"], parent=head) for x in (-0.4, 0.4)]
    face["tears"] = tears
    steams = [obj("sphere", HC + Vector((x, 0, 1.15)), (0.14, 0.14, 0.14), m=M["steam"], parent=head) for x in (-0.55, 0.55)]
    face["steam"] = steams

    # bayangan
    bpy.ops.mesh.primitive_circle_add(radius=2.2, fill_type='NGON', location=(0, 0, 0))
    bpy.context.object.is_shadow_catcher = True

    # lampu
    def light(t, loc, rot, e, size, col=(1, 1, 1), shadow=False):
        bpy.ops.object.light_add(type=t, location=loc, rotation=rot)
        L = bpy.context.object; L.data.energy = e; L.data.color = col; L.data.use_shadow = shadow
        if t == "AREA": L.data.size = size
        return L
    light("AREA", (-4, -6, 7), (math.radians(50), 0, math.radians(-30)), 950, 5, shadow=True)
    light("AREA", (5, -5, 3.5), (math.radians(70), 0, math.radians(45)), 260, 6, (0.8, 0.9, 1.0))
    light("AREA", (0, 6, 6), (math.radians(-130), 0, 0), 800, 3, (0.55, 0.75, 1.0))
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.25, 0.3, 0.45, 1)
    w.node_tree.nodes["Background"].inputs[1].default_value = 0.35

    bpy.ops.object.camera_add(location=(0, -9.2, 3.0), rotation=(math.radians(87.0), 0, 0))
    cam = bpy.context.object; cam.data.lens = 50; sc.camera = cam

    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"; sc.cycles.samples = 20; sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 4
    sc.render.film_transparent = True
    sc.render.resolution_x = W; sc.render.resolution_y = H; sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = "Standard"
    sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.color_mode = "RGBA"
    from bpy_extras.object_utils import world_to_camera_view
    bpy.context.view_layer.update()
    g = world_to_camera_view(sc, cam, Vector((0, 0, 0)))
    print("FEET_PX", g.x * W, (1 - g.y) * H, flush=True)
    return dict(root=root, body=body, head=head, arms=arms, face=face)


def pose(r, mood, f, n):
    ph = 2 * math.pi * f / n        # fase loop
    face = r["face"]
    root, body, head, arms = r["root"], r["body"], r["head"], r["arms"]
    root.location = (0, 0, 0); root.rotation_euler = (0, 0, 0); root.scale = (1, 1, 1)
    head.rotation_euler = (0, 0, 0)
    for k, m in face["mouths"].items(): m.hide_render = (k != mood)
    for b in face["blush"]: b.hide_render = mood not in ("senang", "marah")
    for t in face["tears"]: t.hide_render = mood != "sedih"
    for s in face["steam"]: s.hide_render = True
    eyes = face["eyes"]; brows = face["brows"]
    for e, pu in eyes: e.scale = (1, 1, 1); pu.scale = (0.11, 0.06, 0.13)
    base_b = math.radians(90)
    if mood == "senang":
        j = abs(math.sin(ph))
        root.location = (0, 0, 0.55 * j)
        sq = 1 - 0.08 * (1 - j)
        root.scale = (1 / sq ** 0.5, 1 / sq ** 0.5, sq)
        a = 2.5 + 0.25 * math.sin(2 * ph)
        arms["L"].rotation_euler = (0, a, 0); arms["R"].rotation_euler = (0, -a, 0)
        head.rotation_euler = (0, 0.08 * math.sin(ph), 0)
        for b, s in zip(brows, (1, -1)):
            b.rotation_euler = (0, base_b, 0); b.location.z = 0.85 + 0.38
        for e, pu in eyes: e.scale = (1, 1, 0.55)
    elif mood == "kaget":
        k = min(1.0, f / 6)
        root.location = (0.04 * math.sin(7 * ph), 0, 0.25 * k * (1 - 0.3 * abs(math.sin(ph))))
        a = 2.2 * k + 0.1 * math.sin(3 * ph)
        arms["L"].rotation_euler = (0, a, 0); arms["R"].rotation_euler = (0, -a, 0)
        head.rotation_euler = (-0.12 * k, 0, 0)
        for e, pu in eyes:
            e.scale = (1.18, 1, 1.2); pu.scale = (0.07, 0.06, 0.08)
        for b in brows:
            b.rotation_euler = (0, base_b, 0); b.location.z = 0.85 + 0.46
    elif mood == "marah":
        sh = 0.05 * math.sin(6 * ph)
        root.location = (sh, 0, 0)
        a = 0.75 + 0.18 * math.sin(4 * ph)
        arms["L"].rotation_euler = (0, a, 0); arms["R"].rotation_euler = (0, -a, 0)
        head.rotation_euler = (0.1, 0, 0.06 * math.sin(6 * ph))
        for b, s in zip(brows, (1, -1)):
            b.rotation_euler = (0, base_b + s * 0.45, 0); b.location.z = 0.85 + 0.30
        for e, pu in eyes: e.scale = (1, 1, 0.8)
        for i, s in enumerate(face["steam"]):
            q = (f / n + i * 0.5) % 1.0
            s.location.z = 0.85 + 1.1 + 0.7 * q
            s.scale = (0.1 + 0.18 * q,) * 3
    elif mood == "sedih":
        root.location = (0, 0, 0)
        a = 0.12
        arms["L"].rotation_euler = (0.15, a, 0); arms["R"].rotation_euler = (0.15, -a, 0)
        head.rotation_euler = (0.22, 0.1 * math.sin(ph), 0)
        root.rotation_euler = (0, 0.04 * math.sin(ph), 0)
        for b, s in zip(brows, (-1, 1)):
            b.rotation_euler = (0, base_b + s * 0.4, 0); b.location.z = 0.85 + 0.36
        for e, pu in eyes: pu.location.z = -0.06
        for i, t in enumerate(face["tears"]):
            q = (f / n + i * 0.5) % 1.0
            t.location.z = 0.85 - 0.12 - 0.55 * q
            t.location.y = -0.97 - 0.12 * q
    if mood != "sedih":
        for e, pu in eyes: pu.location.z = -0.02


if __name__ == "__main__":
    mode = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "stills"
    out = "/home/claude/tes3d/out"; os.makedirs(out, exist_ok=True)
    r = build()
    sc = bpy.context.scene
    N = 36
    if mode == "stills":
        for mood, f in (("senang", 9), ("kaget", 12), ("marah", 5), ("sedih", 8)):
            pose(r, mood, f, N)
            sc.render.filepath = f"{out}/still_{mood}.png"
            t = time.time(); bpy.ops.render.render(write_still=True); print("T", mood, time.time() - t, flush=True)
    else:
        moods = mode.split(",")
        for mood in moods:
            os.makedirs(f"{out}/{mood}", exist_ok=True)
            for f in range(N):
                p = f"{out}/{mood}/{f:02d}.png"
                if os.path.exists(p): continue
                pose(r, mood, f, N)
                sc.render.filepath = p + ".tmp.png"
                bpy.ops.render.render(write_still=True)
                os.rename(p + ".tmp.png", p)
                print("F", mood, f, flush=True)
