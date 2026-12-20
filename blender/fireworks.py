# 0시 하늘에서 메모가 되는 불꽃 그림. 가운데는 글자리라서 어둡게 비워 둔다
# blender -b --factory-startup -P fireworks.py -- <출력폴더>   (흑백 모양 3가지, 색은 pack.py가 입힌다)
import bpy, math, random, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
out = sys.argv[-1]
# 이름: (불꽃 줄기 수, 아래로 처지는 정도, 길이 묶음, 끝 구슬 크기)
SHAPES = {'a': (78, .05, (1, .97, .93), .017), 'b': (64, .17, (1, .9, .78), .011), 'c': (84, .04, (1, .70), .015)}
for name, (n, drop, lens, dot) in SHAPES.items():
    s = reset(960, 960, 24, False); rnd = random.Random(name)
    bg = next(q for q in s.world.node_tree.nodes if q.type == 'BACKGROUND'); bg.inputs['Color'].default_value = (0, 0, 0, 1)
    s.view_settings.view_transform = 'Raw'; s.view_settings.look = 'None'; s.cycles.use_denoising = False
    c = camera((0, -10, 0), (0, 0, 0), 50); c.data.type = 'ORTHO'; c.data.ortho_scale = 2.36
    m = bpy.data.materials.new('spark'); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; N.clear()
    geo, ln, ramp, em, o = (N.new(k) for k in ('ShaderNodeNewGeometry', 'ShaderNodeVectorMath', 'ShaderNodeValToRGB', 'ShaderNodeEmission', 'ShaderNodeOutputMaterial'))
    ln.operation = 'LENGTH'; L.new(geo.outputs['Position'], ln.inputs[0]); L.new(ln.outputs['Value'], ramp.inputs[0]); L.new(ramp.outputs[0], em.inputs['Color']); L.new(em.outputs[0], o.inputs['Surface'])
    e = ramp.color_ramp.elements; e[0].position = .10; e[0].color = (.0, .0, .0, 1); e[1].position = .93; e[1].color = (1, 1, 1, 1)
    for p, v in ((.45, .035), (.66, .20), (.82, .62)): q = e.new(p); q.color = (v, v, v, 1)
    for i in range(n):
        a = 2*math.pi*i/n+rnd.uniform(-.03, .03); R = lens[i % len(lens)]*rnd.uniform(.94, 1.0)*.98
        def at(q): return (R*q*math.cos(a), 0, R*q*math.sin(a)+drop*.5*q-drop*1.5*q*q*q*R)
        cu = bpy.data.curves.new('s', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .0062; sp = cu.splines.new('POLY'); sp.points.add(23)
        for k, p in enumerate(sp.points): q = .10+.90*k/23; p.co = (*at(q), 1); p.radius = .25+.95*q**2
        cu.materials.append(m); s.collection.objects.link(bpy.data.objects.new('s', cu))
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=dot*rnd.uniform(.7, 1.25), location=at(1)); bpy.context.object.data.materials.append(m)
        if i % 2 == 0:  # 사이사이 떠 있는 작은 불티
            b, q = a+rnd.uniform(-.06, .06), rnd.uniform(.62, 1.08); bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=rnd.uniform(.004, .009), location=(q*math.cos(b), 0, q*math.sin(b)-drop*.6*q)); bpy.context.object.data.materials.append(m)
    s.render.filepath = os.path.join(out, f'fire_{name}.png'); bpy.ops.render.render(write_still=True)
