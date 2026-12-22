from pathlib import Path
import subprocess,json,shutil,sys,os
base=Path(__file__).resolve().parent
verify=base/'fixtures/verify.cjs'
def check(file):
 p=subprocess.run([shutil.which('node'),'--permission','--allow-fs-read='+str(verify),'--allow-fs-read='+str(file),'--no-addons','--disallow-code-generation-from-strings','--max-old-space-size=120',str(verify),str(file)],capture_output=True,timeout=6,env={'LANG':'en_US.UTF-8','TZ':'UTC'})
 if p.returncode:
  print(p.stderr.decode()[:250]);raise ValueError(file)
 data=json.loads(p.stdout)
 fail=[k for k,v in data.items() if not k.endswith('Trace') and v!='ok']
 print(file.stem,sum(v=='ok' for v in data.values()),'of 12',fail)
 target=base/'runs'/(file.stem+'.tests.json')
 if target.exists():assert json.loads(target.read_text())==data
 else:target.write_bytes(p.stdout)
if __name__=='__main__':
 for file in (['base','status-only','reference']):
  check(base/('fixtures/'+file+'.cjs'))
 for file in sorted((base/'runs').glob('*.cjs')):
  check(file)
