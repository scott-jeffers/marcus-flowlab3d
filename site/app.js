import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
// One video now: the original cut with the wake and a steady camera (demo2.js, v5). The other videos stay in
// demo.js, demo2.js and score4.js, and on the keep/all-demos branch.
import {makeDemo as makeDemo2} from './demo2.js';

// engine.js (a classic script) supplies defaults, params, geometry, makeDinghy,
// initialize, Compute, Fragment, Thread, boatLoads, boatAxes, sumCoeffs, insideSolid.
const $=id=>document.getElementById(id),V3=THREE.Vector3;
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const lerp=(a,b,t)=>a+(b-a)*t,hold=(x,a,b)=>Math.max(a,Math.min(b,x));

/* ---------- state ---------- */
const MK2=typeof stability==='function'; // engine-mk2.js (Marcus's Mk II Navy 44) defines stability(); engine.js is the Laser
const sink=(h,l)=>MK2?stability(h,l).sink:0;
const ui={headsail:100,reef:0,load:0,heading:-78,main:null,heel:10,sun:.7,wind:true,pressure:false,wake:true,forces:true,playing:true,wakeAmt:1};
// Marcus's beat / reach / run trims, interpolated between.
const trimFor=h=>{const a=Math.abs(h),P=[[0,8,5],[40,18,12],[90,48,35],[170,82,68],[180,86,72]];
 let i=1;while(a>P[i][0])i++;const t=(a-P[i-1][0])/(P[i][0]-P[i-1][0]);return [lerp(P[i-1][1],P[i][1],t),lerp(P[i-1][2],P[i][2],t)]};
function config(o={}){
 const u={...ui,...o},[m,j]=trimFor(u.heading),main=u.main??m;
 return {...defaults('wake'),shape:'sailboat',waterOn:true,ax:5.5,ay:2.75,az:MK2?2.6:2.25,L:17,cx:.36,cy:.24,cz:.5,re:100,ma:.045,
  profile:'uniform',ywall:'slip',zwall:'slip',collision:'MRT',model:'off',curve:true,
  ...(MK2?{headsail:u.headsail,reef:u.reef,sink:sink(u.heel,u.load)/hullLOA}:{}),heading:u.heading,mainTrim:main,jibTrim:hold(j+(main-m)*.8,3,80),heel:-Math.sign(u.heading||1)*u.heel};
}

// Dials the music video turns. Everything sits at rest in the normal app.
const fx={alt:{value:0},wave:{value:1},ring:{value:new THREE.Vector4(-1,-1,-1,-1)},bio:{value:0},rain:{value:0},hue:{value:0},wide:{value:1},hot:{value:1},notes:{value:null},song:{value:0},music:{value:0},haze:{value:1},flow:1,sea:1,swell:{value:new THREE.Vector4(.012,0,.97,.243)},ride:1,swellAmp:null,swellPhase:null,trail:{value:1},yaw:0,lean:0,go:1};

/* ---------- renderer ---------- */
const renderer=new THREE.WebGLRenderer({canvas:$('gl'),antialias:false,powerPreference:'high-performance'});
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(38,1,.02,900);
const orbit=new OrbitControls(cam,renderer.domElement);
Object.assign(orbit,{enableDamping:true,dampingFactor:.06,minDistance:.9,maxDistance:9,maxPolarAngle:1.535,enablePan:false,autoRotate:!calm,autoRotateSpeed:.22});
orbit.target.set(.1,.62,0);if(MK2)cam.position.set(2.35,1.12,2.48);else cam.position.set(-1.5,.5,3.1);
orbit.addEventListener('start',()=>{orbit.autoRotate=false;flight=null});

/* ---------- sky, shared by the dome and the water ---------- */
const U={uTime:{value:0},uSun:{value:new V3()},uZenith:{value:new THREE.Color()},uHorizon:{value:new THREE.Color()},
 uGlow:{value:new THREE.Color()},uDeep:{value:new THREE.Color()},uNight:{value:0}};
const skyGLSL=`
uniform float uTime,uNight;uniform vec3 uSun,uZenith,uHorizon,uGlow;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.;a*=.5;}return s;}
vec3 sky(vec3 d,bool full){
 float y=max(d.y,0.),c=max(dot(d,uSun),0.);
 vec3 col=mix(uHorizon,uZenith,1.-exp(-y*4.2));
 float low=exp(-y*7.);
 col+=uGlow*(pow(c,5.)*.42*low+pow(c,60.)*.4+pow(c,420.)*.5);
 if(full&&d.y>-.01){
  vec2 q=d.xz/(y+.09);
  float n=smoothstep(.5,.86,fbm(q*vec2(.34,.9)+vec2(uTime*.006,3.)))*smoothstep(.015,.2,y);
  vec3 lit=mix(uHorizon*1.12,uGlow*.5+uHorizon*.7,pow(c,2.));
  col=mix(col,lit,n*mix(.62,.16,uNight));
  col+=uGlow*smoothstep(.99982,.9999,c)*14.;
  vec2 s=d.xz/(1.+d.y)*190.;float st=h21(floor(s));
  col+=uNight*step(.987,st)*smoothstep(.26,.0,length(fract(s)-.5))*(.65+.35*sin(uTime*2.+st*900.))*smoothstep(.02,.3,y);
 }
 return col;
}`;
const dome=new THREE.Mesh(new THREE.SphereGeometry(400,48,24),new THREE.ShaderMaterial({uniforms:U,side:THREE.BackSide,depthWrite:false,
 vertexShader:'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:skyGLSL+'varying vec3 vD;void main(){gl_FragColor=vec4(sky(normalize(vD),true),1.);}'}));
dome.renderOrder=-10;scene.add(dome);
const sunLight=new THREE.DirectionalLight(0xffffff,3),hemi=new THREE.HemisphereLight(0xffffff,0x0c4a50,1);
sunLight.castShadow=true;sunLight.shadow.mapSize.set(2048,2048);sunLight.shadow.bias=-.0006;sunLight.shadow.normalBias=.006;
Object.assign(sunLight.shadow.camera,{left:-1.2,right:1.2,top:1.6,bottom:-1.2,near:.1,far:12});
scene.add(sunLight,sunLight.target,hemi);

// time of day: [t, elevation deg, zenith, horizon, glow, deep water, sun light, sun W, sky W, night, exposure, name]
const days=[
 [0,3,'#3d5f8e','#f2b9a0','#ff9a6b','#0b3f4d','#ffb08a',2.3,.95,0,.9,'Dawn'],
 [.35,48,'#1c6fbd','#b4e0ee','#fff2d8','#0a5f70','#fff4e2',3.3,1.25,0,.86,'Noon'],
 [.7,8,'#2f6fae','#f7bf86','#ff9d4d','#074450','#ffc27e',3.7,1.0,0,.76,'Golden hour'],
 [.86,1.5,'#26356b','#e0706a','#ff6a45','#0a2f45','#ff8a66',1.7,.75,.25,.95,'Sunset'],
 [1,24,'#050b1f','#16304e','#a9c6ff','#031722','#b8d0ff',.8,.4,1,1.15,'Moonlight']];
const mixC=(a,b,t)=>new THREE.Color(a).lerp(new THREE.Color(b),t);
function setSun(t){
 let i=1;while(t>days[i][0])i++;const a=days[i-1],b=days[i],k=(t-a[0])/(b[0]-a[0]),n=j=>lerp(a[j],b[j],k);
 const el=n(1)*Math.PI/180,az=-2.36+t*.22;
 U.uSun.value.set(Math.cos(el)*Math.cos(az),Math.sin(el),Math.cos(el)*Math.sin(az));
 U.uZenith.value=mixC(a[2],b[2],k);U.uHorizon.value=mixC(a[3],b[3],k);U.uGlow.value=mixC(a[4],b[4],k);U.uDeep.value=mixC(a[5],b[5],k);
 sunLight.color=mixC(a[6],b[6],k);sunLight.intensity=n(7);hemi.intensity=n(8)*1.05;hemi.color.copy(U.uHorizon.value).lerp(U.uZenith.value,.35);
 U.uNight.value=n(9);renderer.toneMappingExposure=n(10);sunLight.position.copy(U.uSun.value).multiplyScalar(5);
 $('oSun').textContent=(k<.5?a:b)[11];
}

/* ---------- boat, drawn from the solver's own triangles ---------- */
const boat=new THREE.Group();scene.add(boat);
const bU={uPress:{value:0},uSunV:{value:new V3()},uSunC:{value:new THREE.Color()}};
const boatMat=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.42,metalness:0});
boatMat.onBeforeCompile=s=>{
 Object.assign(s.uniforms,bU);
 s.vertexShader='attribute float aSail,aP;varying float vSail,vP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSail=aSail;vP=aP;');
 s.fragmentShader=`varying float vSail,vP;uniform float uPress;uniform vec3 uSunV,uSunC;
 vec3 heat(float x){x=clamp(x,-1.,1.);vec3 m=vec3(.96,.93,.85);return x<0.?mix(m,mix(vec3(.10,.62,.70),vec3(.02,.16,.42),smoothstep(.45,1.,-x)),smoothstep(0.,.55,-x)):mix(m,mix(vec3(1.,.48,.16),vec3(.72,.05,.10),smoothstep(.45,1.,x)),smoothstep(0.,.55,x));}
 `+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,heat(vP),uPress*vSail);')
 .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=diffuseColor.rgb*vSail*uSunC*pow(max(dot(-normal,uSunV),0.),.8)*mix(.26,.1,uPress);');
};
let boatGeo=null,sailInfo=[];
function drawBoat(c){
 const p=params(c),o=makeDinghy(c,p),L=p.L,B=o.base,pos=[],col=[],nor=[],sail=[],idx=[];sailInfo=[];
 const S=q=>[(q[0]-B[0])/L,(q[1]-B[1])/L,(q[2]-B[2])/L],tmp=new THREE.Color();
 for(const {part,rows,color,tone} of o.surfaces){
  const R=rows.length,N=rows[0].length,P=rows.map(r=>r.map(S));
  for(let i=0;i<R-1;i++)for(let j=0;j<N-1;j++){
   const base=pos.length/3,c3=boatColors[color(i,j)];
   for(const [a,b] of [[i,j],[i,j+1],[i+1,j],[i+1,j+1]]){
    const f=P[Math.min(a+1,R-1)][b],g=P[Math.max(a-1,0)][b],h=P[a][Math.min(b+1,N-1)],k=P[a][Math.max(b-1,0)];
    const u=f.map((v,m)=>v-g[m]),v=h.map((w,m)=>w-k[m]);
    let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const len=Math.hypot(...n);n=len>1e-9?n.map(x=>x/len):[0,1,0];
    if(part>=3)sailInfo.push([pos.length/3,rows[a][b],n]);
    pos.push(...P[a][b]);nor.push(...n);sail.push(part>=3?1:0);
    tmp.setRGB(c3[0]/255,c3[1]/255,c3[2]/255,THREE.SRGBColorSpace);const t=tone?tone[a][b]:1;col.push(tmp.r*t,tmp.g*t,tmp.b*t);
   }
   // wind triangles to agree with the normal, so the double-sided shading is right
   const A=base,q=m=>pos.slice(3*m,3*m+3),e=q(A+2).map((v,m)=>v-q(A)[m]),w=q(A+1).map((v,m)=>v-q(A)[m]),n=nor.slice(3*A,3*A+3);
   const s=(e[1]*w[2]-e[2]*w[1])*n[0]+(e[2]*w[0]-e[0]*w[2])*n[1]+(e[0]*w[1]-e[1]*w[0])*n[2];
   s>0?idx.push(A,A+2,A+1,A+1,A+2,A+3):idx.push(A,A+1,A+2,A+1,A+3,A+2);
  }
 }
 const g=new THREE.BufferGeometry(),F=(a,n)=>new THREE.Float32BufferAttribute(a,n);
 g.setAttribute('position',F(pos,3));g.setAttribute('normal',F(nor,3));g.setAttribute('color',F(col,3));g.setAttribute('aSail',F(sail,1));
 g.setAttribute('aP',F(new Float32Array(sail.length),1));g.setIndex(idx);
 const lines=[];for(const [a,b] of o.lines)lines.push(...S(a),...S(b));
 for(const {part,rows} of o.surfaces)if(MK2?part===4:part>=3)for(const j of MK2?[9,18,27]:[6,12,18,24,31])for(let k=1;k<rows[j].length-2;k++)lines.push(...S(rows[j][k]),...S(rows[j][k+1]));
 const lg=new THREE.BufferGeometry();lg.setAttribute('position',F(lines,3));
 boat.children.filter(m=>m.userData.hull).forEach(m=>{m.geometry.dispose();boat.remove(m)});
 const mesh=new THREE.Mesh(g,boatMat),rig=new THREE.LineSegments(lg,rigMat);
 mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.userData.hull=rig.userData.hull=true;boat.add(mesh,rig);boatGeo=g;
}
const rigMat=new THREE.LineBasicMaterial({color:0x31454f,transparent:true,opacity:.45});

/* ---------- force arrows ---------- */
function arrow(color){
 const m=new THREE.MeshBasicMaterial({color,toneMapped:false,depthTest:false,transparent:true}),g=new THREE.Group();
 const s=new THREE.Mesh(new THREE.CylinderGeometry(.013,.013,1,16).translate(0,.5,0),m),h=new THREE.Mesh(new THREE.ConeGeometry(.04,.1,24).translate(0,.045,0),m);
 s.renderOrder=h.renderOrder=7;g.add(s,h);g.userData={s,h,len:0};boat.add(g);return g;
}
const aDrive=arrow(0xff6b3d),aSide=arrow(0x5fd6d0),up=new V3(0,1,0),tv=new V3();
function point(g,from,dir,len){
 g.userData.len=lerp(g.userData.len,len,.12);const l=Math.abs(g.userData.len);g.visible=ui.forces&&l>.03;
 g.position.copy(from);g.quaternion.setFromUnitVectors(up,tv.copy(dir).multiplyScalar(Math.sign(g.userData.len)||1));g.userData.s.scale.y=l;g.userData.h.position.y=l;
}

/* ---------- water ---------- */
const mirrorRT=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType}),depthRT=new THREE.WebGLRenderTarget(4,4);
depthRT.depthTexture=new THREE.DepthTexture(4,4,THREE.UnsignedIntType);
const empty2=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1);empty2.needsUpdate=true;
const wU={...U,uAlt:fx.alt,uWave:fx.wave,uRing:fx.ring,uBio:fx.bio,uMirror:{value:mirrorRT.texture},uRes:{value:new THREE.Vector2()},uWake:{value:empty2},uBoxA:{value:new V3()},uBoxB:{value:new V3(1,1,1)},uLight:{value:new THREE.Color()},uAft:{value:new THREE.Vector2(1,0)},uScroll:{value:new THREE.Vector2()},uSpd:{value:0},uBend:{value:0},uTrail:{value:0},uSwell:fx.swell};
const water=new THREE.Mesh((()=>{const g=new THREE.PlaneGeometry(2,2,260,260).rotateX(-Math.PI/2),a=g.attributes.position;
 for(let i=0;i<a.count;i++){const x=a.getX(i),z=a.getZ(i),r=Math.max(Math.abs(x),Math.abs(z)),s=5*r+380*r**7;a.setXYZ(i,x*s/(r||1),0,z*s/(r||1))}return g})(),
 new THREE.ShaderMaterial({uniforms:wU,
 vertexShader:`uniform float uTime,uAlt,uWave;uniform vec2 uScroll;uniform vec4 uSwell;varying vec3 vW;varying float vH;
 void main(){vec3 p=position;float f=1./(1.+dot(p.xz,p.xz)*.02),h=0.;
 for(int i=0;i<6;i++){float k=1.7*pow(1.55,float(i)),a=.45*sin(float(i)*2.4);vec2 d=vec2(cos(a),sin(a));h+=sin(dot(p.xz+uScroll,d)*k-uTime*sqrt(k)*.95+float(i)*1.9)*.0105/pow(1.45,float(i));}
 h=(h+uSwell.x*cos(dot(p.xz,uSwell.zw)*3.24-uSwell.y))*uWave;p.y+=h*f-uAlt;vH=h;vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
 fragmentShader:skyGLSL+`uniform sampler2D uMirror,uWake;uniform vec2 uRes;uniform vec3 uDeep,uBoxA,uBoxB,uLight;uniform float uWave,uBio,uAlt,uSpd,uBend,uTrail;uniform vec4 uSwell;uniform vec2 uAft,uScroll;uniform vec4 uRing;varying vec3 vW;varying float vH;
 // Drawn wake, in the boat's frame: u is distance aft of the bow, v across. x height, y foam.
 vec3 wakeAt(vec2 p){
  vec2 a=uAft,b=vec2(-a.y,a.x);float u=dot(p,a)+${MK2?'.445':'.47'},v=dot(p,b);v-=uBend*u*u;
  float av=abs(v),s=uSpd,vel=.7*s,fade=exp(-max(u,0.)/(1.4+5.*s)),k=6.283/max(2.69*vel*vel,.06)/.8; // Kelvin: transverse wavelength 2πV²/g, 1 unit = boat length
  float e=av-u*.354,w=.03+.075*u,arm=exp(-e*e/(w*w))*smoothstep(-.02,.2,u)*fade;
  float div=sin(k*(.5*u+.87*av)),inside=exp(-av*av/(.003+u*u*.1))*smoothstep(.5,1.3,u)*fade;
  float hb=${MK2?'u<.50?.13*sin(1.57*clamp(u/.50,0.,1.)):mix(.13,.025,pow(clamp((u-.50)/.35,0.,1.),2.))':'u<.47?.165*sqrt(clamp(u/.47,0.,1.)):mix(.165,.135,clamp((u-.47)/.53,0.,1.))'};
  float bow=exp(-pow((av-hb-.012)/.026,2.))*step(0.,u)*smoothstep(1.05,.9,u)*mix(1.,.45,clamp(u*1.4,0.,1.));
  float tw=.08+.07*sqrt(max(u-.9,0.)),slick=exp(-v*v/(tw*tw*2.2))*smoothstep(.8,1.05,u)*exp(-max(u-1.,0.)/(1.5+4.*s)),trail=slick*exp(-max(u-1.,0.)/(.7+2.2*s));
  float h=(arm*div*.9+inside*sin(k*.8*u)*.4)*(.007+.018*s)+bow*.007*s;
  return vec3(h,(trail*1.5+arm*(.3+.9*smoothstep(.2,1.,div))*exp(-u/2.6)*1.2+bow*1.6)*(.4+.8*s),slick*min(s*1.5,1.));
 }
 vec2 slope(vec2 p,float px){vec2 g=vec2(0.),wp=vec2(vn(p*1.1),vn(p*2.3+9.))*2.2+vec2(vn(p*5.+3.),vn(p*9.))*.9;float a=.052,k=3.1,t=uTime;
  for(int i=0;i<11;i++){float r=1.35*sin(float(i)*2.4+.6)+.25;vec2 d=vec2(cos(r),sin(r));float fa=exp(-k*px*.9);if(fa<.03)break;float w=dot(p+wp*.5/k,d)*k-t*sqrt(k)*.9+float(i)*3.7+wp.x*1.3;g+=d*cos(w)*a*fa;k*=1.47;a*=.9;}
  return g;}
 void main(){
  vec3 v=cameraPosition-vW;float dist=length(v);v/=dist;
  float far=1./(1.+dist*dist*.0035);
  vec2 g=slope(vW.xz+uScroll,dist*dist*.0011/max(abs(cameraPosition.y),.12)*.12+dist*.0008)*mix(.5,1.,far);
  g*=(.75+.5*vn((vW.xz+uScroll)*.6-vec2(uTime*.12,0.)))*mix(.12,1.,uWave);
  g-=uSwell.zw*uSwell.x*3.24*sin(dot(vW.xz,uSwell.zw)*3.24-uSwell.y)*uWave*far;
  float wf=0.;
  if(uTrail>.001&&uAlt<1.){vec2 a=uAft;float u=dot(vW.xz,a)+.47,av=abs(dot(vW.xz,vec2(-a.y,a.x)));
   if(u>-.1&&u<16.&&av<u*.6+.4){float ep=.01;vec3 w0=wakeAt(vW.xz);g*=1.-.55*w0.z*uTrail;
    g+=vec2(wakeAt(vW.xz+vec2(ep,0.)).x-w0.x,wakeAt(vW.xz+vec2(0.,ep)).x-w0.x)/ep*uTrail*exp(-uAlt*3.);wf=w0.y*uTrail*exp(-uAlt*3.);}}
  vec3 n=normalize(vec3(-g.x,1.,-g.y));
  float nv=max(dot(n,v),.02),fr=.02+.98*pow(clamp(1.-nv,0.,1.),5.);fr*=mix(.72,1.,far);
  vec3 r=reflect(-v,n);r.y=abs(r.y);
  vec3 refl=sky(normalize(r),false);
  vec2 s=gl_FragCoord.xy/uRes+vec2(g.x,g.y*.6)*.16/(1.+dist*.25);
  vec4 m=texture2D(uMirror,s);refl=mix(refl,m.rgb/max(m.a,.001),m.a*smoothstep(7.,2.5,length(vW.xz)));
  float lit=.35+.65*max(uSun.y*2.,.15);
  vec3 body=uDeep*(.55+.75*lit)*mix(1.,.35,uNight);
  body+=uDeep*vec3(.5,1.7,1.5)*max(0.,vH*26.+.25)*pow(max(dot(v,-normalize(vec3(uSun.x,0.,uSun.z))),0.),2.)*.9*uLight;
  body*=max(.35,1.+(g.x*.8+g.y)*1.6);
  vec3 col=mix(body,refl,fr);
  vec3 h=normalize(v+uSun);float nh=max(dot(n,h),0.),rough=mix(170.,620.,far);
  col+=uGlow*pow(nh,rough)*rough*.011*mix(1.,.45,uNight)*smoothstep(-.02,.06,uSun.y);
  // wake: the solver's own water layer, just under the plane
  vec2 q=(vW.xz-uBoxA.xz)/(uBoxB.xz-uBoxA.xz);
  if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){
   vec3 w=texture2D(uWake,q).rgb;float edge=smoothstep(0.,.08,q.x)*smoothstep(1.,.75,q.x)*smoothstep(0.,.15,q.y)*smoothstep(1.,.85,q.y);
   vec2 fp=vW.xz*vec2(15.,30.)-vec2(uTime*1.7,0.);
   float tex=w.r>.04?fbm(fp+2.*vn(fp*.4)):0.,foam=smoothstep(.62-.5*w.r,.9-.4*w.r,tex)*w.r;
   col=mix(col,(uHorizon*.75+uLight*.35)*mix(1.,.3,uNight),clamp(foam*1.5,0.,.85)*edge*exp(-uAlt*3.));
   col+=vec3(.05,.95,.85)*foam*edge*uBio*2.2*exp(-uAlt*3.);
  }
  if(wf>.01){vec2 fq=(vW.xz+uScroll)*18.;float tx=fbm(fq+2.5*vn(fq*.35)+vec2(0.,uTime*.4)),f=clamp(wf,0.,1.4);
   float foam=smoothstep(.62-.32*f,.84-.22*f,tx)*min(f*1.5,1.)+f*.14;
   col=mix(col,(uHorizon*.7+uLight*.45+.06)*mix(1.,.3,uNight),clamp(foam,0.,.9));col+=vec3(.05,.95,.85)*foam*uBio*1.6;}
  if(uBio>.001){float R=length(vW.xz),tx=.35+.9*fbm(vW.xz*5.-uTime*.3);vec4 q4=(vec4(R)-uRing*vec4(2.6))/(.03+uRing*.05);vec4 on=step(vec4(0.),uRing)*exp(-q4*q4)*exp(-uRing*1.05);
   col+=mix(vec3(.04,.9,.85),vec3(1.,.28,.2),smoothstep(2.,6.,R))*dot(on,vec4(1.))*tx*uBio*1.5;}
  col=mix(col,sky(normalize(vec3(-v.x,.0,-v.z)),false),smoothstep(60.,330.,dist));
  gl_FragColor=vec4(col,1.);}`}));
water.frustumCulled=false;scene.add(water);

/* ---------- wind ribbons ---------- */
const small=Math.min(innerWidth,innerHeight)<600,NR=small?1100:2400,NT=64;
const ribData=new Float32Array(NR*NT*4),ribTex=new THREE.DataTexture(ribData,NT,NR,THREE.RGBAFormat,THREE.FloatType);
const fadeAttr=new THREE.InstancedBufferAttribute(new Float32Array(NR),1).setUsage(THREE.DynamicDrawUsage);
const rU={uTex:{value:ribTex},uHead:{value:0},uPx:{value:new THREE.Vector2()},uNight:U.uNight,uWarm:U.uGlow,uDim:{value:1},uRain:fx.rain,uHue:fx.hue,uWide:fx.wide,uHot:fx.hot,uNotes:fx.notes,uSong:fx.song,uMusic:fx.music};
const ribbons=new THREE.Mesh((()=>{const g=new THREE.InstancedBufferGeometry();g.instanceCount=NR;const a=[],ix=[];
 for(let i=0;i<NT;i++){a.push(i,-1,0,i,1,0);if(i<NT-1)ix.push(2*i,2*i+1,2*i+2,2*i+1,2*i+3,2*i+2)}
 g.setAttribute('position',new THREE.Float32BufferAttribute(a,3));g.setAttribute('aFade',fadeAttr);g.setIndex(ix);return g})(),
 new THREE.ShaderMaterial({uniforms:rU,transparent:true,depthWrite:false,side:THREE.DoubleSide,
 vertexShader:`precision highp sampler2D;uniform sampler2D uTex;uniform int uHead;uniform vec2 uPx;uniform float uWide,uSong,uMusic,uNight;uniform sampler2D uNotes;attribute float aFade;varying float vS,vA,vE,vT,vN,vP;
 vec4 at(int k){return texelFetch(uTex,ivec2((uHead-clamp(k,0,${NT-1})+${NT})%${NT},gl_InstanceID),0);}
 void main(){int k=int(position.x);vec4 a=at(k),b=at(k-1),c=at(k+1);
  vec4 P=projectionMatrix*viewMatrix*vec4(a.xyz,1.),A=projectionMatrix*viewMatrix*vec4(b.xyz,1.),B=projectionMatrix*viewMatrix*vec4(c.xyz,1.);
  vec2 d=(A.xy/A.w-B.xy/B.w)*uPx;float l=length(d);d=l>1e-4?d/l:vec2(1.,0.);
  // Song mode: height is pitch, distance past the sail is time gone by.
  vP=clamp(a.y/1.6,0.,1.);vN=0.;if(uMusic>0.){float lag=max(0.,a.x+.15)/.8;
   vN=uMusic*pow(texture(uNotes,vec2(uSong-lag*20./3776.,(vP*23.+.5)/24.)).r,1.3)*exp(-lag*.2)*smoothstep(-.5,.0,a.x)*(.2+.8*exp(-a.z*a.z*1.1));}
  float t=1.-position.x/${NT-1}.,w=max(.0046*t*uWide*(1.+1.9*vN)*uPx.y*projectionMatrix[1][1]/P.w,1.1);
  P.xy+=vec2(-d.y,d.x)*position.y*w/uPx*P.w;gl_Position=P;
  vS=a.w;vE=position.y;vT=position.x/64.+float(gl_InstanceID%7)*.035;float dev=abs(a.w-1.);
  vA=t*mix(t,1.,vN*.6)*aFade*mix((.06+.94*smoothstep(.05,.4,dev))*mix(1.,mix(.75,.34,uNight),uMusic),1.,vN)*smoothstep(.25,.7,P.w);}`,
 fragmentShader:`uniform float uNight,uDim,uRain,uHue,uHot;varying float vS,vA,vE,vT,vN,vP;
 void main(){vec3 slow=vec3(.05,.34,.62),mid=vec3(1.,.97,.9),fast=vec3(1.,.36,.12);
  vec3 c=vS<1.?mix(slow,mid,smoothstep(.35,.95,vS)):mix(mid,fast,smoothstep(1.04,1.32,vS));
  c=mix(c,.55+.5*cos(6.2832*(uHue+vT*.7+vS*.35+vec3(0.,.33,.62))),uRain)*uHot;
  vec3 pitch=vP<.5?mix(vec3(1.,.13,.10),vec3(1.,.50,.07),vP*2.):mix(vec3(1.,.50,.07),vec3(.10,.62,1.),vP*2.-1.);
  c=mix(c,pitch*mix(1.05,1.25,uNight),smoothstep(.02,.26,vN));
  float e=max(0.,1.-vE*vE);gl_FragColor=vec4(c*mix(1.15,1.7,uNight),vA*e*uDim*.95);}`}));
ribbons.frustumCulled=false;ribbons.renderOrder=5;scene.add(ribbons);

/* ---------- wake volume ---------- */
const vU={uVol:{value:null},uA:wU.uBoxA,uB:wU.uBoxB,uDepth:{value:depthRT.depthTexture},uRes:wU.uRes,uInvP:{value:new THREE.Matrix4()},uCamW:{value:new THREE.Matrix4()},uAmt:fx.haze,uNight:U.uNight,uWarm:U.uGlow};
const volume=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.ShaderMaterial({uniforms:vU,transparent:true,depthWrite:false,depthTest:false,side:THREE.BackSide,
 vertexShader:'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
 fragmentShader:`precision highp sampler3D;uniform sampler3D uVol;uniform sampler2D uDepth;uniform vec3 uA,uB,uWarm;uniform vec2 uRes;uniform mat4 uInvP,uCamW;uniform float uAmt,uNight;varying vec3 vW;
 void main(){vec3 ro=cameraPosition,rd=normalize(vW-ro),a=(vec3(uA.x,.012,uA.z)-ro)/rd,b=(uB-ro)/rd,lo=min(a,b),hi=max(a,b);
  float t0=max(max(lo.x,lo.y),max(lo.z,0.)),t1=min(hi.x,min(hi.y,hi.z));
  vec2 uv=gl_FragCoord.xy/uRes;float z=texture2D(uDepth,uv).r;
  if(z<1.){vec4 q=uInvP*vec4(vec3(uv,z)*2.-1.,1.);q=uCamW*vec4(q.xyz/q.w,1.);t1=min(t1,distance(q.xyz,ro));}
  if(t1<=t0)discard;
  const int N=44;float dt=(t1-t0)/float(N),t=t0+dt*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));vec4 acc=vec4(0.);
  for(int i=0;i<N;i++){vec3 p=(ro+rd*t-uA)/(uB-uA);vec4 s=texture(uVol,p);
   float w=smoothstep(.2,.7,s.r)*smoothstep(1.,.7,p.x)*smoothstep(0.,.2,p.x)*smoothstep(0.,.18,p.z)*smoothstep(1.,.82,p.z)*smoothstep(.0,.12,p.y-.24);
   vec3 c=mix(vec3(.10,.50,.62),vec3(1.,.42,.18),smoothstep(.28,.85,s.r));
   float k=1.-exp(-w*dt*2.4*uAmt);acc.rgb+=(1.-acc.a)*k*c*mix(1.,1.5,uNight);acc.a+=(1.-acc.a)*k;t+=dt;if(acc.a>.96)break;}
  gl_FragColor=vec4(acc.rgb/max(acc.a,1e-4),acc.a*.8);}`}));
volume.frustumCulled=false;volume.renderOrder=4;scene.add(volume);

/* ---------- solver ---------- */
let run=null,serial=0,loads={d:0,s:0,n:0},volTex=null,wakeTex=null;
const wait0=ms=>new Promise(r=>setTimeout(r,ms));
function say(t){$('msg').textContent=t;$('msg').classList.toggle('off',!t)}
// Build a solver for a config. A staged one warms up in the background, then swap() puts it on screen.
async function build(c,id){
 const p=params(c),g=geometry(c,p),s=initialize(c,p,g,Float32Array);let engine;
 const stale=()=>id!==(c.staged?stageId:serial);
 try{engine=await Compute.create(c,p,g,s)}catch{}
 if(stale()){engine?.destroy();return null}
 if(!engine)try{engine=new Fragment(c,p,g,s)}catch{}
 if(!engine){engine=new Thread(c,p,g,initialize(c,p,g,Float64Array));await engine.ready}
 if(stale()){engine.destroy();return null}
 return {c,p,g,engine,B:g.objects[0].base,step:0,batch:24,gust:0,rate:0,t:0};
}
function show(r){
 const {p,B}=r,L=p.L;run=r;
 wU.uBoxA.value.set(-B[0]/L,-p.water.level/L+(p.water.level-B[1])/L,-B[2]/L);
 wU.uBoxB.value.set((p.W-B[0])/L,(p.H-B[1])/L,(p.D-B[2])/L);wU.uBoxA.value.y=-B[1]/L;
 volume.scale.subVectors(wU.uBoxB.value,wU.uBoxA.value);volume.position.addVectors(wU.uBoxA.value,wU.uBoxB.value).multiplyScalar(.5);
 if(!volTex||volTex.image.width!==p.W||volTex.image.height!==p.H||volTex.image.depth!==p.D){
  volTex?.dispose();volTex=new THREE.Data3DTexture(new Uint8Array(4*p.N),p.W,p.H,p.D);volTex.minFilter=volTex.magFilter=THREE.LinearFilter;vU.uVol.value=volTex;
  wakeTex=new THREE.DataTexture(new Uint8Array(4*p.W*p.D),p.W,p.D);wakeTex.minFilter=wakeTex.magFilter=THREE.LinearFilter;wU.uWake.value=wakeTex;
 }
 loads={d:0,s:0,n:0};say('');derive(r);
}
async function start(){
 const id=++serial,c=config();run?.engine.destroy();run=null;
 const r=await build(c,id);if(!r)return;show(r);loop(r);
}
// Demo 3: solve another heading off screen, ready for the next cut.
let staged=null,stageId=0;
async function stage(o){
 const key=JSON.stringify(o);if(staged?.key===key)return;staged?.r?.engine.destroy();
 const id=++stageId,c={...config(o),staged:true},slot={key,o,r:null};staged=slot;
 const r=await build(c,id);if(!r||staged!==slot){r?.engine.destroy();return}slot.r=r;loop(r);
}
function unstage(){staged?.r?.engine.destroy();staged=null;stageId++}
function swap(){
 const s=staged;if(!s)return false;staged=null;stageId++;Object.assign(ui,s.o);
 if(!s.r){s.r=null;clearTimeout(pending);drawBoat(config());start();return true}
 ++serial;run?.engine.destroy();drawBoat(s.r.c);show(s.r);seed.fill(null);
 const m=s.r.meas;if(m)loads={...m};return true;
}
async function loop(r){
 let last=0,ticks=0,t0=performance.now();
 try{
  while(r===run||staged?.r===r){
   if(!ui.playing||document.hidden){await wait0(80);t0=performance.now();ticks=0;continue}
   const a=performance.now();let f=still;
   if(r.gust>0){const n=r.batch,{W,H,D,L,U}=r.p;f=[r.B[0]-L*.95,r.B[1]+L*.6,r.B[2],(.5*L)**2,.9*U/(L/U*.6),0,0,0];r.gust-=n}
   await r.engine.step(r.batch,f);if(r!==run&&staged?.r!==r)return;
   r.step+=r.batch;ticks+=r.batch;const b=performance.now();
   r.batch=r.engine instanceof Thread?Math.round(hold(r.batch*hold(60/(b-a),.6,1.5),2,40)):Math.round(hold(r.batch*(fps>52?1.08:fps<42?.85:1),5,40));
   measure(r);if(r===run&&b-last>90){derive(r);last=b}
   if(b-t0>700){r.rate=1000*ticks/(b-t0);t0=b;ticks=0}
   await wait0(demo?.on?50:Math.max(0,5-(b-a))); // the video needs the GPU more than the solver does
  }
 }catch(e){if(r===run){console.error(e);run=null;say('The flow solver stopped. Restarting');setTimeout(start,700)}}
}
function measure(r){
 const [cd,,cz]=sumCoeffs(r.p,r.g,r.engine.f);if(!Number.isFinite(cd)){throw Error('unstable')}
 const q=boatLoads(r,cd,cz);r.t=r.step*r.p.dt;
 const k=1-Math.exp(-r.batch*r.p.dt/.12);if(r!==run){const m=r.meas||={d:0,s:0,n:0};m.d+=(q.cDriveAir-m.d)*k;m.s+=(Math.abs(q.cPortAir)-m.s)*k;m.sign=Math.sign(q.cPortAir);return}loads.d+=(q.cDriveAir-loads.d)*k;loads.s+=(Math.abs(q.cPortAir)-loads.s)*k;loads.sign=Math.sign(q.cPortAir);loads.n++;
}
// vorticity, speed and pressure packed for the GPU; sail pressure; surface wake
function derive(r){
 const {W,H,D,U,L,water:{level,U:Uw}}=r.p,m=r.engine.m,tag=r.g.tag,d=volTex.image.data,WH=W*H,k=.5*L/U;
 for(let z=1;z<D-1;z++)for(let y=level+1;y<H-1;y++){let n=1+W*(y+H*z);for(let x=1;x<W-1;x++,n++){
  if(tag[n]<0){d[4*n]=0;continue}const a=4*n;
  const ox=(m[a+4*W+2]-m[a-4*W+2])-(m[a+4*WH+1]-m[a-4*WH+1]),oy=(m[a+4*WH]-m[a-4*WH])-(m[a+6]-m[a-2]),oz=(m[a+5]-m[a-3])-(m[a+4*W]-m[a-4*W]);
  d[a]=Math.min(255,Math.sqrt(ox*ox+oy*oy+oz*oz)*k*22);}}
 volTex.needsUpdate=true;
 const w=wakeTex.image.data,y=level-1;
 for(let z=0;z<D;z++)for(let x=0;x<W;x++){const n=4*(x+W*(y+H*z)),a=4*(x+W*z),s=tag[n/4]<0?.9:Math.abs(1-Math.hypot(m[n],m[n+2])/Uw)*1.15;w[a]=255*hold(s-.05,0,1);w[a+3]=255}
 wakeTex.needsUpdate=true;
 if(boatGeo&&ui.pressure){const P=boatGeo.attributes.aP,e=1.5,q=3*U*U*.55;
  for(const [i,x,n] of sailInfo){const A=smp(r,x[0]+e*n[0],x[1]+e*n[1],x[2]+e*n[2],3),B=smp(r,x[0]-e*n[0],x[1]-e*n[1],x[2]-e*n[2],3);P.array[i]=Math.abs(A-B)/q*1.0-.35}
  P.needsUpdate=true}
}
function smp(r,x,y,z,ch){
 const {W,H,D}=r.p,m=r.engine.m,l=r.p.water.level+.5;x=hold(x-.5,0,W-1.001);y=hold(Math.max(y,l)-.5,0,H-1.001);z=hold(z-.5,0,D-1.001);
 const i=x|0,j=y|0,k=z|0,a=x-i,b=y-j,c=z-k,n=4*(i+W*(j+H*k))+ch,t=4*W,q=4*W*H;
 return (1-c)*((1-b)*((1-a)*m[n]+a*m[n+4])+b*((1-a)*m[n+t]+a*m[n+t+4]))+c*((1-b)*((1-a)*m[n+q]+a*m[n+q+4])+b*((1-a)*m[n+q+t]+a*m[n+q+t+4]));
}
/* ribbons ride the solved velocity; a ribbon that would cross a sail restarts upwind */
const seed=Array.from({length:NR},()=>null);let head=0,acc=0;
const gauss=()=>(Math.random()+Math.random()+Math.random()-1.5)/1.5;
function spawn(r,i,any){
 const {W,H,D,L,water}=r.p;let q,n=0;
 do q=[any?Math.random()*W*.97:.5+Math.random()*L*.25,water.level+.6+Math.pow(Math.random(),1.25)*(H-water.level)*.88,hold(r.B[2]+gauss()*L*.95,1,D-1)];while(insideSolid(r,...q)&&n++<5);
 seed[i]=q;fadeAttr.array[i]=0;for(let k=0;k<NT;k++)put(r,i,k,q,1);
}
function put(r,i,k,q,s){const a=4*(i*NT+k),{L}=r.p;ribData[a]=(q[0]-r.B[0])/L;ribData[a+1]=(q[1]-r.B[1])/L;ribData[a+2]=(q[2]-r.B[2])/L;ribData[a+3]=s}
function advect(r,dt){
 const {U,L,W}=r.p,box=r.g.objects[0],v=dt*.62*fx.flow*L/U;acc+=dt;const next=acc>.02;if(next){acc=0;head=(head+1)%NT}
 for(let i=0;i<NR;i++){
  let q=seed[i];if(!q){spawn(r,i,true);q=seed[i]}
  const a=smp(r,...q,0),b=smp(r,...q,1),c=smp(r,...q,2),e=[q[0]+a*v,q[1]+b*v,q[2]+c*v];
  if(e[0]>W-1||insideSolid(r,...e)||box.crosses(q,e)){spawn(r,i,e[0]<W-1&&Math.random()<.3);continue}
  seed[i]=e;fadeAttr.array[i]=Math.min(1,fadeAttr.array[i]+dt*1.6)*hold((W-e[0])/(L*.8),0,1)**.2;put(r,i,head,e,Math.hypot(a,b,c)/U);
 }
 ribTex.needsUpdate=true;fadeAttr.needsUpdate=true;rU.uHead.value=head;
}

/* ---------- helm dial: the boat turns, the wind always comes from the top ---------- */
const polar=new Map(),svg=$('dial');
const XY=(a,r)=>{const t=a*Math.PI/180;return [(Math.sin(t)*r).toFixed(1),(-Math.cos(t)*r).toFixed(1)]};
svg.innerHTML=`<circle r="116" fill="#06222bd9"/><path d="M0 0L${XY(-35,104)}A104 104 0 0 1 ${XY(35,104)}Z" fill="#ff6b3d" opacity=".2"/>
${[...Array(36)].map((_,i)=>`<path d="M${XY(i*10,i%9?110:106)}L${XY(i*10,114)}" stroke="#f6f2e8" stroke-opacity="${i%9?.35:.9}" stroke-width="1.5"/>`).join('')}
<g id="pts"></g><path d="M0-104V-74M-6-82L0-73L6-82" fill="none" stroke="#f6f2e8" stroke-width="2.5" stroke-linecap="round"/><text x="26" y="-84">Wind</text>
<g id="hullD"><path d="M0-46C15-24 17 12 11 38H-11C-17 12-15-24 0-46Z" fill="#f6f2e8"/><path id="boomD" d="${MK2?'M0-9V25':'M0-14V34'}" stroke="#ff6b3d" stroke-width="5" stroke-linecap="round"/></g>
<text id="hText" y="92" style="font-size:22px;font-weight:750"></text>`;
function drawDial(){
 const h=ui.heading,[m]=trimFor(h),t=(ui.main??m)*Math.sign(h||1);
 $('hullD').setAttribute('transform',`rotate(${h})`);$('boomD').setAttribute('transform',`rotate(${-t} 0 ${MK2?-9:-14})`);
 $('hText').textContent=Math.abs(Math.round(h))+'°';svg.setAttribute('aria-valuenow',Math.round(h));
 svg.setAttribute('aria-valuetext',Math.abs(Math.round(h))+' degrees, '+(h<0?'starboard':'port')+' tack');
 const top=Math.max(.2,...polar.values());
 const L=[...polar].sort((a,b)=>a[0]-b[0]).map(([a,v])=>[a,40+60*Math.max(0,v)/top]);
 const seg=s=>s.length>1?`<path d="M${s.map(([a,r])=>XY(a,r)).join('L')}" fill="none" stroke="#5fd6d0" stroke-width="2"/>`:'';
 $('pts').innerHTML=seg(L.filter(p=>p[0]<0))+seg(L.filter(p=>p[0]>=0))+L.map(([a,r])=>`<circle cx="${XY(a,r)[0]}" cy="${XY(a,r)[1]}" r="3.6" fill="#5fd6d0"/>`).join('');
}
let pending=0;
function sync(restart=true,delay=160){
 const [m]=trimFor(ui.heading),main=ui.main??m;
 for(const [r,o,v,t] of [['rMain','oMain',main,Math.round(main)+'°'+(ui.main===null?' auto':'')],['rHeel','oHeel',ui.heel,Math.round(ui.heel)+'°']]){$(r).value=v;$(o).textContent=t}
 $('rSun').value=ui.sun*100;$('rWake').value=ui.wakeAmt*50;$('oWake').textContent=['Off','Gentle','Gentle','Medium','Splashy','Splashy'][Math.ceil(ui.wakeAmt*2.5)];for(const r of ['rMain','rHeel','rSun','rWake']){const e=$(r);e.style.setProperty('--p',100*(e.value-e.min)/(e.max-e.min)+'%')}
 if(MK2)$('sailSummary').textContent=ui.headsail+'% · '+['Full','Reef 1','Reef 2'][ui.reef];
 drawDial();if(restart){drawBoat(config());clearTimeout(pending);pending=setTimeout(start,delay)}
}
let dragging=false;
const aim=e=>{const b=svg.getBoundingClientRect();let a=Math.atan2(e.clientX-b.x-b.width/2,-(e.clientY-b.y-b.height/2))*180/Math.PI;a=Math.round(a);if(Math.abs(a)<12)a=a<0?-12:12;ui.heading=hold(a,-178,178);ui.main=null;sync(true,350)};
svg.onpointerdown=e=>{stopTour();dragging=true;svg.setPointerCapture(e.pointerId);aim(e)};svg.onpointermove=e=>dragging&&aim(e);svg.onpointerup=svg.onpointercancel=()=>dragging=false;
svg.onkeydown=e=>{const d={ArrowLeft:-5,ArrowDown:-5,ArrowRight:5,ArrowUp:5}[e.key];if(!d)return;e.preventDefault();stopTour();let h=ui.heading+d;if(Math.abs(h)<12)h=d>0?12:-12;if(h>178)h=-178;if(h<-178)h=178;ui.heading=h;ui.main=null;sync(true,350)};
$('rMain').oninput=e=>{stopTour();ui.main=+e.target.value;sync(true,350)};$('rHeel').oninput=e=>{stopTour();ui.heel=+e.target.value;sync(true,350)};
$('rSun').oninput=e=>{ui.sun=e.target.value/100;setSun(ui.sun);sync(false)};
$('rWake').oninput=e=>{ui.wakeAmt=e.target.value/50;sync(false)};
$('gust').onclick=()=>{if(run)run.gust=Math.round(.6*run.p.L/run.p.U)};
$('tack').onclick=()=>{stopTour();ui.heading=-ui.heading;sync()};
const pause=()=>{ui.playing=!ui.playing;$('pause').textContent=ui.playing?'Pause':'Resume'};$('pause').onclick=pause;
addEventListener('keydown',e=>{if(demo?.on)return;if($('setup')?.open||$('about').open||e.metaKey||e.ctrlKey||e.altKey)return;if(e.key===' '&&!e.target.closest('button,input')){e.preventDefault();pause()}if(e.key==='g')$('gust').click();if(e.key==='t')$('tack').click()});
$('more').onclick=()=>{const s=$('trim').classList.toggle('show');$('more').setAttribute('aria-expanded',s)};
// Sail the polar: visit each heading, let the flow settle, log the drive.
let tour=null;
function stopTour(){if(tour){tour=null;$('polar').textContent='Sail the polar'}}
$('polar').onclick=()=>{if(tour)return stopTour();const s=Math.sign(ui.heading)||1;tour=[30,40,50,60,75,90,105,120,135,150,170].map(a=>a*s);$('polar').textContent='Stop';ui.heading=tour[0];ui.main=null;sync(true,0)};

const looks=[['wind','Wind'],['pressure','Sail pressure'],['wake','Wake'],['forces','Forces']];
$('looks').innerHTML='<button id="play"><svg viewBox="0 0 12 14" width="11" height="13" aria-hidden="true"><path d="M0 0L12 7L0 14Z" fill="currentColor"/></svg> <span class="wide">Play the demo</span><span class="narrow">Demo</span></button>'+looks.map(([k,n])=>`<button id="k-${k}" aria-pressed="${ui[k]}">${n}</button>`).join('')+'<button id="info">About</button>';
for(const [k] of looks)$('k-'+k).onclick=e=>{ui[k]=!ui[k];e.currentTarget.setAttribute('aria-pressed',ui[k]);if(run)derive(run)};
$('info').onclick=()=>$('about').showModal();
let flight=null;
const cams=MK2?{Chase:[2.54,1.05,2.26],Beam:[2.4,.6,2.2],Astern:null,Masthead:[.25,4.6,.35],Waterline:[-2.3,.11,2.0]}:{Chase:[2.75,.42,2.15],Beam:[-1.75,.42,2.75],Astern:null,Masthead:[.25,4.6,.35],Waterline:[-2.3,.11,2.0]};
$('cams').innerHTML=Object.keys(cams).map(k=>`<button id="c-${k}">${k}</button>`).join('');
const dest=k=>{const a=boatAxes(config()).aft,v=MK2&&k==='Beam'?new V3(-a[2]*3.14,.78,a[0]*3.14):cams[k]?new V3(...cams[k]):new V3(a[0]*3.1+a[2]*.5,.95,a[2]*3.1-a[0]*.5).add(orbit.target);const s=innerWidth<innerHeight?1.55:1.2;return v.sub(orbit.target).multiplyScalar(s).add(orbit.target)};
for(const k in cams)$('c-'+k).onclick=()=>{orbit.autoRotate=false;flight={a:cam.position.clone(),b:dest(k),t:0};if(calm)flight.t=.99};

/* ---------- frame ---------- */
const composer=new EffectComposer(renderer,new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples:2}));
const bloom=new UnrealBloomPass(new THREE.Vector2(4,4),.32,.55,1.0);
composer.addPass(new RenderPass(scene,cam));composer.addPass(bloom);composer.addPass(new OutputPass());
let demo=null;
let dpr=Math.min(devicePixelRatio||1,2);
function size(){
 const w=innerWidth,h=innerHeight;cam.aspect=w/h;
 // lift the boat clear of the deck
 const compact=MK2&&w<=860&&h<720&&!demo?.on;cam.zoom=compact?.72:1;cam.setViewOffset(w,h,0,demo?.on?0:h*(compact?.025:w<860?.11:.125),w,h);cam.updateProjectionMatrix();
 renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);composer.setPixelRatio(dpr);composer.setSize(w,h);
 const W=Math.floor(w*dpr),H=Math.floor(h*dpr);mirrorRT.setSize(W>>1,H>>1);depthRT.setSize(W,H);wU.uRes.value.set(W,H);rU.uPx.value.set(W/2,H/2);
}
addEventListener('resize',size);size();
const clear=new THREE.Color(0),mirrorM=new THREE.Matrix4();
function only(list,fn){const all=scene.children.filter(o=>!o.isLight),was=all.map(o=>o.visible);all.forEach(o=>o.visible=list.includes(o));fn();all.forEach((o,i)=>o.visible=was[i])}
let shade=-1,prev=performance.now(),slow=0,frames=0,fps=45,cnt=0,fpsT=prev;
const ax=new V3(),from=new V3(),bob=new THREE.Euler(),wk={spd:0},ride={y:0,p:0,r:0},rv=new V3();
// The water's vertex waves, in JS, so the boat can ride them.
const seaDirs=[...Array(6)].map((_,i)=>{const a=.45*Math.sin(i*2.4);return [Math.cos(a),Math.sin(a),1.7*1.55**i,.0105/1.45**i,i*1.9]});
function seaHeight(x,z,T){const S=wU.uScroll.value,px=x+S.x,pz=z+S.y,w=fx.swell.value;let h=0;
 for(const [dx,dz,k,a,o] of seaDirs)h+=Math.sin((px*dx+pz*dz)*k-T*Math.sqrt(k)*.95+o)*a;
 return (h+w.x*Math.cos((x*w.z+z*w.w)*3.24-w.y))*fx.wave.value}
// Never queue frames faster than the GPU finishes them: that is what makes a
// fast display stutter. Draw at up to 60 a second, with at most two in flight.
const GATE=true,gl=renderer.getContext(),flying=[];
function clearToDraw(now){
 if(now-prev<12)return false;
 while(flying.length){const s=gl.clientWaitSync(flying[0],0,0);if(s===gl.TIMEOUT_EXPIRED)break;gl.deleteSync(flying.shift())}
 return flying.length<2;
}
function frame(now){
 requestAnimationFrame(frame);if(GATE&&!clearToDraw(now))return;const dt=Math.min(.05,(now-prev)/1000);prev=now;U.uTime.value+=dt;
 if(flight){flight.t=Math.min(1,flight.t+dt/1.5);const e=flight.t<.5?4*flight.t**3:1-(-2*flight.t+2)**3/2;
  const A=new THREE.Spherical().setFromVector3(flight.a.clone().sub(orbit.target)),B=new THREE.Spherical().setFromVector3(flight.b.clone().sub(orbit.target));let dth=B.theta-A.theta;dth-=2*Math.PI*Math.round(dth/(2*Math.PI));
  cam.position.setFromSpherical(new THREE.Spherical(lerp(A.radius,B.radius,e),lerp(A.phi,B.phi,e),A.theta+dth*e)).add(orbit.target);if(flight.t===1)flight=null}
 if(!demo?.on)orbit.update();
 const T=U.uTime.value,la=run?boatAxes(run.c).aft:[1,0,0];
 // the swell: one long wave whose period the videos lock to the bar; free running here
 if(fx.swellAmp===null){fx.swell.value.x=.012;fx.swell.value.y=(fx.swell.value.y+dt*2.75)%(2*Math.PI)}else{fx.swell.value.x=fx.swellAmp;fx.swell.value.y=fx.swellPhase}
 if(calm){boat.position.y=0;boat.rotation.set(0,0,0)}
 else if(fx.ride){
  // the boat rides the same waves the water draws: heave, pitch and roll from the surface under bow, stern and both sides
  const H=(x,z)=>seaHeight(x,z,T),ax=la[0],az=la[2],bx=az,bz=-ax,bow=H(-.45*ax,-.45*az),st=H(.45*ax,.45*az),pt=H(.17*bx,.17*bz),sb=H(-.17*bx,-.17*bz);
  const k=1-Math.exp(-dt/.22),fade=Math.exp(-fx.alt.value*8);
  ride.y+=((bow+st+pt+sb)/4*fade-ride.y)*k;ride.p+=(Math.atan2(bow-st,.9)*.85*fade-ride.p)*k;ride.r+=(Math.atan2(pt-sb,.34)*.4*fade-ride.r)*k;
  boat.position.y=ride.y;rv.set(bx*ride.p+ax*(ride.r+fx.lean),0,bz*ride.p+az*(ride.r+fx.lean));const ang=rv.length();boat.quaternion.setFromAxisAngle(ang>1e-6?rv.divideScalar(ang):rv.set(1,0,0),ang);
 }else{boat.rotation.copy(bob.set(.009*fx.sea*Math.sin(T*1.1)+fx.lean*la[0],0,.007*fx.sea*Math.sin(T*.83+1)+fx.lean*la[2]));boat.position.y=.004*fx.sea*Math.sin(T*1.35)}
 if(MK2)boat.position.y-=sink(ui.heel,ui.load)/hullLOA;demo?.step(dt);
 const r=run;
 // the drawn wake: speed follows the sails' drive, and the sea streams past from bow to stern
 if(r){const A=boatAxes(r.c).aft,go=demo?.on?fx.go:1;
  // the boat travels where its bow points, slipped a few degrees to leeward (leeway), so the wake trails a touch to windward
  const bx=-A[0],bz=-A[2],d=bx,px=1-d*bx,pz=-d*bz,pl=Math.hypot(px,pz)||1,lw=Math.tan(.06*(1.2-Math.min(wk.spd,1)));
  let vx=bx+px/pl*lw,vz=bz+pz/pl*lw;const vl=Math.hypot(vx,vz);vx/=vl;vz/=vl;wU.uAft.value.set(-vx,-vz);
  const tgt=window.HOLDSPD??Math.max(hold(.35+loads.d/1.1,0,1.3)*go,demo?.on?fx.floor||0:0);wk.spd+=(tgt-wk.spd)*(1-Math.exp(-dt/(tgt>wk.spd?2.2:3.5)));
  const v=.7*wk.spd*(ui.playing?1:0);wU.uScroll.value.x=(wU.uScroll.value.x+vx*v*dt)%4096;wU.uScroll.value.y=(wU.uScroll.value.y+vz*v*dt)%4096}
 wU.uSpd.value=wk.spd;wU.uBend.value=fx.bend||0;
 wU.uTrail.value=lerp(wU.uTrail.value,(demo?.on?fx.trail.value:ui.wake?1:0)*ui.wakeAmt*(r?1:0),.06);
 ribbons.visible=ui.wind&&!!r;volume.visible=ui.wake&&!!r&&!!volTex;
 if(r){if(ui.playing&&ui.wind)advect(r,dt);
  const h=boatAxes(r.c).aft;from.set(h[0]*-.02,.62,h[2]*-.02);const q=boatAxes(r.c).up;from.x+=q[0]*.55;from.z+=q[2]*.55;
  point(aDrive,from,ax.set(-h[0],0,-h[2]),hold(loads.d*.75,-.9,.9));point(aSide,from,ax.set(-h[2],0,h[0]).multiplyScalar(loads.sign||1),hold(loads.s*.75,0,.9));
  if(++cnt%8===0){$('fDrive').textContent=loads.d.toFixed(2);$('fSide').textContent=loads.s.toFixed(2);
   $('bDrive').style.setProperty('--w',hold(loads.d*55,0,100)+'%');$('bSide').style.setProperty('--w',hold(loads.s*55,0,100)+'%');
   $('stat').textContent=`${(r.p.N/1000).toFixed(0)}k cells solved live at ${r.rate?r.rate.toFixed(0):'…'} steps/s on ${r.engine.name.split(' ')[0]}`}
  if(r.t>2.6&&!r.logged&&(!MK2||r.c.headsail===ui.headsail&&r.c.reef===ui.reef)){r.logged=true;polar.set(Math.round(r.c.heading),loads.d);drawDial();
   if(tour){tour.shift();if(tour.length){ui.heading=tour[0];sync(true,0)}else{const s=[...polar].filter(p=>p[0]*ui.heading>0).sort((a,b)=>b[1]-a[1])[0];stopTour();ui.heading=s[0];sync(true,0);say(`Best drive at ${Math.abs(s[0])}°`);setTimeout(()=>say(''),2600)}}}}
 else{aDrive.visible=aSide.visible=false}
 bU.uPress.value=lerp(bU.uPress.value,ui.pressure?1:0,.1);
 rU.uDim.value=lerp(rU.uDim.value,r?(demo?.on?demo.wind:1):0,.08);
 bU.uSunV.value.copy(U.uSun.value).transformDirection(cam.matrixWorldInverse);bU.uSunC.value.copy(sunLight.color).multiplyScalar(sunLight.intensity);wU.uLight.value.copy(sunLight.color).multiplyScalar(sunLight.intensity*.33);
 cam.updateMatrixWorld();vU.uInvP.value.copy(cam.projectionMatrixInverse);vU.uCamW.value.copy(cam.matrixWorld);
 // boat reflection, then boat depth for the wake volume
 const tm=renderer.toneMapping;renderer.toneMapping=THREE.NoToneMapping;renderer.setClearColor(clear,0);
 boat.updateMatrix();boat.matrixAutoUpdate=false;const keep=boat.matrix.clone();boat.matrix.premultiply(mirrorM.makeScale(1,-1,1).setPosition(0,-2*fx.alt.value,0));
 renderer.shadowMap.autoUpdate=false;
 const av=[aDrive.visible,aSide.visible];aDrive.visible=aSide.visible=false;
 if(water.visible)only([boat],()=>{renderer.setRenderTarget(mirrorRT);renderer.clear();renderer.render(scene,cam)});
 boat.matrix.copy(keep);boat.matrixAutoUpdate=true;
 if(volume.visible)only([boat],()=>{renderer.setRenderTarget(depthRT);renderer.clear();renderer.render(scene,cam)});
 [aDrive.visible,aSide.visible]=av;if(++shade%6===0||demo?.on&&shade%3===0)renderer.shadowMap.needsUpdate=true;renderer.setRenderTarget(null);renderer.toneMapping=tm;
 composer.render();
 if(GATE){const f=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);if(f)flying.push(f);gl.flush()}
 frames++;if(now-fpsT>1500){fps=1000*frames/(now-fpsT);frames=0;fpsT=now;if(!window.HOLD&&fps<(demo?.on?50:42)&&dpr>.7&&!document.hidden){if(++slow>1){dpr=Math.max(.7,dpr*.85);size();slow=0}}else slow=0}
}
// Both videos share one copy of the song, fetched ahead so it starts at once and scrubs on any server.
const audio=new Audio('fear-of-loneliness.mp3');audio.preload='none';
setTimeout(()=>fetch('fear-of-loneliness.mp3').then(r=>r.ok?r.blob():Promise.reject()).then(b=>{if(!demo?.on)audio.src=URL.createObjectURL(b)}).catch(()=>{}),2500);
const kit={THREE,scene,cam,orbit,renderer,ui,fx,U,wU,water,dome,bloom,sunLight,hemi,setSun,sync,size,say,stopTour,getRun:()=>run,sharpen:()=>{dpr=Math.max(dpr,Math.min(devicePixelRatio||1,1));slow=0},getFade:()=>rU.uDim,stage,swap,unstage};
const films={play:makeDemo2({...kit,audio,button:'play',v5:true})};
demo=films.play;
for(const k in films)$(k).onclick=()=>{if(demo.on)return;flight=null;demo=films[k];demo.start()};
window.claude?.hot?.snapshot(()=>({heading:ui.heading,main:ui.main,heel:ui.heel,sun:ui.sun,wakeAmt:ui.wakeAmt}));
const boot=d=>{Object.assign(ui,d);setSun(ui.sun);sync(true,0);say('Meshing the boat');cam.position.copy(dest('Chase'));requestAnimationFrame(frame)};
window.claude?.hot?.ready?window.claude.hot.ready(boot):boot({});
window.__lab={films,wU,wk,fx,get demo(){return demo},scene,composer,ui,cam,orbit,setSun,sync,dest,get run(){return run},get loads(){return loads},polar,get fps(){return fps}};
// Mk II Navy 44 only: Marcus's Sails & stability panel.
if(MK2){
let inspection='sideView';
const pretty=n=>Math.round(n).toLocaleString('en-US');
function inspectBoat(){
 const plan=inspection==='deckView',rig=inspection==='rigView',ctx=$('outline').getContext('2d');
 const c=config({heel:0,heading:0,main:5}),p=params(c),o=makeDinghy(c,p);
 const scale=rig?6:26;
 const project=q=>{
  const [x,y,z]=q.map((v,i)=>(v-o.base[i])*hullLOA/p.L);
  return [640+scale*x,(rig?402:234)-scale*(plan?z:y),plan?y:z]
 };
 ctx.clearRect(0,0,1280,470);
 const stroke=(a,b,color,w=1)=>{ctx.strokeStyle=color;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke()};
 for(let i=0;i<1280;i+=64)stroke([i,0],[i,470],'#ffffff0c');
 for(let i=0;i<470;i+=64)stroke([0,i],[1280,i],'#ffffff0c');
 const faces=[];
 const paint=ctx.createLinearGradient(0,233,0,235);paint.addColorStop(0,"#edf3f9");paint.addColorStop(1,"#83b9c6");
 for(const {part,rows,color} of o.surfaces){
  if(!rig&&(part>=3||plan&&part===2))continue;
  const r=rows.map(row=>row.map(project));
  for(let i=1;i<r.length;i++)for(let j=1;j<r[i].length;j++){
   const pts=[r[i-1][j-1],r[i][j-1],r[i][j],r[i-1][j]],deep=pts.reduce((s,q)=>s+q[2],0)/4;
   const name=color(i-1,j-1),rgb=boatColors[name];
   const tint=name==='lip'?'#467895':name==='hull'&&!plan&&!rig?paint:'rgb('+rgb.join(',')+')';
   faces.push({pts,deep,tint})
  }
 }
 for(const {pts,deep,tint} of faces.sort((a,b)=>a.deep-b.deep)){
  ctx.fillStyle=ctx.strokeStyle=tint;ctx.lineWidth=1.1;ctx.beginPath();for(const [x,y] of pts)ctx.lineTo(x,y);ctx.closePath();ctx.fill();ctx.stroke()
 }
 for(const [a,b] of o.lines){
  const A=project(a),B=project(b);
  if(!rig&&(plan||A[1]<0||B[1]<0))continue;
  stroke(A,B,rig?'#708e9c':'#9fbcc6',rig?2.3:1.6)
 }
 ctx.font='600 26px Archivo, sans-serif';ctx.fillStyle='#d3e7e9';
 if(!plan&&!rig){
  ctx.setLineDash([14,9]);stroke([0,234],[1280,234],'#4de8d9',3);ctx.setLineDash([]);
  ctx.fillText('7.638 ft draft',92,356);ctx.fillText('Spade rudder',1020,439);
  ctx.fillText('Flared keel',335,422);
 }else if(rig){
  ctx.fillText('Mast  63.09 ft',740,63);ctx.fillText('Main  '+[498,350,270][ui.reef]+' ft²',850,247);
  ctx.fillText('Headsail  '+ui.headsail+'%',126,247);
 }
 $('area').textContent=pretty((o.areas[3]+o.areas[4])*hullLOA**2)+' ft² modeled sail area';
 $('caption').textContent=plan?'Deck layout · Bow to the left. Sails and boom hidden.':rig?'Upright sail plan · Sheet angles fixed for comparison.':'Upright lightship · 44.30 ft overall · 36.75 ft waterline · 12.725 ft beam';
}
function readStability(){
 const r=stability(ui.heel,ui.load);
 $('weight').textContent=pretty(r.W)+' lb';$('gz').textContent=r.gz.toFixed(2)+' ft';$('moment').textContent=pretty(r.rm)+' lb·ft';
 $('heelVal').textContent=ui.heel+'°';$('loadVal').textContent=pretty(ui.load)+' lb';
 for(const [id,val] of [['incline',ui.heel],['payload',ui.load]]){const e=$(id);e.value=val;e.style.setProperty('--p',100*val/e.max+'%')}
}
$('sailsBtn').onclick=()=>{
 stopTour();$('selJib').value=ui.headsail;$('selReef').value=ui.reef;readStability();inspectBoat();$('setup').showModal();$('setup').scrollTop=0
};
$('done').onclick=()=>$('setup').close();
$('hideTrim').onclick=()=>$('more').click();
for(const id of ['sideView','deckView','rigView'])$(id).onclick=()=>{
 $(inspection).setAttribute('aria-pressed','false');inspection=id;$(id).setAttribute('aria-pressed','true');inspectBoat()
};
for(const [id,k] of [['selJib','headsail'],['selReef','reef'],['incline','heel'],['payload','load']]){
 $(id).oninput=()=>{
  ui[k]=+$(id).value;polar.clear();readStability();
  if(id.startsWith('sel'))inspectBoat();
  clearTimeout(pending);clearTimeout(refreshMesh);refreshMesh=setTimeout(()=>sync(true,0),id.startsWith('sel')?0:140)
 }
}
let refreshMesh=0;
}
