"""Vehicle dimensions without importing Blender (used by the clipping test and the FX pass)."""
import ast
import pathlib

_t = ast.parse((pathlib.Path(__file__).parent / 'cars.py').read_text())


def _spec(name):
    for n in _t.body:
        if isinstance(n, ast.Assign) and getattr(n.targets[0], 'id', '') == name:
            return eval(compile(ast.Expression(n.value), 'cars', 'eval'), {'dict': dict})


SPECS = dict(muscle=_spec('MUSCLE'), interceptor=_spec('SEDAN'), sedan=_spec('SEDAN'), taxi=_spec('TAXI'), suv=_spec('SUV'),
             truck=dict(axles=(2.15, -2.35), wheel_r=.42, track=.88, ends=(-4.0, 3.15), W=[(0, 1.16)]),
             van=dict(axles=(1.75, -1.75), wheel_r=.36, track=.88, ends=(-2.8, 2.65), W=[(0, 1.0)]))
