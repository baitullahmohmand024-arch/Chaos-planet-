"""CHAOS PLANET placeholder hero -> rigged, animated GLB.  Run: python make_hero.py  (needs numpy)"""
import json, struct
import numpy as np

# ---------- skeleton (T-pose, metres, faces +Z, +X = character's left) ----------
BONES = [("Hips",None,(0,.75,0)),("Spine","Hips",(0,.87,0)),("Chest","Spine",(0,1.02,0)),
         ("Neck","Chest",(0,1.18,0)),("Head","Neck",(0,1.24,0))]
for s,x in (("Left",1),("Right",-1)):
    BONES += [(s+"UpperArm","Chest",(.20*x,1.12,0)),(s+"LowerArm",s+"UpperArm",(.40*x,1.12,0)),
              (s+"Hand",s+"LowerArm",(.59*x,1.12,0)),(s+"UpperLeg","Hips",(.10*x,.72,0)),
              (s+"LowerLeg",s+"UpperLeg",(.10*x,.41,0)),(s+"Foot",s+"LowerLeg",(.10*x,.10,0))]
IDX = {b[0]:i for i,b in enumerate(BONES)}
POS = {b[0]:np.array(b[2],float) for b in BONES}

COLORS = {"skin":"F2B48C","hair":"5A321C","jacket":"15161A","yellow":"FFD400","trousers":"2B2F38",
          "blue":"1677FF","white":"FFFFFF","eye":"20140E","mouth":"8E2F35","lens":"9FD8FF","teal":"18C7B5"}
MATS = list(COLORS)

# ---------- shapes ----------
def ellipsoid(c, r, nu=20, nv=14, power=1.0):
    """power < 1 gives a rounded box."""
    f = lambda a: np.sign(a)*np.abs(a)**power
    V,UV,F = [],[],[]
    for j in range(nv+1):
        p = -np.pi/2 + np.pi*j/nv
        for i in range(nu+1):
            t = 2*np.pi*i/nu
            V.append(np.array(c) + np.array(r)*[f(np.cos(p))*f(np.sin(t)), f(np.sin(p)), f(np.cos(p))*f(np.cos(t))])
            UV.append((i/nu, 1-j/nv))
    for j in range(nv):
        for i in range(nu):
            a=j*(nu+1)+i; b=a+nu+1
            if j>0: F.append((a,a+1,b))
            if j<nv-1: F.append((a+1,b+1,b))
    return np.array(V),np.array(UV),np.array(F)

def limb(a, b, r, **kw):
    a,b = np.array(a,float),np.array(b,float)
    half = np.abs(b-a)/2
    return ellipsoid((a+b)/2, np.maximum(half*1.15, r), **kw)

PARTS = []  # (name, bone, material, geometry)
def add(name,bone,mat,geo): PARTS.append((name,bone,mat,geo))

# head and face
add("Head","Head","skin",ellipsoid((0,1.47,0),(.25,.26,.23),40,30))
add("Hair","Head","hair",ellipsoid((0,1.62,-.035),(.275,.15,.255),32,20))
add("HairSweep","Head","hair",ellipsoid((.07,1.68,.13),(.19,.075,.11)))
add("Neck","Neck","skin",limb((0,1.15,0),(0,1.25,0),.065))
for s,x in (("L",1),("R",-1)):
    add("EyeWhite_"+s,"Head","white",ellipsoid((.09*x,1.49,.212),(.05,.06,.025)))
    add("Eye_"+s,"Head","eye",ellipsoid((.09*x,1.485,.236),(.027,.035,.012)))
    add("Brow_"+s,"Head","hair",ellipsoid((.09*x,1.572,.232),(.052,.012,.012)))
    add("Ear_"+s,"Head","skin",ellipsoid((.25*x,1.46,0),(.035,.06,.035)))
    for n,(cx,cy,rx,ry) in enumerate([(0,.072,.072,.009),(0,-.072,.072,.009),(-.072,0,.009,.072),(.072,0,.009,.072)]):
        add(f"Frame_{s}{n}","Head","blue",ellipsoid((.09*x+cx,1.49+cy,.262),(rx,ry,.01),power=.4))
    add("Lens_"+s,"Head","lens",ellipsoid((.09*x,1.49,.262),(.068,.068,.004),power=.4))
add("Bridge","Head","blue",ellipsoid((0,1.50,.263),(.022,.008,.008)))
add("Nose","Head","skin",ellipsoid((0,1.425,.228),(.025,.022,.028)))
add("Mouth","Head","mouth",ellipsoid((0,1.355,.208),(.065,.015,.014),24,12))

# torso
add("Torso","Chest","jacket",ellipsoid((0,1.01,0),(.19,.19,.13),power=.7))
add("Waist","Spine","jacket",ellipsoid((0,.86,0),(.165,.10,.115),power=.7))
add("Zip","Chest","yellow",ellipsoid((0,1.01,.13),(.012,.16,.008),power=.5))
add("EmblemPlanet","Chest","teal",ellipsoid((.09,1.06,.130),(.028,.028,.012)))
add("EmblemRing","Chest","yellow",ellipsoid((.09,1.06,.141),(.048,.008,.006)))
add("Pelvis","Hips","trousers",ellipsoid((0,.74,0),(.165,.09,.11),power=.8))
add("Belt","Hips","yellow",ellipsoid((0,.79,0),(.172,.025,.122),power=.5))
for i,(x,m) in enumerate([(-.11,"blue"),(.04,"teal"),(.12,"blue")]):
    add(f"Pouch{i}","Hips",m,ellipsoid((x,.755,.12),(.035,.045,.028),power=.5))

# limbs
for s,x in (("Left",1),("Right",-1)):
    P=lambda n:POS[s+n]
    add(s+"Sleeve",s+"UpperArm","jacket",limb(P("UpperArm"),P("LowerArm"),.062))
    add(s+"Forearm",s+"LowerArm","jacket",limb(P("LowerArm"),P("Hand"),.052))
    add(s+"Cuff",s+"LowerArm","yellow",ellipsoid((.565*x,1.12,0),(.025,.058,.058),power=.6))
    add(s+"Glove",s+"Hand","jacket",ellipsoid((.632*x,1.12,0),(.048,.035,.052),power=.8))
    for k,z in enumerate((-.033,-.011,.011,.033)):
        add(f"{s}Finger{k}",s+"Hand","skin",ellipsoid((.685*x,1.12,z),(.032,.013,.011),10,8))
    add(s+"Thumb",s+"Hand","skin",ellipsoid((.64*x,1.105,.058),(.018,.016,.028),10,8))
    add(s+"Thigh",s+"UpperLeg","trousers",limb(P("UpperLeg"),P("LowerLeg"),.078))
    add(s+"Shin",s+"LowerLeg","trousers",limb(P("LowerLeg"),P("Foot"),.064))
    add(s+"CargoPocket",s+"UpperLeg","trousers",ellipsoid((.17*x,.55,0),(.035,.07,.055),power=.4))
    add(s+"Shoe",s+"Foot","blue",ellipsoid((.10*x,.07,.04),(.085,.065,.14),power=.8))
    add(s+"Sole",s+"Foot","yellow",ellipsoid((.10*x,.022,.04),(.092,.022,.148),power=.6))

# ---------- glTF writer ----------
blob=bytearray(); views=[]; accs=[]
def acc(arr,ctype,typ,target=None,minmax=False):
    dtype={5126:"<f4",5123:"<u2",5121:"u1"}[ctype]
    a=np.asarray(arr,dtype=dtype)
    while len(blob)%4: blob.append(0)
    v={"buffer":0,"byteOffset":len(blob),"byteLength":a.nbytes}
    if target: v["target"]=target
    blob.extend(a.tobytes()); views.append(v)
    d={"bufferView":len(views)-1,"componentType":ctype,"count":len(a),"type":typ}
    if minmax:
        m=a.reshape(len(a),-1); d["min"]=m.min(0).tolist(); d["max"]=m.max(0).tolist()
    accs.append(d); return len(accs)-1

def normals(V,F):
    N=np.zeros_like(V)
    fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]])
    for k in range(3): np.add.at(N,F[:,k],fn)
    l=np.linalg.norm(N,axis=1,keepdims=True)
    N=np.where(l>1e-12,N/np.maximum(l,1e-12),[0,1,0])
    return N

def morphs(name,V):
    """blink / smile / mouthOpen position offsets for face parts."""
    out={k:np.zeros_like(V) for k in ("blink","smile","mouthOpen")}
    if name.startswith("Eye"):
        out["blink"][:,1]=(1.49-V[:,1])*.92
    if name=="Mouth":
        out["smile"][:,1]=.045*(np.abs(V[:,0])/.065)**2
        low=V[:,1]<1.355
        out["mouthOpen"][low,1]=(V[low,1]-1.355)*2.5-.008
    return out

def nodes_for_bones():
    nodes=[]
    for n,p,pos in BONES:
        rel=POS[n]-(POS[p] if p else 0)
        nodes.append({"name":n,"translation":rel.tolist(),
                      "children":[IDX[c] for c,cp,_ in BONES if cp==n]})
        if not nodes[-1]["children"]: del nodes[-1]["children"]
    return nodes

nodes=nodes_for_bones(); meshes=[]
ibm=[]
for n,_,_ in BONES:
    m=np.eye(4); m[:3,3]=-POS[n]; ibm.append(m.T.flatten())
skin={"joints":list(range(len(BONES))),"skeleton":0,"inverseBindMatrices":acc(ibm,5126,"MAT4")}

roots=[0]; tris=0
for name,bone,mat,(V,UV,F) in PARTS:
    n=len(V); tris+=len(F)
    J=np.zeros((n,4)); J[:,0]=IDX[bone]
    W=np.zeros((n,4)); W[:,0]=1
    prim={"attributes":{"POSITION":acc(V,5126,"VEC3",34962,True),
                        "NORMAL":acc(normals(V,F),5126,"VEC3",34962),
                        "TEXCOORD_0":acc(UV,5126,"VEC2",34962),
                        "JOINTS_0":acc(J,5121,"VEC4",34962),
                        "WEIGHTS_0":acc(W,5126,"VEC4",34962)},
          "indices":acc(F.flatten(),5123,"SCALAR",34963),"material":MATS.index(mat)}
    mesh={"name":name,"primitives":[prim]}
    if name=="Mouth" or name.startswith("Eye"):
        m=morphs(name,V)
        prim["targets"]=[{"POSITION":acc(d,5126,"VEC3",34962,True)} for d in m.values()]
        mesh["weights"]=[0]*len(m); mesh["extras"]={"targetNames":list(m)}
    meshes.append(mesh)
    roots.append(len(nodes)); nodes.append({"name":name,"mesh":len(meshes)-1,"skin":0})

def material(name):
    h=COLORS[name]
    rgb=[(int(h[i:i+2],16)/255)**2.2 for i in (0,2,4)]
    m={"name":name,"pbrMetallicRoughness":{"baseColorFactor":rgb+[.25 if name=="lens" else 1],
       "metallicFactor":0,"roughnessFactor":.1 if name=="lens" else .65}}
    if name=="lens": m["alphaMode"]="BLEND"
    return m

# ---------- animations ----------
def quat(x=0,y=0,z=0):
    def q(axis,d):
        v=[0,0,0,np.cos(np.radians(d)/2)]; v[axis]=np.sin(np.radians(d)/2); return v
    def mul(a,b):
        ax,ay,az,aw=a; bx,by,bz,bw=b
        return [aw*bx+ax*bw+ay*bz-az*by, aw*by-ax*bz+ay*bw+az*bx,
                aw*bz+ax*by-ay*bx+az*bw, aw*bw-ax*bx-ay*by-az*bz]
    return mul(mul(q(1,y),q(0,x)),q(2,z))

def clip(name,length,pose):
    times=np.linspace(0,length,25)
    frames=[pose(t/length*2*np.pi) for t in times]
    ti=acc(times,5126,"SCALAR",minmax=True)
    sam=[]; ch=[]
    for bone in frames[0]:
        if bone=="bob":
            out=acc([POS["Hips"]+[0,f["bob"],0] for f in frames],5126,"VEC3"); node,path=0,"translation"
        else:
            out=acc([quat(*f[bone]) for f in frames],5126,"VEC4"); node,path=IDX[bone],"rotation"
        ch.append({"sampler":len(sam),"target":{"node":node,"path":path}})
        sam.append({"input":ti,"output":out,"interpolation":"LINEAR"})
    return {"name":name,"samplers":sam,"channels":ch}

DOWN={"LeftUpperArm":(0,0,-75),"RightUpperArm":(0,0,75)}

def idle(p):
    s=np.sin(p)
    return {**DOWN,"bob":.008*s,"Chest":(1.5*s,0,0),"Head":(0,4*s,0)}

def gait(leg,arm,bend,lean,bob):
    def pose(p):
        s=np.sin(p)
        d={"bob":bob*abs(np.cos(p)),"Spine":(lean,0,0)}
        for side,k,z in (("Left",1,-75),("Right",-1,75)):
            d[side+"UpperLeg"]=(-leg*s*k,0,0)
            d[side+"LowerLeg"]=(bend*max(0,np.cos(p)*k),0,0)
            d[side+"UpperArm"]=(arm*s*k,0,z)
            d[side+"LowerArm"]=(0,-25*k,0)
        return d
    return pose

def victory(p):
    s=np.sin(2*p)
    return {"bob":.06*abs(np.sin(p)),"LeftUpperArm":(0,0,55+10*s),"RightUpperArm":(0,0,-55-10*s),
            "Head":(-10,0,4*s)}

anims=[clip("Idle",2.0,idle),clip("Walk",1.0,gait(28,25,45,3,.025)),
       clip("Run",.65,gait(48,50,90,12,.06)),clip("Victory",1.6,victory)]

gltf={"asset":{"version":"2.0","generator":"chaos-planet-placeholder"},"scene":0,
      "scenes":[{"nodes":roots}],"nodes":nodes,"meshes":meshes,"skins":[skin],
      "materials":[material(m) for m in MATS],"animations":anims,
      "accessors":accs,"bufferViews":views,"buffers":[{"byteLength":len(blob)}]}
js=json.dumps(gltf).encode(); js+=b" "*(-len(js)%4); blob.extend(b"\0"*(-len(blob)%4))
with open("chaos_hero.glb","wb") as f:
    f.write(struct.pack("<III",0x46546C67,2,28+len(js)+len(blob)))
    f.write(struct.pack("<II",len(js),0x4E4F534A)+js)
    f.write(struct.pack("<II",len(blob),0x004E4942)+bytes(blob))
print(f"chaos_hero.glb written: {tris} triangles, {len(BONES)} bones, {len(anims)} animations")
