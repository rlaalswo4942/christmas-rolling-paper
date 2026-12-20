# 배경(scene.py)과 장식(items.py)이 같이 쓰는 재질·조명·렌더 설정
import bpy, math

def reset(w, h, samples, transparent):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    try:
        prefs.compute_device_type = 'OPTIX'
        prefs.get_devices()
        for d in prefs.devices: d.use = d.type == 'OPTIX'
        s.cycles.device = 'GPU'
    except TypeError:
        s.cycles.device = 'CPU'
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.render.resolution_x, s.render.resolution_y = w, h
    s.render.film_transparent = transparent
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    s.render.use_persistent_data = True
    s.view_settings.view_transform = 'AgX'
    try: s.view_settings.look = 'AgX - Medium High Contrast'
    except TypeError as e: print('look', e)
    s.world = bpy.data.worlds.new('World')
    s.world.use_nodes = True
    return s

def mat(name, color, rough=.5, metal=0, emit=0, coat=0, sheen=0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Sheen Weight'].default_value = sheen
    b.inputs['Emission Color'].default_value = (*color, 1)
    b.inputs['Emission Strength'].default_value = emit
    return m

def bsdf(m): return next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')

def mesh(name, verts, faces, m=None, smooth=False):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    if smooth: me.shade_smooth()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if m: me.materials.append(m)
    return o

def lathe(name, prof, m, seg=64, a0=0, a1=2*math.pi):
    """prof=[(r,z)] 를 z축으로 돌린 면"""
    full = abs(a1 - a0 - 2*math.pi) < 1e-6; n = seg if full else seg + 1
    v = [(r*math.cos(a0+(a1-a0)*i/seg), r*math.sin(a0+(a1-a0)*i/seg), z) for r, z in prof for i in range(n)]
    f = [(j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i) for j in range(len(prof)-1) for i in range(seg)]
    return mesh(name, v, f, m, True)

def area(loc, target, size, power, color):
    from mathutils import Vector
    l = bpy.data.lights.new('area', 'AREA'); l.size = size; l.energy = power; l.color = color
    o = bpy.data.objects.new('area', l); bpy.context.scene.collection.objects.link(o)
    o.location = loc; o.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o

def camera(loc, target, lens):
    from mathutils import Vector
    c = bpy.data.cameras.new('cam'); c.lens = lens; c.clip_end = 500
    o = bpy.data.objects.new('cam', c); bpy.context.scene.collection.objects.link(o)
    o.location = loc; o.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = o
    return o

def star_mesh(name, R, r, depth, m, n=5):
    v = [(0, -depth, 0), (0, depth, 0)]
    for i in range(2*n):
        a = math.pi/2 + i*math.pi/n; q = R if i % 2 == 0 else r
        v.append((q*math.cos(a), 0, q*math.sin(a)))
    f = []
    for i in range(2*n):
        a, b = 2+i, 2+(i+1) % (2*n); f += [(0, a, b), (1, b, a)]
    return mesh(name, v, f, m)
