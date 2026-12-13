from pathlib import Path
import os,re,json
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.pagesizes import A4
from PIL import Image
root=Path.cwd()
os.chdir('docs')
for k,f in [('R','arial.ttf'),('B','arialbd.ttf'),('M','consolab.ttf')]:fm.registerFont(TTFont(k,'C:/Windows/Fonts/'+f))
fm.registerFont(TTFont('X','../art/fonts/BarlowCondensed-SemiBold.ttf'))
fm.registerFont(TTFont('L','../art/fonts/LilitaOne-Regular.ttf'))
src=Path('Game-Design.md').read_text(encoding='utf-8')
proofs=json.loads(Path('../data/proofs.json').read_text())
levels={x['id']:x for x in json.loads(Path('../data/levels.json').read_text())}
parts=re.split(r'\n## (\d{2}) (.+)\n',src)
pages={int(parts[i]):(parts[i+1],parts[i+2].strip()) for i in range(1,len(parts),3)}
dest=root/'output/pdf/Purrgrid-Bay.pdf'
dest.parent.mkdir(parents=True,exist_ok=True)
W,H=A4
L=43;T=W-L*2
C=canvas.Canvas(str(dest),pagesize=A4,pageCompression=1)
C.setTitle('Purrgrid Bay / Game design and release guide')
C.setAuthor('Purrgrid Bay')
dark='#0C3440';ink='#1D334D';muted='#506882';teal='#0D706B';sky='#2976AC';line='#D4E1EB';paper='#F1F6FA';gold='#FFC34B';white='#FFFFFF';aqua='#69EEE1'
def box(x,y,w,h,fill,r=0):
 if skip:return
 C.setFillColor(HexColor(fill));C.roundRect(x,H-y-h,w,h,r,stroke=0,fill=1)
def txt(x,y,s,sz=11,font='R',color=ink,align=0):
 if skip:return
 C.setFont(font,sz);C.setFillColor(HexColor(color))
 (C.drawString,C.drawCentredString,C.drawRightString)[align](x,H-y,s)
def pic(f,x,y,w,h):
 if skip:return
 C.drawImage(f,x,H-y-h,width=w,height=h,mask='auto')
def length(t,f,z):return fm.stringWidth(t,f,z)
def layout(s,z,w,f):
 links={}
 def mark(m):
  links[m[1]]=m[2]
  return m[1].replace(' ','~')
 s=re.sub(r'\[([^\]]+)\]\(([^)]+)\)',mark,s)
 out=[];line=''
 for t in s.split():
  t=t.replace('~',' ')
  test=line+' '+t if line else t
  if length(test,f,z)>w and line:out.append(line);line=t
  else:line=test
  if length(line,f,z)>w+.4:
   if not skip:print('OVER',pg,line)
 if line:out.append(line)
 return out,links
def para(x,y,t,w,z,height,f='R',color=ink):
 ll,links=layout(t,z,w,f)
 for s in ll:
  txt(x,y+z,s,z,f,color)
  for title,url in links.items():
   if not skip and title in s:
    a=x+length(s.split(title)[0],f,z)
    b=a+length(title,f,z)
    txt(a,y+z,title,z,f,sky);box(a,y+z+1,b-a,.5,sky)
    C.linkURL(url,(a,H-y-z-3,b,H-y+1),relative=0,thickness=0)
  y+=height
 return y
def table(y,s,k):
 rows=[r.strip('|').split('|') for i,r in enumerate(s.splitlines()) if i!=1]
 weights={3:[.155,.37,.475],4:[.169,.411,.42],5:[.135,.135,.31,.19,.23],6:[.205,.12,.12,.13,.425],8:[.2,.8],9:[.18,.42,.40],10:[.18,.42,.4],11:[.20,.80],12:[.32,.68],13:[.12,.39,.49],14:[.22,.35,.43],15:[.255,.095,.65],16:[.20,.80],18:[.187,.813],19:[.22,.35,.43]}[pg]
 widths=[a*T for a in weights]
 for r,row in enumerate(rows):
  size=10.5*k;leading=14.1*k;pad=6.9*k
  def f(i):return 'B' if i==0 or r==0 else 'R'
  h=pad*2+max(len(layout(cell,size,widths[i]-14,f(i))[0]) for i,cell in enumerate(row))*leading
  box(L,y,T,h,dark if r==0 else paper if r%2 else white)
  x=L
  for i,cell in enumerate(row):
   para(x+7,y+pad-1,cell,widths[i]-14,size,leading,f(i),white if not r else teal if not i else ink)
   x+=widths[i]
  y+=h
  box(L,y-.5,T,.5,line)
 return y+12*k
def board(y,id):
 data=levels[id];trace=proofs[id]['trace']
 n=len(data['rows'])
 colors={'A':'#45DBC4','B':'#FB8058','C':'#FFCB56','D':'#A6A2FA','X':'#FFF1AC','.':'#234553','#':'#758694'}
 size=110/n
 box(L,y,T,149,paper,9)
 for j in range(3):
  board=''.join(data['rows']) if not j else trace[j-1][-1]
  x=L+16+j*169
  box(x-3,y+7,116,116,dark,5)
  for i,c in enumerate(board):
   u=x+i%n*size;v=y+10+i//n*size
   box(u,v,size-1,size-1,colors[c],3)
   txt(u+size/2,v+size*.68,c,10.5,'M',dark if c not in '.#' else white,1)
   if trace[j][0]==i and not skip:
    C.setLineWidth(2);C.setStrokeColor(HexColor(white));C.roundRect(u-.5,H-v-size+.5,size,size,4,stroke=1,fill=0)
  ii=trace[j][0]
  txt(x+120,y+56,'TAP',10,'X',teal)
  txt(x+120,y+73,chr(65+ii%n)+str(1+ii//n),12,'M',dark)
  txt(x+54,y+139,('Start' if not j else 'After '+str(j))+'   /   '+str(data['energy'] if not j else trace[j-1][4])+' charge',9,'B',muted,1)
 return y+160
def imageblock(y,s):
 if s.startswith('!['):
  cap,f=re.match(r'!\[(.*)\]\((.*?)\)',s).groups()
  pic(f,L,y,T,T*9/16)
  txt(L,y+T*9/16+14,cap,9.4,'R',muted)
  return y+T*9/16+26
 if s.startswith('<img'):
  imgs=re.findall(r'src="([^"]+)"',s)
  high=269 if pg==8 else 125
  widths=[]
  for f in imgs:
   with Image.open(f) as im:widths.append(im.width/im.height*high)
  gap=(T-sum(widths))/4
  x=L+gap;box(L,y,T,high+34,paper,8)
  for i,f in enumerate(imgs):
   pic(f,x,y+6,widths[i],high)
   txt(x+widths[i]/2,y+high+23,(['Voyage','Storm','Settings'] if pg==8 else ['1920 x 1080','800 x 1200','800 x 800'])[i],9.3,'B',muted,1)
   x+=widths[i]+gap
  return y+high+44
 if 'boards' in s:return board(y,s.split()[2])
 if 'metrics' in s:
  box(L,y,T,65,dark,7)
  for i,(a,b) in enumerate([('48','Voyage runs'),('289','Moves at par'),('26','One viable opener'),('14','One shortest route')]):
   txt(L+15+125*i,y+30,a,22,'L',gold if i<2 else aqua)
   txt(L+15+125*i,y+49,b,10,'B',white)
  return y+78
 if 'palette' in s:
  for i,(color,name) in enumerate([('#45DBC4','A    Wave'),('#FB8058','B    Diamond'),('#FFCB56','C    Sun'),('#A6A2FA','D    Star')]):
   x=L+(T+6)/4*i
   box(x,y,(T-18)/4,59,color,6);txt(x+11,y+23,name,14,'L',dark);txt(x+11,y+44,color,10.3,'M',dark)
  return y+73
 raise ValueError(s)
def body(k):
 y=108
 for j,s in enumerate(pages[pg][1].split('\n\n')):
  if s.startswith('### '):
   txt(L,y+16*k,s[4:],15.8*k,'B',teal);y+=24*k
  elif s.startswith('|'):y=table(y,s,k)
  elif s.startswith(('![','<')):y=imageblock(y,s)
  else:
   y=para(L,y,s,T, (12.5 if j==0 else 11.4)*k,(17.8 if j==0 else 16.2)*k,'B' if not j else 'R',dark if not j else ink)
   y+=(14 if not j else 12)*k
 return y
skip=False
C.bookmarkPage('p1');C.addOutlineEntry('01  Navigation','p1',0)
box(0,0,W,H,dark)
pic('../art/cover-1920x1080.png',0,0,W,W*9/16)
txt(L,380,'STUDIO EDITION    /    HTML5    /    ENGLISH',14,'X',aqua)
txt(W-L,380,'DEC 2026     2.0',14,'X',aqua,2)
txt(L,438,'Game design & release guide',36,'L',white)
txt(L,477,'Read the tide. Route the cores. Bring the harbor back to life.',14,'B',gold)
for i,(n,t,d) in enumerate([(2,'Play','Opening, rules and worked routes'),(6,'Progression','Voyage, Storm and Night Shift'),(8,'Presentation','Controls, illustration and adaptive music'),(11,'Engineering','Saves, source files and regression tests'),(14,'Release','Playtests, launch plan, store copy and metrics')]):
 y=516+i*46
 box(L,y,T,.6,'#426371')
 txt(L,y+28,'%02d'%n,13,'M',aqua)
 txt(L+47,y+28,t,13.7,'B',white)
 txt(L+172,y+28,d,11.1,'R','#D4E8EB')
 C.linkRect('',f'p{n}',(L,H-y-44,W-L,H-y),relative=0,thickness=0)
txt(L,786,'Open Purrgrid-Bay.html to play. For the hardest route, select Chart, Storm, then 12.',11,'R',white)
C.showPage()
for pg,(title,_) in pages.items():
 C.bookmarkPage(f'p{pg}');C.addOutlineEntry(f'{pg:02d}  '+title,f'p{pg}',0)
 section='PLAY' if pg<6 else 'PROGRESSION' if pg<8 else 'PRESENTATION' if pg<11 else 'ENGINEERING' if pg<14 else 'RELEASE'
 txt(L,38,'PURRGRID BAY',14,'X',teal)
 txt(W-L,38,section,12,'X',muted,2)
 box(L,48,T,.55,line);box(L,47,61,2.3,teal)
 txt(L,86,f'{pg:02d}',22,'M',teal)
 txt(L+44,86,title,25,'L',dark)
 skip=True;k=1.123
 while body(k)>783 and k>.80:k-=.009
 skip=False;y=body(k)
 print(pg,round(k,3),round(y));assert y<=786
 box(L,794,T,.65,line)
 txt(L,814,'PURRGRID BAY     /     DESIGN & RELEASE     /     2.0',10.6,'X',muted)
 txt(W-L-60,814,'CONTENTS',10.6,'X',teal,2)
 C.linkRect('','p1',(W-L-111,H-818,W-L-58,H-800),relative=0,thickness=0)
 txt(W-L,814,f'{pg:02d} / 19',9.8,'M',dark,2)
 C.showPage()
C.save()
