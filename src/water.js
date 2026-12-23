import * as pc from '../vendor/playcanvas.min.mjs';

// The sea. A second camera, flipped upside down below the surface, films the city so it can really reflect in the harbor

export class Water {
  constructor(app, reflect, camera) {
    const dev = app.graphicsDevice;
    this.camera = camera;
    this.t = 0;
    this.n = 0;
    this.every = 2;
    const rt = new pc.RenderTarget({
      colorBuffer: new pc.Texture(dev, {
        width: 1024,
        height: 576,
        format: pc.PIXELFORMAT_RGBA16F,
        mipmaps: false,
        minFilter: pc.FILTER_LINEAR,
        magFilter: pc.FILTER_LINEAR,
        addressU: pc.ADDRESS_CLAMP_TO_EDGE,
        addressV: pc.ADDRESS_CLAMP_TO_EDGE,
      }),
      depth: true,
    });
    const rc = (this.rc = new pc.Entity('Reflection'));
    rc.addComponent('camera', {
      layers: [reflect.id, pc.LAYERID_SKYBOX],
      priority: -5,
      renderTarget: rt,
      nearClip: 0.5,
      farClip: 9000,
      toneMapping: pc.TONEMAP_LINEAR,
      gammaCorrection: pc.GAMMA_NONE,
    });
    app.root.addChild(rc);
    this.materials = [];
    this.rt = rt;
    const sea = pc.Mesh.fromGeometry(dev, new pc.PlaneGeometry({ halfExtents: new pc.Vec2(12000, 12000), widthSegments: 30, lengthSegments: 30 }));
    this.surface(app, sea, 0, [0.0105, 0.072, 0.107]);
  }

  surface(app, mesh, y, tint) {
    const mat = new pc.ShaderMaterial({
      uniqueName: 'Water',
      attributes: { aPosition: pc.SEMANTIC_POSITION },
      vertexGLSL: `attribute vec3 aPosition;uniform mat4 matrix_model;varying vec3 vW;varying vec4 vC;void main(){vec4 w=matrix_model*vec4(aPosition,1.);vW=w.xyz;vC=matrix_viewProjection*w;gl_Position=vC;}`,
      fragmentGLSL: `precision highp float;varying vec3 vW;varying vec4 vC;uniform vec3 uSun,uSunCol,uFog;uniform float uT,uDen;uniform vec4 uSwim;uniform vec3 uShallow;uniform sampler2D uRef;
   float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*43.7);}
   vec3 nd(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.),d=30.*f*f*(f*(f-2.)+1.);float a=h(i),b=h(i+vec2(1,0)),c=h(i+vec2(0,1)),e=h(i+vec2(1,1));return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+e)*u.x*u.y,d*(vec2(b-a,c-a)+(a-b-c+e)*u.yx));}
   void main(){vec3 V=view_position-vW;float D=length(V);V/=D;vec2 p=vW.xz;vec2 g=vec2(0);float a=.62,f=.045;vec2 w=vec2(.8,.6);float lost=0.;mat2 R=mat2(.8,.6,-.6,.8);
    for(int i=0;i<7;i++){float px=D*.0016*f/max(.06,V.y);float k=1.-smoothstep(.25,.9,px);vec3 n=nd(p*f+w*uT*(.25+f*1.3));g+=a*n.yz*k*.16;lost+=a*(1.-k);a*=.84;f*=1.93;w=R*w;p=p+vec2(13.7,7.1);}
    vec3 N=normalize(vec3(-g.x,1.,-g.y));float nv=max(.02,dot(N,V));float F=.02+.98*pow(1.-nv,5.);F=mix(F,F*.72,clamp(lost,0.,1.));
    vec2 uv=vC.xy/vC.w*.5+.5;uv.y=1.-uv.y;vec2 off=vec2(N.x,abs(N.z)*1.2)*.11*min(1.,60./D+.35);vec3 R0=vec3(0);for(int j=0;j<5;j++){float s=(float(j)-2.)*.006*(1.+lost*3.);R0+=texture2D(uRef,clamp(uv+off+vec2(0.,s),.002,.998)).rgb;}R0*=.2;R0=min(R0,vec3(6.));
    vec3 H=normalize(V+uSun);float r=.1+.16*clamp(lost,0.,1.);float a2=r*r*r*r;float nh=max(0.,dot(N,H));float q=nh*nh*(a2-1.)+1.;float sp=a2/(3.14159*q*q)*.25*F/max(.08,nv);
    float sd=length(vW.xz-uSwim.xy);g+=normalize(vW.xz-uSwim.xy+1e-3)*sin(sd*7.-uT*9.)*.16*uSwim.z*exp(-sd*.75);N=normalize(vec3(-g.x,1.,-g.y));float ed=.5+uSwim.z*.4,fn=nd(vW.xz*3.1+uT*.5).x*.5+nd(vW.xz*7.7-uT*.6).x*.3+nd(vW.xz*19.+uT).x*.2;float foam=uSwim.z*smoothstep(.38,1.05,(1.-smoothstep(ed*.2,ed*1.6,sd))*(.2+fn*1.15));vec3 deep=(uShallow)*(.55+.9*max(0.,uSun.y))*1.6;float sss=pow(max(0.,dot(V,-uSun)),4.)*.05;vec3 body=deep+vec3(.01,.09,.09)*(sss+max(0.,g.x+g.y)*.22);
    vec3 c=mix(mix(body,R0,F),vec3(.75,.82,.85)*min(vec3(1.2),uSunCol*.16+uFog*.6),foam*.75)+uSunCol*min(sp,14.);float fg=1.-exp(-pow(D*uDen,2.));gl_FragColor=vec4(mix(c,uFog,fg),1.);}`,
    });
    mat.setParameter('uRef', this.rt.colorBuffer);
    mat.setParameter('uSwim', [0, 0, 0, 0]);
    mat.setParameter('uShallow', tint);
    mat.tint = tint;
    this.materials.push(mat);
    const e = new pc.Entity('Water');
    e.addComponent('render', { meshInstances: [new pc.MeshInstance(mesh, mat)], castShadows: false, receiveShadows: false });
    e.setPosition(0, y, 0);
    app.root.addChild(e);
    this.each((m) => m);
    return mat;
  }

  each(f) {
    for (const m of this.materials) f(m);
  }
  light(sun, sunColor, fog, density, day = 1) {
    for (const m of this.materials) {
      m.setParameter('uSun', sun);
      m.setParameter('uSunCol', sunColor);
      m.setParameter(
        'uFog',
        fog.map((v) => Math.min(1, v)),
      );
      m.setParameter('uDen', density);
      m.setParameter(
        'uShallow',
        m.tint.map((v) => v * day),
      );
    }
  }

  // ripples and foam around a swimmer
  swimmer(x, z, amount) {
    this.each((m) => m.setParameter('uSwim', [x, z, amount, 0]));
  }

  update(dt) {
    this.t += dt;
    this.n++;
    const c = this.camera,
      p = c.getPosition(),
      f = c.forward,
      u = c.up,
      rc = this.rc;
    rc.enabled = p.y < 260 && this.n % this.every === 0;
    this.each((m) => m.setParameter('uT', this.t));
    if (!rc.enabled) return;
    rc.camera.fov = c.camera.fov;
    rc.camera.aspectRatioMode = pc.ASPECT_MANUAL;
    rc.camera.aspectRatio = c.camera.aspectRatio;
    rc.camera.horizontalFov = c.camera.horizontalFov;
    rc.setPosition(p.x, -p.y, p.z);
    rc.lookAt(p.x + f.x, -p.y - f.y, p.z + f.z, 0, u.y > 0 ? 1 : -1, 0);
  }
}
