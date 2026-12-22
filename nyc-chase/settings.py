"""CONFIG is defined at the top of chase.py; this shim lets the numpy-only tools import it without Blender."""
import ast
import pathlib

_src = (pathlib.Path(__file__).parent / 'chase.py').read_text()
CONFIG = next(ast.literal_eval(n.value) for n in ast.parse(_src).body
              if isinstance(n, ast.Assign) and n.targets[0].id == 'CONFIG')
