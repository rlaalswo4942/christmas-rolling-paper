# 장식 5종 × 색 3가지 × 24장면 렌더 (0번 장면 = 트리에 걸린 모습)
# blender -b --factory-startup -P items.py -- <출력폴더> <픽셀> <샘플> <장면 목록 또는 all> <종류,종류>
import bpy, math, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
out, PX, SPP, WHICH, KINDS = sys.argv[-5], int(sys.argv[-4]), int(sys.argv[-3]), sys.argv[-2], sys.argv[-1].split(',')
NF = 24
frames = range(NF) if WHICH == 'all' else [int(x) for x in WHICH.split(',')]
RED, GREEN, BLUE, GOLDC, WHITE, PINK = (.52, .012, .020), (.012, .16, .065), (.02, .10, .36), (.95, .50, .10), (.86, .84, .80), (.80, .20, .27)

def ease(t): t = min(1, max(0, t)); return t*t*(3-2*t)
def span(t, a, b): return ease((t-a)/(b-a))

def stage(scale):
    s = reset(PX, PX, SPP, True)
    s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'; s.view_settings.exposure = -.25
    bg = next(n for n in s.world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs['Color'].default_value = (.34, .36, .50, 1); bg.inputs['Strength'].default_value = .55
    area((-4, -5, 5), (0, 0, 0), 2.2, 520, (1, .86, .70)); area((4, 3, 3.5), (0, 0, 0), 2, 480, (.55, .72, 1))
    area((1.5, -6, -1), (0, 0, 0), 3, 70, (1, .75, .6))
    c = camera((0, -12, 1.9), (0, 0, 0), 50); c.data.type = 'ORTHO'; c.data.ortho_scale = scale
    return s

def color(m, c, emit=None):
    b = bsdf(m); b.inputs['Base Color'].default_value = (*c, 1)
    if emit is not None: b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = emit

def empty(loc=(0, 0, 0), parent=None):
    o = bpy.data.objects.new('e', None); bpy.context.scene.collection.objects.link(o); o.location = loc; o.parent = parent; return o
def own(o, p): o.parent = p; return o
def bx(c, d, m, bev=.02):
    x, y, z = (q/2 for q in d)
    v = [(a*x, b*y, e*z) for a in (-1, 1) for b in (-1, 1) for e in (-1, 1)]
    o = mesh('box', v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, True); o.location = c
    b = o.modifiers.new('bev', 'BEVEL'); b.width = bev; b.segments = 4; b.harden_normals = True
    return o
def band(pts, width, m, axis=(0, 1, 0), cyc=False):
    """점을 따라가는 납작한 리본"""
    from mathutils import Vector
    ax = Vector(axis)*width/2; v = []; n = len(pts)
    for p in pts: v += [tuple(Vector(p)-ax), tuple(Vector(p)+ax)]
    f = [(2*i, 2*i+1, (2*i+3) % (2*n), (2*i+2) % (2*n)) for i in range(n if cyc else n-1)]
    o = mesh('ribbon', v, f, m, True); k = o.modifiers.new('so', 'SOLIDIFY'); k.thickness = .022; return o
def bow(parent, m, sc=1, loops=4):
    b = empty(parent=parent); b.scale = (sc,)*3
    for rz, L, H, w in ((0, .46, .23, .20), (math.pi, .46, .23, .20), (1.25, .34, .20, .17), (1.25+math.pi, .34, .20, .17))[:loops]:
        P = []
        for i in range(29):
            a = 2*math.pi*i/28; q = .5-.5*math.cos(a); P.append((L*q, 0, .06+H*q**.5*.55+H*.62*math.sin(a)*q**.6))
        o = own(band(P, w, m), b); o.rotation_euler = (0, 0, rz+.25)
    for rz in (-.55, -2.35):
        P = [(.05+.50*i/10, 0, .05-.05*(i/10)**2+.035*math.sin(i*.7)) for i in range(11)]; o = own(band(P, .16, m), b); o.rotation_euler = (0, 0, rz)
    k = own(lathe('knot', [(.001, 0), (.075, .02), (.10, .09), (.075, .16), (.001, .18)], m, 24), b); k.location = (0, 0, .02)
    return b

def gift():
    s = stage(2.75); root = empty((0, 0, -.62)); root.rotation_euler = (0, 0, .42)
    M = mat('paper', RED, .42, coat=.35); R = mat('ribbon', GOLDC, .30, .35, sheen=.3); IN = mat('inner', (1, .45, .12), .6)
    W, H, T = 1.0, .78, .035
    for c, d in (((0, 0, T/2), (W, W, T)), ((W/2-T/2, 0, H/2), (T, W, H)), ((-W/2+T/2, 0, H/2), (T, W, H)), ((0, W/2-T/2, H/2), (W, T, H)), ((0, -W/2+T/2, H/2), (W, T, H))):
        own(bx(c, d, M, .012), root)
    glow = own(mesh('glow', [(-.45, -.45, .42), (.45, -.45, .42), (.45, .45, .42), (-.45, .45, .42)], [(0, 1, 2, 3)], IN), root)
    e = W/2+.006
    for a in range(4):
        o = own(bx((0, 0, 0), (.20, .014, H), R, .004), root); o.location = (e*math.sin(a*math.pi/2), -e*math.cos(a*math.pi/2), H/2); o.rotation_euler = (0, 0, a*math.pi/2)
    lid = empty((0, 0, H), root); LW = 1.09
    own(bx((0, 0, .075), (LW, LW, .20), M, .022), lid)
    own(bx((0, 0, .080), (.205, LW+.016, .212), R, .02), lid); own(bx((0, 0, .080), (LW+.016, .205, .212), R, .02), lid)
    bow(lid, R).location = (0, 0, .18)
    li = bpy.data.lights.new('in', 'POINT'); li.color = (1, .62, .25); li.shadow_soft_size = .15; lo = bpy.data.objects.new('in', li); s.collection.objects.link(lo); lo.parent = root; lo.location = (0, 0, .62)
    def pose(t):
        w = math.sin(t/.28*math.pi*5)*.07*(1-t/.28) if t < .28 else 0
        root.rotation_euler = (0, w, .42+w*.5); u = span(t, .26, .95); g = span(t, .24, .7)
        # 뚜껑: 위로 들렸다가 상자 오른쪽 뒤에 비스듬히 내려앉는다
        lid.location = (.86*u, .40*u, H+math.sin(min(1, u*1.02)*math.pi)*.46-.42*u*u); lid.rotation_euler = (0, 1.02*u, .25*u)
        li.energy = 70*g; bsdf(IN).inputs['Emission Color'].default_value = (1, .45, .12, 1); bsdf(IN).inputs['Emission Strength'].default_value = 5*g
    cols = [(RED, GOLDC), (GREEN, RED), (WHITE, RED)]
    return s, pose, lambda i: (color(M, cols[i][0]), color(R, cols[i][1]))

def cap(parent, z, r=.15):
    G = mat('cap', (.90, .55, .18), .22, 1)
    c = own(lathe('cap', [(r, 0), (r*1.04, .03), (r*.98, .06), (r*1.04, .09), (r*.95, .13), (.001, .15)], G, 40), parent); c.location = (0, 0, z)
    bpy.ops.mesh.primitive_torus_add(major_radius=.075, minor_radius=.016, major_segments=32, minor_segments=10, rotation=(math.pi/2, 0, 0), location=(0, 0, z+.20))
    o = bpy.context.object; o.data.materials.append(G); o.parent = parent; return G

def ball():
    s = stage(2.75); root = empty((0, 0, .62)); R = .62  # root = 고리(경첩) 위치
    M = mat('glass', RED, .13, .35, coat=1); B = mat('band', GOLDC, .25, 1); IN = mat('inner', (1, .55, .18), .35, .6)
    halves = []
    for sg in (0, 1):
        h = empty((0, R, -R-.02), root); halves.append(h); a0 = -math.pi/2+sg*math.pi
        pr = [(R*math.sin(a), -R*math.cos(a)) for a in [math.pi*(.0005+.9995*i/48) for i in range(49)]]
        bandp = [(R*1.012*math.sin(a), -R*1.012*math.cos(a)) for a in [math.pi*(.5-.055+.11*i/8) for i in range(9)]]
        thin = [[(R*1.010*math.sin(a), -R*1.010*math.cos(a)) for a in [math.pi*(c-.010+.02*i/4) for i in range(5)]] for c in (.37, .63)]
        for prof, m, sol in [(pr, M, 0), (bandp, B, 0)]+[(q, B, 0) for q in thin]+[([(x*.965, z*.965) for x, z in pr], IN, 0)]:
            o = own(lathe('half', prof, m, 48, a0, a0+math.pi), h); o.location = (0, -R, 0)
        rim = [(0, R*q*math.cos(math.pi*2*i/64), R*q*math.sin(math.pi*2*i/64)) for i in range(64) for q in (.965, 1)]
        o = own(mesh('rim', rim, [(2*i, 2*i+1, (2*i+3) % 128, (2*i+2) % 128) for i in range(64)], B), h); o.location = (0, -R, 0)
        h['s'] = sg
    cap(halves[0], R-.03); [setattr(o, 'location', (o.location.x, -R, o.location.z)) for o in halves[0].children if o.name.startswith(('cap', 'Torus'))]
    li = bpy.data.lights.new('in', 'POINT'); li.color = (1, .66, .32); li.shadow_soft_size = .2; lo = bpy.data.objects.new('in', li); s.collection.objects.link(lo); lo.parent = root; lo.location = (0, -R*1.6, -R)
    def pose(t):
        # 반 바퀴 돌아 이음매가 앞을 보고, 고리를 경첩 삼아 양쪽으로 벌어진다
        root.rotation_euler = (0, math.sin(t*9)*.10*(1-span(t, .2, .6)), math.pi*2*span(t, 0, .5)); o = span(t, .42, 1)
        for h in halves: h.rotation_euler = (0, 0, (1 if h['s'] == 0 else -1)*1.30*o)
        li.energy = 26*o; b = bsdf(IN); b.inputs['Emission Color'].default_value = (1, .50, .14, 1); b.inputs['Emission Strength'].default_value = .35*o
    return s, pose, lambda i: color(M, [RED, GREEN, BLUE][i])

def bell():
    s = stage(2.75); s.view_settings.exposure = .3; root = empty((0, 0, .80))
    M = mat('bell', GOLDC, .17, 1); R = mat('ribbon', RED, .4, 0, sheen=.5); G = mat('clap', (.8, .45, .12), .25, 1)
    pr = [(.001, -.14), (.10, -.15), (.22, -.20), (.30, -.30), (.34, -.46), (.375, -.66), (.43, -.82), (.53, -.95), (.585, -1.03), (.59, -1.07), (.56, -1.085), (.50, -.96), (.40, -.82), (.34, -.64), (.30, -.44), (.20, -.24), (.001, -.19)]
    body = own(lathe('bell', pr, M, 96), root)
    sub = body.modifiers.new('sub', 'SUBSURF'); sub.render_levels = 2; sub.levels = 1
    for z, r in ((-.60, .366), (-.87, .462)):
        bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=.014, major_segments=96, minor_segments=10, location=(0, 0, z)); o = bpy.context.object; o.data.materials.append(M); o.data.shade_smooth(); o.parent = root
    cl = empty((0, 0, -.22), root)
    own(lathe('rod', [(.016, 0), (.016, -.80)], G, 12), cl); k = own(lathe('clap', [(.001, -.98), (.07, -.965), (.115, -.90), (.10, -.83), (.03, -.77), (.001, -.76)], G, 32), cl); k.modifiers.new('s', 'SUBSURF').render_levels = 2
    cap(root, -.16, .09)
    b = bow(root, R, .95, 2); b.location = (0, -.13, -.17); b.rotation_euler = (math.pi/2-.35, 0, -.25)
    def pose(t):
        d = (1-t)**1.1; root.rotation_euler = (0, .62*math.sin(t*math.pi*6)*d, .10*math.sin(t*math.pi*3)*d); cl.rotation_euler = (0, -.46*math.sin(t*math.pi*6-.9)*d*(1 if t else 0), 0)
    return s, pose, lambda i: (color(M, [(.95, .52, .12), (.80, .82, .86), (.86, .38, .26)][i]), color(R, [RED, GREEN, WHITE][i]))

def glassglow(m, c, e):
    b = bsdf(m); b.inputs['Base Color'].default_value = (*[x*.75+.02 for x in c], 1)
    b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = e
LC = [(1, .36, .02), (.85, .012, .012), (.015, .42, .09)]

def bulb():
    s = stage(2.75); root = empty((0, 0, .72)); M = mat('glass', LC[0], .10, coat=1); cur = [0]
    pr = [(.001, -1.52), (.05, -1.49), (.12, -1.38), (.22, -1.18), (.32, -.94), (.385, -.70), (.38, -.50), (.30, -.33), (.20, -.22), (.18, -.12)]
    g = own(lathe('bulb', pr, M, 64), root); g.modifiers.new('s', 'SUBSURF').render_levels = 2
    lw = M.node_tree; b = bsdf(M)
    # 가운데가 가장 밝고 가장자리로 갈수록 유리색이 짙어지는 전구
    fr = lw.nodes.new('ShaderNodeLayerWeight'); fr.inputs['Blend'].default_value = .35; inv = lw.nodes.new('ShaderNodeMapRange'); inv.inputs['To Min'].default_value = 1; inv.inputs['To Max'].default_value = .22
    ml = lw.nodes.new('ShaderNodeMath'); ml.operation = 'MULTIPLY'; lw.links.new(fr.outputs['Facing'], inv.inputs['Value']); lw.links.new(inv.outputs[0], ml.inputs[0]); lw.links.new(ml.outputs[0], b.inputs['Emission Strength'])
    D = mat('socket', (.015, .075, .04), .45)
    own(lathe('sock', [(.20, -.26), (.225, -.24), (.215, -.18), (.225, -.12), (.215, -.06), (.22, 0), (.17, .05), (.06, .09), (.001, .09)], D, 40), root); cap(root, .04, .05)
    seq = [1, 1, .05, .05, .9, .02, .02, .02, .6, .02, .02, .02, .02, .03, .12, .3, .55, .85, 1.2, 1.5, 1.75, 1.9, 2, 2]
    def pose(t):
        f = round(t*(NF-1)); glassglow(M, LC[cur[0]], 1); ml.inputs[1].default_value = .95*seq[f]
        root.rotation_euler = (0, .12*math.sin(t*12)*(1-t), 0)
    return s, pose, lambda i: cur.__setitem__(0, i)

def star():
    s = stage(2.75); root = empty((0, 0, -.05)); cur = [0]; M = mat('star', LC[0], .14, coat=1)
    o = own(star_mesh('star', .84, .40, .27, M), root); bv = o.modifiers.new('b', 'BEVEL'); bv.width = .018; bv.segments = 4; bv.limit_method = 'ANGLE'; bv.angle_limit = .2; o.data.shade_smooth()
    G = mat('edge', (.95, .58, .18), .2, 1)
    pts = [(q*math.cos(a), 0, q*math.sin(a)) for i in range(10) for a, q in [(math.pi/2+i*math.pi/5, .84 if i % 2 == 0 else .40)]]
    c = bpy.data.curves.new('rim', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = .026; sp = c.splines.new('POLY'); sp.points.add(9); sp.use_cyclic_u = True
    for p, q in zip(sp.points, pts): p.co = (*q, 1)
    c.materials.append(G); e = bpy.data.objects.new('rim', c); s.collection.objects.link(e); e.parent = root
    cap(root, .80, .06)
    SC = [(1, .40, .03), (.35, .55, 1), (1, .09, .16)]
    def pose(t):
        u = 1-(1-t)**2.2; root.rotation_euler = (0, 0, .22+(math.pi*4-.22)*u); glassglow(M, SC[cur[0]], .42+.6*span(t, .3, 1))
    return s, pose, lambda i: cur.__setitem__(0, i)

for fn in (gift, ball, bell, bulb, star):
    if fn.__name__ not in KINDS: continue
    s, pose, tint = fn()
    for i in range(3):
        tint(i)
        for f in frames:
            pose(f/(NF-1)); s.render.filepath = os.path.join(out, f'{fn.__name__}{i}_{f:02d}.png'); bpy.ops.render.render(write_still=True)
    pose(0); tint(0)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.dirname(os.path.abspath(__file__)), f'item_{fn.__name__}.blend'))
