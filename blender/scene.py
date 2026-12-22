# 배경+트리 렌더와 장식 자리(slots.json) 만들기
# blender -b --factory-startup -P scene.py -- <출력폴더> <wide|tall> <세로픽셀> <샘플>
# wide = PC·가로 화면(8:3), tall = 휴대폰·태블릿 세로 화면(1:1). 트리 모양과 자리가 서로 다르다
import bpy, math, random, sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view
out, VIEW, PH, SPP = sys.argv[-4], sys.argv[-3], int(sys.argv[-2]), int(sys.argv[-1])
ASPECT = {'wide': 8/3, 'tall': 1}[VIEW]
random.seed(7)
s = reset(round(PH*ASPECT), PH, SPP, False)
FOG = (.150, .085, .135)

# ---- 하늘: 지평선은 노을빛, 위는 짙은 청록
nt = s.world.node_tree; N = nt.nodes; L = nt.links
bg = next(n for n in N if n.type == 'BACKGROUND')
tc = N.new('ShaderNodeTexCoord'); sep = N.new('ShaderNodeSeparateXYZ'); ramp = N.new('ShaderNodeValToRGB')
L.new(tc.outputs['Generated'], sep.inputs[0]); L.new(sep.outputs['Z'], ramp.inputs[0])
cr = ramp.color_ramp
cr.elements[0].position = 0; cr.elements[0].color = (*FOG, 1)
cr.elements[1].position = .34; cr.elements[1].color = (.003, .011, .026, 1)
for p, c in ((.05, (.125, .070, .125)), (.14, (.030, .032, .075))):
    e = cr.elements.new(p); e.color = (*c, 1)
L.new(ramp.outputs[0], bg.inputs['Color']); bg.inputs['Strength'].default_value = 1.0

def fog(m, near=27, far=75):
    """멀수록 하늘빛에 잠기게"""
    t = m.node_tree; o = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'); src = o.inputs['Surface'].links[0].from_socket
    cd = t.nodes.new('ShaderNodeCameraData'); mr = t.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value = near; mr.inputs['From Max'].default_value = far; mr.inputs['To Max'].default_value = .93
    em = t.nodes.new('ShaderNodeEmission'); em.inputs['Color'].default_value = (*FOG, 1)
    mix = t.nodes.new('ShaderNodeMixShader')
    t.links.new(cd.outputs['View Distance'], mr.inputs['Value']); t.links.new(mr.outputs[0], mix.inputs[0])
    t.links.new(src, mix.inputs[1]); t.links.new(em.outputs[0], mix.inputs[2]); t.links.new(mix.outputs[0], o.inputs['Surface'])
    return m

# ---- 재질
def foliage(name, snow):
    m = mat(name, (.03, .12, .05), .55); t = m.node_tree; b = bsdf(m)
    info = t.nodes.new('ShaderNodeObjectInfo'); hue = t.nodes.new('ShaderNodeValToRGB')
    hue.color_ramp.elements[0].color = (.010, .060, .030, 1); hue.color_ramp.elements[1].color = (.045, .155, .050, 1)
    t.links.new(info.outputs['Random'], hue.inputs[0])
    geo = t.nodes.new('ShaderNodeNewGeometry'); sp = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(geo.outputs['Normal'], sp.inputs[0])
    noi = t.nodes.new('ShaderNodeTexNoise'); noi.inputs['Scale'].default_value = 2.6; t.links.new(geo.outputs['Position'], noi.inputs['Vector'])
    ab = t.nodes.new('ShaderNodeMath'); ab.operation = 'ABSOLUTE'; t.links.new(sp.outputs['Z'], ab.inputs[0])
    mu = t.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; t.links.new(ab.outputs[0], mu.inputs[0]); t.links.new(noi.outputs[0], mu.inputs[1])
    mr = t.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = snow; mr.inputs['From Max'].default_value = snow+.07; t.links.new(mu.outputs[0], mr.inputs['Value'])
    mx = t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'
    t.links.new(mr.outputs[0], mx.inputs[0]); t.links.new(hue.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (.78, .84, .92, 1)
    t.links.new(mx.outputs[2], b.inputs['Base Color'])
    return fog(m)
NEED = foliage('needles', .36); NEED_BG = foliage('needles_bg', .34)
BARK = fog(mat('bark', (.07, .035, .02), .9))
SNOW = mat('snow', (.80, .85, .93), .75)
t = SNOW.node_tree; nz = t.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 60; nz.inputs['Detail'].default_value = 6
bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .12; bp.inputs['Distance'].default_value = .05
gt = t.nodes.new('ShaderNodeNewGeometry'); t.links.new(gt.outputs['Position'], nz.inputs['Vector'])
t.links.new(nz.outputs[0], bp.inputs['Height']); t.links.new(bp.outputs[0], bsdf(SNOW).inputs['Normal']); fog(SNOW)

# ---- 가지 한 개(잎이 달린 납작한 가지)를 4종 만들어 여러 번 꽂는다
def branch(seed, m):
    rnd = random.Random(seed); V = []; F = []
    def bend(x): return -.16*x + .20*x*x
    def needle(p, axis, ln, w):
        side = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, .8))); side -= axis*side.dot(axis); side.normalize()
        d = (axis*.75 + side).normalized(); q = d.cross(Vector((rnd.random(), rnd.random(), rnd.random()))).normalized()*w
        i = len(V); V.extend([p-q, p+q, p+d*ln]); F.append((i, i+1, i+2))
    def stick(a, b, r):
        ax = (b-a).normalized(); u = ax.orthogonal().normalized(); w = ax.cross(u); i = len(V)
        for k in range(3): V.append(a+(u*math.cos(k*2.094)+w*math.sin(k*2.094))*r)
        V.append(b)
        for k in range(3): F.append((i+k, i+(k+1) % 3, i+3))
    def twig(a, b, dens):
        stick(a, b, .010); n = int((b-a).length*dens); ax = (b-a).normalized()
        for k in range(n): needle(a.lerp(b, rnd.random()), ax, rnd.uniform(.055, .085), .0052)
    pts = [Vector((x/8, 0, bend(x/8))) for x in range(9)]
    for a, b in zip(pts, pts[1:]): twig(a, b, 330)
    for k in range(9):
        x = .18 + .085*k; ln = .40*(1-x)+.07
        for sg in (-1, 1):
            a = Vector((x, 0, bend(x))); b = a+Vector((ln*.72, sg*ln*.75, rnd.uniform(-.05, .03)))
            twig(a, b, 300)
            mid = a.lerp(b, .5); twig(mid, mid+Vector((ln*.38, sg*ln*.08, 0)), 280)
    me = bpy.data.meshes.new('branch'); me.from_pydata([tuple(v) for v in V], [], F); me.materials.append(m); return me

# 트리 모양: 맨 아래 높이, 꼭대기, 아래 반지름, 배부른 정도(작을수록 위쪽도 넓다)
BG = (.55, 6.15, 1.95, .82)
MAIN = {'wide': (.75, 6.85, 3.15, .80), 'tall': (.75, 6.85, 2.35, .74)}[VIEW]
# 장식 줄: (높이, 개수, 겉면에서 쓰는 폭). 위 세 줄은 전구·별, 아래는 구슬
LIGHT = {'wide': ((5.85, 2, .86), (4.95, 3, .86), (4.05, 4, .88)), 'tall': ((5.70, 2, .84), (4.85, 3, .92), (4.00, 3, .86))}[VIEW]
ORN = {'wide': ((3.15, 4, .84), (2.30, 5, .86), (1.45, 5, .88)), 'tall': ((3.12, 3, .84), (2.24, 4, .88), (1.40, 4, .86))}[VIEW]
# 선물: (화면 앞쪽으로 나온 거리, 가로 자리들). 앞줄은 가운데 단추 자리를 비운다
GIFT = {'wide': ((-3.3, (-1.80, -.60, .60, 1.80)), (-5.2, (-3.4, -2.48, 2.48, 3.4))), 'tall': ((-1.95, (-1.5, -.5, .5, 1.5)), (-5.0, (-1.40, 1.40)))}[VIEW]
def radius(z, shape=MAIN):
    h0, top, rb, p = shape; return rb*max(0, (top+.10-z)/(top+.10-h0))**p

def fir(m, seed, shape):
    """트리 한 그루를 컬렉션으로"""
    H0, TOP = shape[:2]
    col = bpy.data.collections.new('fir%d' % seed); rnd = random.Random(seed)
    kinds = [branch(seed*10+i, m) for i in range(4)]
    def put(o): col.objects.link(o)
    z = H0
    while z < TOP-.05:
        r = radius(z, shape); n = int(7+r*9)
        for layer in (1, .66):
            off = rnd.random()*6.28
            for i in range(n):
                a = off+i*2*math.pi/n+rnd.uniform(-.14, .14); ln = max(.16, r*layer*rnd.uniform(.86, 1.10))
                up = -.30+1.05*((z-H0)/(TOP-H0))**1.6+rnd.uniform(-.08, .08)
                o = bpy.data.objects.new('b', rnd.choice(kinds)); put(o)
                o.matrix_world = Matrix.Translation((0, 0, z+rnd.uniform(-.05, .05)+(0 if layer == 1 else .07))) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Rotation(-up, 4, 'Y') @ Matrix.Rotation(rnd.uniform(-.3, .3), 4, 'X') @ Matrix.Diagonal((ln, max(.34, ln*.8), max(.4, ln*.8), 1))
        z += .135+.05*(1-(z-H0)/(TOP-H0))
    tr = lathe('trunk', [(.17, -.1), (.13, 1), (.02, TOP)], BARK, 12); bpy.context.scene.collection.objects.unlink(tr); put(tr)
    return col
main = fir(NEED, 1, MAIN); TOP = MAIN[1]; s.collection.children.link(main)
bgs = [fir(NEED_BG, i, BG) for i in (2, 3)]

# ---- 눈밭
def gz(x, y):
    d = math.hypot(x, y); f = min(1, max(0, (d-4)/10))
    return f*(.55*math.sin(x*.16+1)*math.cos(y*.12)+.25*math.sin(x*.43+y*.3))+max(0, y-14)*.030+.10*math.exp(-d*d/6)
n = 180; gv = []; gf = []
for j in range(n+1):
    for i in range(n+1):
        x = -70+140*i/n; x = x*abs(x)/70; y = -16+106*(j/n)**1.7; gv.append((x, y, gz(x, y)))
for j in range(n):
    for i in range(n): a = j*(n+1)+i; gf.append((a, a+1, a+n+2, a+n+1))
mesh('ground', gv, gf, SNOW, True)

# ---- 뒤쪽 숲
rnd = random.Random(21); placed = []
for k in range(400):
    y = rnd.uniform(5, 52); x = rnd.uniform(-1, 1)*(9+y*.85)
    if abs(x) < 3.6+y*.05 and y < 24 or any(math.hypot(x-a, y-b) < 2.4 for a, b in placed) or (-13 < x < -5.2 and y < 13): continue
    placed.append((x, y))
    e = bpy.data.objects.new('bgfir', None); e.instance_type = 'COLLECTION'; e.instance_collection = bgs[k % 2]; s.collection.objects.link(e)
    sc = rnd.uniform(.65, 1.25); e.location = (x, y, gz(x, y)-.3); e.scale = (sc*1.15, sc*1.15, sc); e.rotation_euler = (0, 0, rnd.random()*6)
    if len(placed) > 85: break

# ---- 오두막(넓은 화면에서 왼쪽에 보임)
def box(name, c, d, m, bev=.03):
    x, y, z = (q/2 for q in d)
    v = [(a*x, b*y, e*z) for a in (-1, 1) for b in (-1, 1) for e in (-1, 1)]
    o = mesh(name, v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m); o.location = c
    b = o.modifiers.new('bev', 'BEVEL'); b.width = bev; b.segments = 3
    return o
root = bpy.data.objects.new('cabin', None); s.collection.objects.link(root)
WOOD = fog(mat('wood', (.16, .060, .028), .8)); WIN = mat('window', (1, .30, .04), .5, emit=1.7)
parts = [box('log', (0, 0, .13+.25*i), (3.4, 2.6, .25), WOOD, .11) for i in range(8)]
gable = mesh('gable', [(-1.7, -1.25, 2), (1.7, -1.25, 2), (0, -1.25, 3.35), (-1.7, 1.25, 2), (1.7, 1.25, 2), (0, 1.25, 3.35)], [(0, 1, 2), (3, 5, 4), (0, 2, 5, 3), (1, 4, 5, 2)], WOOD); parts.append(gable)
for sg in (-1, 1):
    r = box('roof', (sg*1.02, 0, 2.72), (2.75, 3.3, .30), SNOW, .14); r.rotation_euler = (0, sg*.672, 0); parts.append(r)
    parts.append(box('win', (sg*.95, -1.33, 1.15), (.62, .06, .66), WIN, .01))
    for d in ((.70, .05), (.05, .74)): parts.append(box('frame', (sg*.95, -1.37, 1.15), (d[0], .06, d[1]), WOOD, .01))
parts += [box('door', (0, -1.34, .72), (.66, .08, 1.44), fog(mat('door', (.28, .02, .025), .6)), .02), box('chim', (.95, .5, 3.1), (.45, .45, 1.3), BARK), box('chimsnow', (.95, .5, 3.8), (.55, .55, .16), SNOW, .07), box('gwin', (0, -1.28, 2.55), (.4, .05, .4), WIN, .01)]
for o in parts: o.parent = root
root.location = (-8.6, 9, gz(-8.6, 9)-.12); root.rotation_euler = (0, 0, .42); root.scale = (1.12,)*3
pl = bpy.data.lights.new('cab', 'POINT'); pl.energy = 130; pl.color = (1, .55, .2); pl.shadow_soft_size = .5
po = bpy.data.objects.new('cab', pl); s.collection.objects.link(po); po.location = (-7.2, 6.2, 1.3)

# ---- 꼭대기 별
GOLD = mat('topper', (1, .56, .12), .25, 1, 0); bsdf(GOLD).inputs['Emission Color'].default_value = (1, .36, .03, 1); bsdf(GOLD).inputs['Emission Strength'].default_value = .85
st = star_mesh('topper', .40, .17, .12, GOLD); st.location = (0, -.02, TOP+.30)
tl = bpy.data.lights.new('top', 'POINT'); tl.energy = 90; tl.color = (1, .68, .32); tl.shadow_soft_size = .2
to = bpy.data.objects.new('top', tl); s.collection.objects.link(to); to.location = (0, -.75, TOP+.30)

# ---- 조명: 왼쪽 앞 따뜻한 주광, 오른쪽 뒤 차가운 테두리광
area((-7, -11, 8), (0, 0, 2.6), 4, 1250, (1, .80, .58))
area((8, 5, 7), (0, 0, 3), 4, 1100, (.40, .60, 1))
cam = camera((0, -22, 4.7), (0, 0, 3.02), 44.5)
cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 20.25
bpy.context.view_layer.update()

# ---- 장식 자리: 트리 겉면의 점을 카메라로 비춘 화면 좌표(세로 길이를 1로 본 값)
def proj(p):
    v = world_to_camera_view(s, cam, Vector(p)); return [round((v.x-.5)*ASPECT, 4), round(1-v.y, 4)]
def row(z, k, dz=0, f=.80):
    r = radius(z); o = []
    for i in range(k):
        u = 0 if k == 1 else (2*i/(k-1)-1); x = u*r*f
        o.append((x, -math.sqrt(max(.02, r*r-x*x))-.04, z-dz*(1-u*u)))
    return o
def spread(P):
    """편지가 적을 때도 고루 퍼지게, 이미 쓴 자리에서 가장 먼 자리부터 차례를 매긴다"""
    P = P[:]; o = [P.pop(len(P)//2)]
    while P: o.append(P.pop(max(range(len(P)), key=lambda i: min(math.dist(P[i], q) for q in o))))
    return o
light = [p for z, k, f in LIGHT for p in row(z, k, .10, f)]
orn = [p for z, k, f in ORN for p in row(z, k, .06, f)]
gift = [(x, y, gz(0, -y)) for y, xs in GIFT for x in xs]
json.dump({k: spread([proj(p) for p in v]) for k, v in (('light', light), ('ornament', orn), ('gift', gift))}, open(os.path.join(out, VIEW+'.json'), 'w'))

# 전구를 거는 전선: 같은 줄의 자리를 늘어진 곡선으로 잇는다
WIRE = mat('wire', (.50, .32, .10), .35, 1)
for z, k, _ in LIGHT:
    r = radius(z)*1.02; c = bpy.data.curves.new('wire', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = .011
    sp = c.splines.new('POLY'); P = []
    for q in range(49):
        a = math.pi*(-.02+1.04*q/48); u = -math.cos(a); P.append((r*u, -r*math.sin(a)-.05, z+.10-.10*(1-u*u)))
    sp.points.add(len(P)-1)
    for pt, p in zip(sp.points, P): pt.co = (*p, 1)
    c.materials.append(WIRE); s.collection.objects.link(bpy.data.objects.new('wire', c))

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.dirname(os.path.abspath(__file__)), f'tree_{VIEW}.blend'))
s.render.filepath = os.path.join(out, VIEW+'.png'); bpy.ops.render.render(write_still=True)
