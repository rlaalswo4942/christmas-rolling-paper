# 장식 4종 × 색 3가지 × 36장면 렌더 (0번 장면 = 트리에 걸린 모습, 35번 = 34번에서 편지만 뺀 모습)
# 종류에 paper 를 주면 화면에서 펼칠 편지 그림(말린 것·리본 풀리는 15장면·접은 것)을 만든다
# blender -b --factory-startup -P items.py -- <출력폴더> <픽셀> <샘플> <장면 목록 또는 all> <종류,종류>
import bpy, math, sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
out, PX, SPP, WHICH, KINDS = sys.argv[-5], int(sys.argv[-4]), int(sys.argv[-3]), sys.argv[-2], sys.argv[-1].split(',')
NF = 36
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
def bow(parent, m, sc=1, loop=1, tail=.5, knot=1):
    """loop: 고리 크기(0이면 다 당겨져 없어짐), tail: 꼬리 길이, knot: 매듭 크기"""
    b = empty(parent=parent); b.scale = (sc,)*3
    for rz, L, H, w in ((0, .46, .23, .20), (math.pi, .46, .23, .20), (1.25, .34, .20, .17), (1.25+math.pi, .34, .20, .17)):
        if loop < .12: break
        L, H = L*loop, H*loop**.6
        P = []
        for i in range(29):
            a = 2*math.pi*i/28; q = .5-.5*math.cos(a); P.append((L*q, 0, .06+H*q**.5*.55+H*.62*math.sin(a)*q**.6))
        o = own(band(P, w, m), b); o.rotation_euler = (0, 0, rz+.25)
    for rz in (-.55-1.3*(tail-.5), -2.35+1.0*(tail-.5)):
        P = [(.05+tail*i/10, 0, .05-.05*(i/10)**2+.035*math.sin(i*.7)) for i in range(11)]; o = own(band(P, .16, m), b); o.rotation_euler = (0, 0, rz)
    k = own(lathe('knot', [(.001, 0), (.075, .02), (.10, .09), (.075, .16), (.001, .18)], m, 24), b); k.location = (0, 0, .02); k.scale = (knot,)*3
    return b

PAPER = (.98, .90, .74)
ROLL, FOLD, RIB = .70, .42, .50  # 말린 편지 길이, 접은 편지 한 변, 리본 그림 한 칸의 폭
def scroll(parent=None):
    """돌돌 말린 편지(길이 방향 = x축). 안쪽 겹이 양 끝으로 조금씩 더 나온다"""
    e = empty(parent=parent); M = mat('paper', PAPER, .75, emit=.28); n = 150; v = []
    for i in range(n+1):
        q = i/n; a = q*2*math.pi*5-1.9; rr = .052-.040*q; h = ROLL/2-.007*(1-q)
        v += [(-h, rr*math.cos(a), rr*math.sin(a)), (h, rr*math.cos(a), rr*math.sin(a))]
    o = own(mesh('sheet', v, [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(n)], M, True), e); k = o.modifiers.new('so', 'SOLIDIFY'); k.thickness = .003
    R = mat('tie', RED, .4, sheen=.5); tie = empty(parent=e)
    o = own(lathe('tie', [(.0545, -.026), (.0565, -.024), (.0565, .024), (.0545, .026)], R, 48), tie); o.rotation_euler = (0, math.pi/2, 0)
    b = bow(tie, R, .23); b.location = (0, -.052, .004); b.rotation_euler = (math.pi/2, 0, 0)
    return e, tie
def folded(parent=None):
    """네모로 접은 편지: 겹친 종이 네 장과 붉은 봉인"""
    e = empty(parent=parent); M = mat('paper', PAPER, .75, emit=.28)
    for i, (dx, dz, g) in enumerate(((.006, -.006, 0), (-.004, -.003, .004), (.003, .003, 0), (0, 0, .002))):
        o = own(bx((dx, .012-.009*i, dz), (FOLD-g, .0065, FOLD-g), M, .0025), e); o.rotation_euler = (0, (.006, -.008, .004, 0)[i], 0)
    S = mat('seal', RED, .3, coat=.6)
    o = own(lathe('seal', [(.001, .020), (.040, .020), (.044, .015), (.052, .019), (.060, .012), (.062, 0)], S, 40), e); o.location = (0, -.018, 0); o.rotation_euler = (math.pi/2, 0, 0)
    o = own(star_mesh('mark', .030, .013, .006, mat('mark', GOLDC, .25, 1)), e); o.location = (0, -.039, 0)
    return e
def show_letter(e, t):
    """마지막 장면에서는 편지를 감춘다: 그 자리에서 화면의 편지 그림이 이어받는다"""
    for o in e.children_recursive: o.hide_render = t > (NF-1.5)/(NF-1)
def hand(kind, e, width):
    """편지를 넘겨주는 자리(장면 한 칸을 1로 본 가운데 좌표와 폭)"""
    from bpy_extras.object_utils import world_to_camera_view
    s = bpy.context.scene; bpy.context.view_layer.update(); v = world_to_camera_view(s, s.camera, e.matrix_world.translation)
    json.dump([round(v.x, 4), round(1-v.y, 4), round(width/s.camera.data.ortho_scale, 4)], open(os.path.join(out, f'paper_{kind}.json'), 'w'))

def gift():
    s = stage(2.75); root = empty((0, 0, -.62)); root.rotation_euler = (0, 0, .42)
    M = mat('paper', RED, .42, coat=.35); R = mat('ribbon', GOLDC, .30, .35, sheen=.3); IN = mat('inner', (1, .45, .12), .6)
    W, H, T = 1.0, .78, .035
    for c, d in (((0, 0, T/2), (W, W, T)), ((W/2-T/2, 0, H/2), (T, W, H)), ((-W/2+T/2, 0, H/2), (T, W, H)), ((0, W/2-T/2, H/2), (W, T, H)), ((0, -W/2+T/2, H/2), (W, T, H))):
        own(bx(c, d, M, .012), root)
    glow = own(mesh('glow', [(-.46, -.46, .04), (.46, -.46, .04), (.46, .46, .04), (-.46, .46, .04)], [(0, 1, 2, 3)], IN), root)
    e = W/2+.006
    for a in range(4):
        o = own(bx((0, 0, 0), (.20, .014, H), R, .004), root); o.location = (e*math.sin(a*math.pi/2), -e*math.cos(a*math.pi/2), H/2); o.rotation_euler = (0, 0, a*math.pi/2)
    lid = empty((0, 0, H), root); LW = 1.09
    own(bx((0, 0, .075), (LW, LW, .20), M, .022), lid)
    own(bx((0, 0, .080), (.205, LW+.016, .212), R, .02), lid); own(bx((0, 0, .080), (LW+.016, .205, .212), R, .02), lid)
    bow(lid, R).location = (0, 0, .18)
    li = bpy.data.lights.new('in', 'POINT'); li.color = (1, .62, .25); li.shadow_soft_size = .15; lo = bpy.data.objects.new('in', li); s.collection.objects.link(lo); lo.parent = root; lo.location = (0, 0, .50)
    fo = folded()
    def pose(t):
        w = math.sin(t/.20*math.pi*5)*.07*(1-t/.20) if t < .20 else 0
        root.rotation_euler = (0, w, .42+w*.5); u = span(t, .18, .58); g = span(t, .18, .45)
        # 뚜껑: 위로 들렸다가 상자 오른쪽 뒤에 비스듬히 내려앉는다
        lid.location = (.86*u, .40*u, H+math.sin(min(1, u*1.02)*math.pi)*.46-.42*u*u); lid.rotation_euler = (0, 1.02*u, .25*u)
        li.energy = 45*g; bsdf(IN).inputs['Emission Color'].default_value = (1, .45, .12, 1); bsdf(IN).inputs['Emission Strength'].default_value = 3*g
        # 편지: 상자 안에 서 있다가 곧게 떠올라, 상자를 벗어난 뒤 살짝 흔들리며 앞을 본다
        up = span(t, .46, .88); fo.location = (0, 0, -.36+1.02*up)
        fo.rotation_euler = (.16*up, .30*math.sin(span(t, .62, .97)*2*math.pi), .42*(1-span(t, .60, .92)))
        show_letter(fo, t)
    pose(1); hand('gift', fo, FOLD)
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

def glassglow(m, c, e):
    b = bsdf(m); b.inputs['Base Color'].default_value = (*[x*.75+.02 for x in c], 1)
    b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = e
LC = [(1, .36, .02), (.85, .012, .012), (.015, .42, .09)]

def bulb():
    s = stage(2.75); root = empty((0, 0, .42)); M = mat('glass', LC[0], .10, coat=1); cur = [0]
    pr = [(.001, -1.52), (.05, -1.49), (.12, -1.38), (.22, -1.18), (.32, -.94), (.385, -.70), (.38, -.50), (.30, -.33), (.20, -.22), (.18, -.12)]
    g = own(lathe('bulb', pr, M, 64), root); g.modifiers.new('s', 'SUBSURF').render_levels = 2
    lw = M.node_tree; b = bsdf(M)
    # 가운데가 가장 밝고 가장자리로 갈수록 유리색이 짙어지는 전구
    fr = lw.nodes.new('ShaderNodeLayerWeight'); fr.inputs['Blend'].default_value = .35; inv = lw.nodes.new('ShaderNodeMapRange'); inv.inputs['To Min'].default_value = 1; inv.inputs['To Max'].default_value = .22
    ml = lw.nodes.new('ShaderNodeMath'); ml.operation = 'MULTIPLY'; lw.links.new(fr.outputs['Facing'], inv.inputs['Value']); lw.links.new(inv.outputs[0], ml.inputs[0]); lw.links.new(ml.outputs[0], b.inputs['Emission Strength'])
    D = mat('socket', (.015, .075, .04), .45); G = mat('neck', (.90, .55, .18), .25, 1)
    own(lathe('neck', [(.186, -.235), (.192, -.225), (.186, -.21), (.186, -.135), (.196, -.125), (.190, -.112), (.168, -.112), (.162, -.30)], G, 48), root)
    # 뚜껑: 소켓 오른쪽 아래를 경첩 삼아 젖혀진다(속이 빈 통)
    lid = empty((.215, 0, -.25), root)
    for prof in ([(.20, -.26), (.225, -.24), (.215, -.18), (.225, -.12), (.215, -.06), (.22, 0), (.17, .05), (.06, .09), (.001, .09)], [(.20, -.26), (.198, -.10), (.195, 0), (.001, .03)]):
        own(lathe('sock', prof, D, 40), lid).location = (-.215, 0, .25)
    n0 = set(lid.children); cap(lid, .04+.25, .05)
    for o in set(lid.children)-n0: o.location.x -= .215
    sc, _ = scroll()
    li = bpy.data.lights.new('in', 'POINT'); li.shadow_soft_size = .08; lo = bpy.data.objects.new('in', li); s.collection.objects.link(lo); lo.parent = root; lo.location = (0, 0, .02)
    seq = [1, 1, .05, .05, .9, .02, .02, .6, .02, .02, .02, .1, .35, .7, 1, 1.2]
    def pose(t):
        f = round(t*(NF-1)); glassglow(M, LC[cur[0]], 1); ml.inputs[1].default_value = .95*(seq[f] if f < len(seq) else 1.3)
        root.rotation_euler = (0, .12*math.sin(t*20)*(1-t/.42) if t < .42 else 0, 0)
        o = span(t, .42, .66); lid.rotation_euler = (0, 1.95*o, 0); li.energy = 14*o; li.color = LC[cur[0]]
        up, lay = span(t, .58, .84), span(t, .80, .97)
        sc.location = (0, 0, -.12+.87*up); sc.rotation_euler = (.9*(up-lay), math.pi/2*(1-lay), 0)
        show_letter(sc, t)
    pose(1); hand('bulb', sc, ROLL)
    return s, pose, lambda i: cur.__setitem__(0, i)

def star():
    s = stage(2.75); root = empty((0, 0, -.05)); cur = [0]; M = mat('star', LC[0], .14, coat=1); IN = mat('inner', (1, .60, .22), .35, .5)
    G = mat('edge', (.95, .58, .18), .2, 1); R, r, HZ = .84, .40, -.84*math.sin(math.radians(54))
    ring = [(q*math.cos(a), q*math.sin(a)) for i in range(10) for a, q in [(math.pi/2+i*math.pi/5, R if i % 2 == 0 else r)]]
    halves = []
    for sg in (-1, 1):  # 금색 테두리를 따라 앞(-1)과 뒤(1)로 나뉜 껍데기, 아래 두 뿔을 잇는 선이 경첩
        h = empty((0, 0, HZ), root); halves.append(h)
        for k, dep, m in ((1, .27, M), (.94, .245, IN)):
            o = own(mesh('shell', [(0, sg*dep, 0)]+[(x*k, sg*.003, z*k) for x, z in ring], [(0, 1+a, 1+(a+1) % 10) for a in range(10)], m), h); o.location = (0, 0, -HZ)
            if m is M: bv = o.modifiers.new('b', 'BEVEL'); bv.width = .018; bv.segments = 4; bv.limit_method = 'ANGLE'; bv.angle_limit = .2; o.data.shade_smooth()
        c = bpy.data.curves.new('rim', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = .022; c.bevel_resolution = 4; sp = c.splines.new('POLY'); sp.points.add(9); sp.use_cyclic_u = True
        for p, (x, z) in zip(sp.points, ring): p.co = (x*.99, sg*.012, z*.99, 1)
        c.materials.append(G); e = bpy.data.objects.new('rim', c); s.collection.objects.link(e); e.parent = h; e.location = (0, 0, -HZ)
    cap(halves[1], .80-HZ, .06)
    fo = folded()
    li = bpy.data.lights.new('in', 'POINT'); li.color = (1, .70, .36); li.shadow_soft_size = .25; lo = bpy.data.objects.new('in', li); s.collection.objects.link(lo); lo.location = (0, -1.9, .25)
    SC = [(1, .40, .03), (.35, .55, 1), (1, .09, .16)]
    def pose(t):
        glassglow(M, SC[cur[0]], .42+.4*span(t, .1, .4)); root.rotation_euler = (0, 0, .22+(math.pi*2-.22)*span(t, 0, .38))
        o = span(t, .38, .70); halves[0].rotation_euler = (1.80*o, 0, 0); halves[1].rotation_euler = (-.20*o, 0, 0)
        li.energy = 42*o; b = bsdf(IN); b.inputs['Emission Color'].default_value = (1, .50, .14, 1); b.inputs['Emission Strength'].default_value = .30*o
        # 편지: 뒤쪽 껍데기에 기대 있다가 앞으로 떠오른다
        u = span(t, .66, .96); fo.location = (0, -.02+.12*o*(1-u)-1.0*u, -.06+.20*u); fo.rotation_euler = (-.20*o*(1-u)+.16*u, .5*math.sin(u*math.pi)*.5, (.22+(math.pi*2-.22)*span(t, 0, .38)) if t < .4 else 0)
        show_letter(fo, t)
    pose(1); hand('star', fo, FOLD)
    return s, pose, lambda i: cur.__setitem__(0, i)

def paper():
    s = stage(.80); s.render.resolution_x = s.render.resolution_y = 1100
    e, tie = scroll()
    def shot(n): s.render.filepath = os.path.join(out, n+'.png'); bpy.ops.render.render(write_still=True)
    for o in tie.children_recursive: bpy.data.objects.remove(o)
    shot('roll')
    # 리본 풀리기: 고리가 당겨져 매듭만 남고(0~7) → 매듭이 풀려 한 줄이 되어 팔랑이며 흘러내린다(8~14)
    for o in e.children_recursive: o.is_holdout = True  # 종이 자리를 뚫어 리본만 남긴다
    s.camera.data.ortho_scale = RIB; s.render.resolution_x = s.render.resolution_y = 440; R = mat('tie', RED, .5, sheen=.4)
    def strand(h, u):
        from mathutils import Vector
        C = []
        for i in range(61):
            q = i/30-1; tent = (.135*q, .052-.20*abs(q)**1.15); wave = (.205*q, .012-.07*u+.034*math.sin(q*5.2+.6+2.2*u)-.03*q)
            C.append(Vector((tent[0]+(wave[0]-tent[0])*u, -.066-.03*u*math.cos(q*3), tent[1]+(wave[1]-tent[1])*u)))
        V = []
        for i, c in enumerate(C):
            d = (C[min(60, i+1)]-C[max(0, i-1)]).normalized(); side = Vector((-d.z, 0, d.x)); a = (.35+.75*u)*math.sin((i/30-1)*4.4+3*u)
            k = (side*math.cos(a)+Vector((0, -1, 0))*math.sin(a))*.024; V += [tuple(c-k), tuple(c+k)]
        o = own(mesh('strand', V, [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(60)], R, True), h); o.modifiers.new('so', 'SOLIDIFY').thickness = .003
    for f in range(15):
        h = empty()
        if f < 8:
            pull = span(f/7, 0, .9)
            own(band([(0, -.0565*math.cos(math.pi*i/30), .0565*math.sin(math.pi*i/30)) for i in range(61)], .052, R, (1, 0, 0)), h).modifiers[0].thickness = .003
            b = bow(h, R, .23, 1-pull, .5+.36*pull, 1-.25*pull); b.location = (0, -.052, .004); b.rotation_euler = (math.pi/2, 0, 0)
        else: strand(h, span(f, 7.5, 13.5))
        for o in h.children_recursive:
            if o.type == 'MESH' and any(m.type == 'SOLIDIFY' for m in o.modifiers): o.modifiers.new('wn', 'WEIGHTED_NORMAL')
        shot(f'ribbon_{f:02d}')
        for o in [h]+h.children_recursive: bpy.data.objects.remove(o)
    s.render.resolution_x = s.render.resolution_y = 1100
    for o in e.children_recursive: o.hide_render = True
    f = folded(); f.rotation_euler = (.16, 0, 0); s.camera.data.ortho_scale = .5; shot('fold')
if 'paper' in KINDS: paper()

for fn in (gift, ball, bulb, star):
    if fn.__name__ not in KINDS: continue
    s, pose, tint = fn()
    for i in range(3):
        tint(i)
        for f in frames:
            pose(f/(NF-1)); s.render.filepath = os.path.join(out, f'{fn.__name__}{i}_{f:02d}.png'); bpy.ops.render.render(write_still=True)
    pose(0); tint(0)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.dirname(os.path.abspath(__file__)), f'item_{fn.__name__}.blend'))
