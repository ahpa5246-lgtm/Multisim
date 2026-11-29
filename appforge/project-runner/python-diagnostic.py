import ast, pathlib, subprocess, sys, json, os
root=pathlib.Path('/work')
errors=[]
for p in sorted(root.rglob('*.py')):
    try: ast.parse(p.read_text(encoding='utf-8'),filename=str(p.relative_to(root)))
    except (SyntaxError,UnicodeError) as e: errors.append(str(e))
if errors:
    print(json.dumps({'phase':'syntax','passed':False,'errors':errors}))
    sys.exit(1)
# Candidate tests are diagnostic only. They can never establish independent acceptance.
env={**os.environ,'PYTHONPATH':'/work'}
try:
    proc=subprocess.run([sys.executable,'-s','-B','-m','unittest','discover','-s','tests','-v'],cwd=root,env=env,timeout=25,capture_output=True,text=True) if (root/'tests').is_dir() else None
    print(json.dumps({'phase':'candidate-tests','passed':proc is not None and proc.returncode==0,'stdout':proc.stdout[-10000:] if proc else '', 'stderr':proc.stderr[-10000:] if proc else 'No tests directory'}))
    sys.exit(0 if proc is not None and proc.returncode==0 else 1)
except subprocess.TimeoutExpired:
    print(json.dumps({'phase':'candidate-tests','passed':False,'errors':['Test timeout']}))
    sys.exit(1)
