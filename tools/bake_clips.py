import bpy,sys,os,json,numpy as np,math,io,contextlib
from mathutils import Matrix
R='raw/rb/Assets/Animations/all_animations_max_motextr_'
CL=[('idle','static/m_idle_neutral_01'),('look','static/m_idle_look_around_01'),('walk','xy/m_walk_neutral_01'),('stroll','xy/m_walk_stroll_01'),('run','xy/m_run_neutral_01'),('brisk','xy/m_walk_fast_01'),('brisk2','xy/m_walk_fast_02'),('jog','xy/m_run_slow_01'),('sprint','xy/m_run_fast_01'),('cool','xy/m_walk_cool_01'),('fbrisk','xy/f_walk_fast_01'),('sit','static/m_sit_table_breathe_01'),('sitlook','static/m_sit_table_idle_look_around'),('drink','static/m_drink_drinking'),('wave','static/m_wave_01'),('talk','static/m_gestic_talk_neutral_01'),('phone','static/m_cell_phone_textmessage'),('fidle','static/f_idle_neutral_01'),('fwalk','xy/f_walk_neutral_01'),('fstroll','xy/f_walk_stroll_01'),('fsit','static/f_sit_table_breathe_01'),('fsitlook','static/f_sit_table_idle_look_around'),('ftalk','static/f_gestic_talk_neutral_01'),('listen','static/m_gestic_listen_neutral_02'),('flisten','static/f_gestic_listen_neutral_01'),('laugh','static/m_gestic_laugh_low'),('flaugh','static/f_gestic_laugh_low'),('cheer','static/m_cheer_01'),('cheer2','static/m_cheer_04'),('fcheer','static/f_cheer_01'),('fcheer2','static/f_cheer_03'),('clap','static/m_claphands_01'),('fclap','static/f_claphands_01'),('call','static/m_cell_phone_talk_01'),('fphone','static/f_cell_phone_textmessage'),('photo','static/m_take_picture'),('fphoto','static/f_take_picture'),('fbag','static/f_hold_bag_idle_01'),('talk2','static/m_gestic_talk_excited_01'),('ftalk2','static/f_gestic_talk_excited_01'),('limp','xy/m_walk_bruised'),('fproud','xy/f_walk_self-assured'),('walk2','xy/m_walk_neutral_02'),('fwalk2','xy/f_walk_neutral_02'),('wait','static/m_idle_waiting_01'),('fwait','static/f_idle_waiting_01'),('glass','static/m_drink_idle'),('fglass','static/f_drink_idle'),('sit2','static/m_sit_table_gestic_shrug_01'),('fsit2','static/f_sit_table_idle_relaxed_01'),('chair','static/m_sit_chair_idle_neutral_01'),('flook','static/f_idle_look_around_01'),('invite','static/m_invite_sit'),('crouch','static/m_crouch_idle'),]
YUP=Matrix(((1,0,0,0),(0,0,1,0),(0,-1,0,0),(0,0,0,1)))
bones=None;meta=[];blob=b''
face=('Eye','Jaw','Lip','Mouth','Masseter','Caninus','Cheek','brow','Nose','Tongue')
for name,f in CL:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with contextlib.redirect_stdout(io.StringIO()): bpy.ops.wm.fbx_import(filepath=R+f+'.max.fbx')
    a=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
    sc=bpy.context.scene
    act=a.animation_data.action if a.animation_data else None
    r=act.frame_range; fps=sc.render.fps/sc.render.fps_base
    if bones is None: bones=[b.name for b in a.data.bones if not any(k in b.name for k in face)]
    par={b.name:(b.parent.name if b.parent else None) for b in a.data.bones}
    F=np.arange(int(r[0]),int(r[1])+1); step=1 if name in('walk','stroll','run','fwalk','fstroll','brisk','brisk2','jog','sprint','cool','fbrisk','limp','fproud','walk2','fwalk2') else 3; step=max(1,round(step*fps/30)); F=F[::step]
    Q=np.zeros((len(F),len(bones),4));L=np.zeros((len(F),3));W=np.zeros((len(F),3))
    for i,fr in enumerate(F):
        sc.frame_set(int(fr))
        pb=a.pose.bones
        for j,b in enumerate(bones):
            m=pb[b].matrix
            if par[b]: m=pb[par[b]].matrix.inverted()@m
            else:
                m=YUP@a.matrix_world@m; L[i]=m.to_translation()
            q=m.to_quaternion(); q.normalize(); Q[i,j]=(q.x,q.y,q.z,q.w)
        W[i]=a.matrix_world.to_translation()
    v=float((L[-1]-L[0])[2]/((len(F)-1)*step/fps)); L[:,2]-=np.linspace(0,(L[-1]-L[0])[2],len(F))
    for i in range(1,len(F)):
        s=np.sign(np.sum(Q[i]*Q[i-1],1));s[s==0]=1;Q[i]*=s[:,None]
    drift=L[-1]-L[0]
    print(name,'v',round(v,2),'frames',len(F),'fps',fps/step,'pelvis',np.round(L[0],3),'drift',np.round(drift,2),'obj',np.round(W[-1]-W[0],2),'loopgap',round(float(np.abs(Q[-1]-Q[0]).max()),3),'rng',np.round(np.ptp(L,0),2), len(bones))
    meta.append(dict(n=name,f=len(F),fps=round(fps/step,3),v=round(v,3),o=len(blob)))
    blob+=np.round(Q*32767).astype('<i2').tobytes()+np.round(L*1000).astype('<i2').tobytes()
json.dump(dict(bones=bones,clips=meta),open('people/anims.json','w'))
open('people/anims.bin','wb').write(blob);print(len(blob))
