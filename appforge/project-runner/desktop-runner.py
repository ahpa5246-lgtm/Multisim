import json, subprocess, os, time, hashlib, tempfile, shutil
from pathlib import Path
suite=json.loads(Path('/suite/suite.json').read_text())
def cmd(*args):
    return subprocess.check_output(args, stderr=subprocess.DEVNULL, timeout=3)
wm=subprocess.Popen(['openbox'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
checks=[]
try:
    time.sleep(.5)
    for case in suite['cases']:
        data=tempfile.mkdtemp(dir='/tmp')
        child=subprocess.Popen(['python3','/work/'+suite['entry']],cwd='/work',env={**os.environ,'APPFORGE_DATA_DIR':data},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,start_new_session=True)
        observations=[]; passed=False; screenshot=None
        try:
            window=None
            for i in range(40):
                if child.poll() is not None: raise RuntimeError('Application exited before opening window')
                try:
                    window=cmd('xdotool','search','--onlyvisible','--pid',str(child.pid)).decode().splitlines()[-1]
                    break
                except (subprocess.SubprocessError,IndexError): time.sleep(.1)
            if not window: raise RuntimeError('No application window')
            cmd('xdotool','windowactivate','--sync',window)
            for step in case['steps']:
                action=step['action']
                if action=='click': cmd('xdotool','mousemove',str(step['x']),str(step['y']),'click','1')
                elif action=='type': cmd('xdotool','type','--clearmodifiers','--',step['value'])
                elif action=='key': cmd('xdotool','key','--clearmodifiers',step['value'])
                elif action=='window-title':
                    actual=cmd('xdotool','getwindowname',window).decode().strip()
                    observations.append({'expected':step['value'],'actual':actual})
                    if actual!=step['value']: raise RuntimeError('Window title mismatch')
                time.sleep(.2)
            screenshot=hashlib.sha256(cmd('import','-window','root','png:-')).hexdigest()
            passed=child.poll() is None
        except Exception as e: observations.append({'error':str(e)[:1000]})
        finally:
            try: os.killpg(child.pid,9)
            except ProcessLookupError: pass
            child.wait(timeout=3)
            shutil.rmtree(data,ignore_errors=True)
        checks.append({'requirementId':case['requirementId'],'passed':passed,'evidence':json.dumps({'observations':observations,'screenshotSha256':screenshot})})
finally:
    wm.terminate()
print(json.dumps(checks))
