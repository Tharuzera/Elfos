import re,json,math,sys
src=sys.argv[1];s=open(src).read()
def arr(block,key):
    m=re.search(key+r': \*\d+ \{\s*a: ([^}]*)\}',block)
    return [float(x) for x in m.group(1).replace('\n','').split(',')] if m else []
geos={};models={}
for m in re.finditer(r'Geometry: (\d+), "Geometry::([^"]+)", "Mesh" \{(.*?)\n\t\}',s,re.S):
    gid,name,b=m.groups();geos[gid]=dict(name=name,v=arr(b,'Vertices'),idx=[int(x) for x in arr(b,'PolygonVertexIndex')],uv=arr(b,'UV'))
for m in re.finditer(r'Model: (\d+), "Model::([^"]+)", "(Mesh|Null)" \{(.*?)\n\t\}',s,re.S):
    mid,name,typ,b=m.groups()
    def P(k):
        mm=re.search(r'P: "'+k+r'", "[^"]*", "[^"]*", "A[^"]*",([^\n]*)',b)
        return [float(x) for x in mm.group(1).split(',')] if mm else [0,0,0]
    models[mid]=dict(name=name,typ=typ,t=P('Lcl Translation'),r=P('Lcl Rotation'))
conn=re.findall(r'C: "OO",(\d+),(\d+)',s)
g2m={a:b for a,b in conn if a in geos and b in models}
par={a:b for a,b in conn if a in models}
def rotmat(rx,ry,rz):
    rx,ry,rz=[math.radians(a) for a in (rx,ry,rz)]
    cx,sx,cy,sy,cz,sz=math.cos(rx),math.sin(rx),math.cos(ry),math.sin(ry),math.cos(rz),math.sin(rz)
    X=[[1,0,0],[0,cx,-sx],[0,sx,cx]];Y=[[cy,0,sy],[0,1,0],[-sy,0,cy]];Z=[[cz,-sz,0],[sz,cz,0],[0,0,1]]
    mul=lambda A,B:[[sum(A[i][k]*B[k][j] for k in range(3)) for j in range(3)] for i in range(3)]
    return mul(Z,mul(Y,X))
def apply(mid,p):
    while mid in models:
        mo=models[mid];R=rotmat(*mo['r']);t=mo['t'];x,y,z=p
        p=[R[0][0]*x+R[0][1]*y+R[0][2]*z+t[0],R[1][0]*x+R[1][1]*y+R[1][2]*z+t[1],R[2][0]*x+R[2][1]*y+R[2][2]*z+t[2]]
        mid=par.get(mid)
    return p
groups={}
for mid,mo in models.items():
    if mo['typ']=='Null':groups[mo['name']]=dict(pivot=apply(mid,[0,0,0]),rot=mo['r'],parent=models.get(par.get(mid),{}).get('name'),parts=[])
parts=[]
for gid,g in geos.items():
    mid=g2m[gid];V=g['v'];W=[apply(mid,V[i:i+3]) for i in range(0,len(V),3)]
    pos=[];uv=[];poly=[];pu=[];k=0;uvs=g['uv']
    for ix in g['idx']:
        end=ix<0;vi=~ix if end else ix;poly.append(vi);pu.append(uvs[2*k:2*k+2]);k+=1
        if end:
            for j in range(1,len(poly)-1):
                for q in (0,j,j+1):pos+=W[poly[q]];uv+=pu[q]
            poly=[];pu=[]
    grp=models[par[mid]]['name'] if par.get(mid) in models else None
    xs=[p[0] for p in W];ys=[p[1] for p in W];zs=[p[2] for p in W]
    parts.append(dict(name=g['name'],group=grp,min=[min(xs),min(ys),min(zs)],max=[max(xs),max(ys),max(zs)],pos=pos,uv=uv))
json.dump(dict(groups=groups,parts=parts),open(sys.argv[2],'w'))
for k,v in groups.items():print('GROUP',k,[round(x,2) for x in v['pivot']],'rot',v['rot'],'parent',v['parent'])
for p in sorted(parts,key=lambda p:(p['group'] or '',-p['max'][1])):print(' ',(p['group'] or '-').ljust(8),p['name'].ljust(8),[round(v,1) for v in p['min']],[round(v,1) for v in p['max']])
