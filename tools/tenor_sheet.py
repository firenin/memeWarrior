# 움짤의 처음·중간·끝 장면을 한 그림으로 붙인다. python3 tools/tenor_sheet.py <임시폴더> <이름.jpg> <id> [id ...]
import json,io,sys,urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image,ImageDraw
d,out,*ids=sys.argv[1:];a=json.load(open(d+'/found.json',encoding='utf8'));ids=ids[:30]
def load(i):
  try:
    im=Image.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request(a[i]['tiny'],headers={'User-Agent':'Mozilla/5.0'}),timeout=15).read()));o=[]
    for f in (0,im.n_frames//2,im.n_frames-1):
      im.seek(f);c=im.convert('RGB');c.thumbnail((140,140));o.append(c.copy())
    return o
  except Exception as e:print(i,e);return []
with ThreadPoolExecutor(4) as p:r=list(p.map(load,ids))
W=3;s=Image.new('RGB',(W*440,-(-len(ids)//W)*162),'white');g=ImageDraw.Draw(s)
for n,(i,o) in enumerate(zip(ids,r)):
  X,Y=n%W*440,n//W*162
  g.text((X+2,Y+2),f"{i} {a[i]['date']} {a[i]['size']/1e6:.1f}M {a[i]['q']}".encode('ascii','ignore').decode(),fill='red')
  for j,c in enumerate(o):s.paste(c,(X+j*145,Y+16))
s.save(d+'/'+out,quality=85);print(d+'/'+out)
