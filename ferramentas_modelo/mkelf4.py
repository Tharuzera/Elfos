import json,base64,io
from PIL import Image
d=json.load(open('parts3.json'));P={p['name']:p for p in d['parts']}
# completa os poucos pixels ainda no padrão do Blockbench nas luvas
im=Image.open('texture3.png').convert('RGBA');W,H=im.size;px=im.load()
TPL={(0x7b,0xd4,0xff),(0x5b,0xbc,0xf4),(0xff,0xf8,0x99),(0xf8,0xdd,0x72),(0xff,0xa7,0xa4),(0x43,0xe8,0x8d),(0xec,0xf8,0xfd),(0xb4,0xd4,0xe1),(0x6e,0x78,0x8c),(0x53,0x61,0x74)}
for n in ('mesh_17','mesh_19'):
    uv=P[n]['uv'];cells=[]
    for f in range(0,len(uv),12):
        us=uv[f:f+12:2];vs=uv[f+1:f+12:2]
        cells+=[(x,y) for x in range(round(min(us)*W),round(max(us)*W)) for y in range(round((1-max(vs))*H),round((1-min(vs))*H))]
    cnt={}
    for x,y in cells:
        c=px[x,y]
        if c[3] and c[:3] not in TPL:cnt[c]=cnt.get(c,0)+1
    dom=max(cnt,key=cnt.get)
    for x,y in cells:
        if px[x,y][:3] in TPL:px[x,y]=dom
buf=io.BytesIO();im.save(buf,'PNG');im.save('texture3_full.png')
S=0.95/125
fl=lambda p:(-p[0],p[1],-p[2])
def conv(pos,piv):
    o=[]
    for i in range(0,len(pos),3):
        x,y,z=pos[i:i+3];x,z=-x,-z
        o+=[round((x-piv[0])*S,4),round((y-piv[1])*S,4),round((z-piv[2])*S,4)]
    return o
G={'torso':((0,35,0),['mesh','mesh_4','mesh_5','mesh_26']),
 'legR':((15,30,0),['mesh_2','mesh_14']),'legL':((-15,30,0),['mesh_3','mesh_13']),
 'armR':((27,69,0),['mesh_18','mesh_16','mesh_17']),'armL':((-27,69,0),['mesh_21','mesh_20','mesh_19']),
 'head':((0,72,0),['mesh_1','mesh_6','mesh_9','mesh_10','mesh_11','mesh_12','mesh_22','mesh_23','mesh_24']),
 'nose':((0,85,-30),['mesh_25']),
 'hat':((0,100,0),['mesh_7','mesh_8','mesh_15'])}
out={'piv':{},'g':{}}
for k,(piv,lst) in G.items():
    pv=fl(piv);out['piv'][k]=[round(v*S,4) for v in pv]
    out['g'][k]=[{'p':conv(P[n]['pos'],pv),'u':[round(v,5) for v in P[n]['uv']]} for n in lst]
# olhos: centro das lentes (relativo ao pivô da cabeça), alcance e tamanho do ponto
out['eyes']=[[round(-sx*16.25*S,4),round((92.5-72)*S,4),round(30.0*S,4)] for sx in (1,-1)]
out['texel']=round(6.25*S,5)
out['eyeRange']=[round(7.5*S,4),round(7.5*S,4)]
out['dot']=round(2.4*S,4)
out['eye']=[0,round((100-72)*S,4),round(20*S,4)]
js='const ELF_DATA='+json.dumps(out,separators=(',',':'))+';\nconst ELF_TEX="data:image/png;base64,'+base64.b64encode(buf.getvalue()).decode()+'";\n'
open('elfdata4.js','w').write(js);print(len(js),out['eyes'],out['eyeRange'],out['dot'])
