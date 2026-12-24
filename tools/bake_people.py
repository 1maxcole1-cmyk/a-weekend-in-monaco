import bpy,os,glob,sys,io,contextlib,cv2,numpy as np
R='raw/rb/Assets/Avatars/'
L=[('player','Adults/Male_Adult_08',1024),('swim','Professions/Sports_Male_01',1024)]+[(n,p,512) for n,p in [('m16','Adults/Male_Adult_16'),('m12','Adults/Male_Adult_12'),('m3','Adults/Male_Adult_03'),('f1','Adults/Female_Adult_01'),('f8','Adults/Female_Adult_08'),('f17','Adults/Female_Adult_17'),('f5','Adults/Female_Adult_05'),('fp2','Adults/Female_Party_02'),('b2','Professions/Business_Male_02'),('bf4','Professions/Business_Female_04'),('waiter','Professions/Business_Male_06'),('m06','Adults/Male_Adult_06'),('m10','Adults/Male_Adult_10'),('m14','Adults/Male_Adult_14'),('m01','Adults/Male_Adult_01'),('f3','Adults/Female_Adult_03'),('f12','Adults/Female_Adult_12'),('f15','Adults/Female_Adult_15'),('fp1','Adults/Female_Party_01'),('bf3','Professions/Business_Female_03'),('police','Professions/Police_Male_01'),('medic','Professions/Medical_Male_01'),('fmedic','Professions/Medical_Female_01'),('guard','Professions/Security_Male_01'),('crew','Professions/Construction_Male_03'),('b1','Professions/Business_Male_01'),('b4','Professions/Business_Male_04'),('bf2','Professions/Business_Female_02'),('chef','Professions/Chef_Female_01'),('m04','Adults/Male_Adult_04'),('m20','Adults/Male_Adult_20'),('f10','Adults/Female_Adult_10')]]
out='people/'
only=sys.argv[1:]
for name,p,sz in L:
    if only and name not in only: continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with contextlib.redirect_stdout(io.StringIO()): bpy.ops.wm.fbx_import(filepath=glob.glob(R+p+'/Export/*.fbx')[0])
    T=glob.glob(R+p+'/Textures/*.tga')
    arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
    for o in list(bpy.data.objects):
        if o.type=='EMPTY': bpy.data.objects.remove(o)
    ms=[o for o in bpy.data.objects if o.type=='MESH']
    for o in ms: # low versions dropped
        pass
    def tex(key,alpha=False,s=sz):
        c=[t for t in T if key in os.path.basename(t).lower()]
        if not c: return None
        im=cv2.imread(sorted(c,key=len)[0],cv2.IMREAD_UNCHANGED); 
        if im is None:
            i=bpy.data.images.load(sorted(c,key=len)[0]); w,h=i.size; a=np.array(i.pixels[:],np.float32).reshape(h,w,-1)[::-1]; im=np.clip(a[...,[2,1,0,3]]*255+.5,0,255).astype(np.uint8)
        im=cv2.resize(im,(s,s),interpolation=cv2.INTER_AREA)
        q=f'/tmp/tx_{name}_{key}.'+('png' if alpha else 'jpg')
        cv2.imwrite(q,im if alpha else im[...,:3],[cv2.IMWRITE_JPEG_QUALITY,86] if not alpha else []); return bpy.data.images.load(q)
    for m in {s.material for o in ms for s in o.material_slots if s.material}:
        k=m.name.lower(); part='opacity' if 'opacity' in k else 'head' if 'head' in k else 'body'
        m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); b=nt.nodes.new('ShaderNodeBsdfPrincipled'); o=nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(b.outputs[0],o.inputs[0]); b.inputs['Roughness'].default_value=.75;b.inputs['Metallic'].default_value=0
        al=part=='opacity'; im=tex(part+'_color',al,sz//2 if al else sz); 
        if im is None: print('no tex',name,part,[os.path.basename(t) for t in T]); continue
        n=nt.nodes.new('ShaderNodeTexImage'); n.image=im; nt.links.new(n.outputs[0],b.inputs['Base Color'])
        if al: nt.links.new(n.outputs[1],b.inputs['Alpha']); m.blend_method='CLIP'
        if not al and name in('player','swim'):
            im=tex(part+'_normal',False,1024)
            if im:
                im.colorspace_settings.name='Non-Color'; n=nt.nodes.new('ShaderNodeTexImage'); n.image=im; g=nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(n.outputs[0],g.inputs[1]); nt.links.new(g.outputs[0],b.inputs['Normal'])
        m.name=part
    bpy.ops.object.select_all(action='SELECT'); bpy.context.view_layer.objects.active=arm
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    for o in ms: o.parent=arm
    arm.name='Bip01'
    with contextlib.redirect_stdout(io.StringIO()): bpy.ops.export_scene.gltf(filepath=out+name+'.glb',export_format='GLB',export_animations=False,export_skins=True,export_morph=False,export_image_format='AUTO',export_yup=True,export_all_influences=False,export_tangents=False)
    print(name,[(o.name,len(o.data.vertices),len(o.data.polygons)) for o in ms],os.path.getsize(out+name+'.glb'))
