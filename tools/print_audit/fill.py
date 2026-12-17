import subprocess,glob,sys
from PIL import Image
pdf=sys.argv[1]
subprocess.run(f'rm -f /tmp/aud/q-*.png; pdftoppm -r 20 -png {pdf} /tmp/aud/q',shell=True)
res=[]
for k,f in enumerate(sorted(glob.glob('/tmp/aud/q-*.png')),1):
    im=Image.open(f).convert('L');w,h=im.size;px=im.load();last=0
    for y in range(int(h*0.93)):
        if any(px[x,y]<200 for x in range(0,w,2)):last=y
    res.append((k,round(last/h*100)))
print('low:',[r for r in res if r[1]<45],'pages',len(res))
