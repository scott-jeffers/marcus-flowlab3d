// Demo 2, the original music video: cut to the beat. With v3 it is Demo 3: the same scenes and cuts with a
// steady camera, the drawn wake, credits for Marcus and Scott, and the boat riding a swell timed to the bar. Everything is a function of the song's clock, so it can be
// paused, scrubbed or dropped into at any bar and the picture always matches.
import {BEAT,BAR0,kick,snap,bass,energy} from './score.js';
const $=id=>document.getElementById(id),BAR=BEAT*4,bar=b=>BAR0+b*BAR;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t);
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const read=(s,t)=>{const x=clamp(t*30,0,s.length-2),i=x|0;return mix(parseInt(s[i],36),parseInt(s[i+1],36),x-i)/35};
// [bar, value, bar, value ...]; eased between
const curve=(t,k)=>{const b=(t-BAR0)/BAR;if(b<=k[0])return k[1];for(let i=2;i<k.length;i+=2)if(b<k[i])return mix(k[i-1],k[i+1],smooth((b-k[i-2])/(k[i]-k[i-2])));return k[k.length-1]};

/* bar, then from>to: azimuth, height, distance, look-at height, lens, roll (degrees).
   The sun sits behind the boat when the camera is near azimuth 54. */
const shots=[
 [-1, 20,46,  .09,.15, 6,3.9,   .5,.5,  36,34],
 [4,  122,108, .72,.9,  2,1.7,  .82,.85, 36,32],
 [6,  40,52,  .1,.14,  3.1,2.6, .45,.5, 40,44],
 [7,  30,60,  .35,.6,  5,3.2,   .6,.62, 44,36],
 [9,  138,152,.08,.13, 2.5,2,   .42,.5, 42,46],
 [11, 70,165, 4.6,3.8, .6,.9,   .2,.2,  40,40],
 [13, -64,-22,.3,.5,   3.4,2.8, .6,.6,  38,36],
 [15, 34,128, .4,1,    4,3.2,   .6,.6,  40,38],
 [17, 30,44,  .7,.85,  2.1,1.8, .75,.78,36,36],
 [18, 112,98, .6,.8,   2.1,1.8, .75,.78,36,36],
 [19, 20,120, 2.6,4.8, 2.6,1.2, .3,.1,  42,42],
 [21, 165,96, .12,.2,  2.8,1.9, .45,.5, 46,42, 4,-3],
 [23, -30,10, .5,.7,   2.4,3.4, .6,.6,  40,44],
 [24, 47,58,  .2,.26,  6,3.7,   .55,.58,34,34],
 [26, 104,70, .5,.7,   3.2,2.8, .6,.6,  38,38],
 [28, 40,48,  .95,.8,  1.9,1.7, .9,.85, 36,34],
 [29, 130,118,.14,.16, 2.1,1.9, .5,.5,  44,44],
 [30, 20,100, .5,1.4,  3.6,3.2, .55,.5, 40,40],
 [32, 50,62,  .1,.12,  3.6,2.6, .5,.5,  46,42, -5,4],
 [33, 120,130,.5,.6,   2.2,2,   .7,.7,  40,38, 5,2],
 [34, 70,80,  3.6,3.2, 1.4,1.2, .2,.2,  42,42, 0,12],
 [35, 30,22,  .1,.13,  2.6,2.2, .45,.5, 48,46, -6,-2],
 [36, 60,-30, .3,1,    3,3.4,   .6,.55, 42,42, 4,-3],
 [38, 148,138,.1,.1,   2.3,1.8, .45,.5, 48,52, -4,5],
 [39, 46,54,  .22,.3,  4.4,3,   .55,.6, 38,30],
 [40, 60,150, 2.9,3.9, 1.3,1.1, .25,.1, 46,50],
 [42, 36,50,  .12,.16, 3.8,3,   .5,.52, 42,40],
 [44, 130,20, .7,1.3,  3,3.4,   .5,.5,  42,44],
 [46, 44,54,  .3,.2,   3.8,2.9, .55,.6, 38,32],
 [48, 54,68,  .12,-.5, 3.3,3.6, .5,.5,  38,42],
 [51, 68,122, -.5,1.5, 3.6,4.4, .5,.45, 42,50],
 [54, 122,140,1.5,1.1, 4.4,3.4, .45,.5, 50,44],
 [55.5,44,44, .25,.2,  3.6,2.7, .5,.55, 44,76],
 [56, 34,66,  .3,.7,   5,3.6,   .55,.55,52,44],
 [58, 142,112,-.35,.4, 2.8,2.4, .5,.55, 48,44],
 [60, 46,62,  .6,.3,   3.6,3,   .55,.55,46,42, 0,-360],
 [62, 110,96, .8,.95,  2,1.6,   .85,.85,38,34],
 [63, 46,64,  .05,.12, 4.4,3.4, .45,.5, 46,42],
 [65, 150,120,.06,.5,  2.6,2.6, .45,.5, 48,44, -6,3],
 [67, 20,150, 4.4,3,   1.6,2.2, .1,.3,  48,48],
 [68, 40,52,  .3,.3,   2.6,2.2, .6,.6,  42,40, 8,0],
 [69, 60,-60, .4,1.2,  3.4,3,   .55,.5, 50,58],
 [70, 46,46,  .4,.3,   3.4,2.5, .55,.6, 48,84, 0,180],
 [71, 48,66,  .2,.42,  3.4,7,   .55,.5, 38,36],
 [77, 66,74,  .42,1,   7,12,    .5,.5,  36,36],
 [79, 74,80,  1,3,     12,60,   .5,.5,  36,36]];

const noise=`float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float f3(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n3(p);p=p*2.03+11.3;a*=.5;}return s;}`;

export function makeDemo(x){
 const {THREE,scene,cam,orbit,renderer,ui,fx,U,water,dome,bloom,sunLight,hemi}=x,V=THREE.Vector3,C=h=>new THREE.Color(h);
 const audio=x.audio,v3=!!x.v3,song=x.song,title=song?.title||'Fear of Loneliness';
 // Demo 4 plays the same story to another song: the song's clock is mapped onto the story's clock by anchors
 // [story bar, song second], so each scene lands on the right section. Beats, swell and sound come from the song.
 const sBEAT=song?song.BEAT:BEAT,sBAR0=song?song.BAR0:BAR0,LEN=song?song.LENGTH:188,tr=song||{kick,snap,bass,energy};
 const ANCH=song?.anchors,oldT=b=>BAR0+b*BAR;
 const toStory=rt=>{const A=ANCH;if(!A)return rt;let i=1;while(i<A.length-1&&rt>A[i][1])i++;const [b0,s0]=A[i-1],[b1,s1]=A[i];return oldT(b0+(b1-b0)*(rt-s0)/(s1-s0))};
 const toSong=b=>{const A=ANCH;if(!A)return oldT(b);let i=1;while(i<A.length-1&&b>A[i][0])i++;const [b0,s0]=A[i-1],[b1,s1]=A[i];return s0+(s1-s0)*(b-b0)/(b1-b0)};
 // hold every shot at least ~4.4 s of the song (two bars of the first)
 const calmShots=(()=>{const k=shots.filter(s=>s[0]!==40);for(let i=1;i<k.length;){const e=k[i+1]?.[0]??81.8;if(toSong(e)-toSong(k[i][0])<4.4){k.splice(i,1);i=1}else i++}return k})();
 let tune=null,keepNotes=null;
 if(song){tune=new THREE.DataTexture(song.notes,song.FRAMES,song.BANDS,THREE.RedFormat);tune.minFilter=tune.magFilter=THREE.LinearFilter;tune.needsUpdate=true}
 const me={on:false,wind:1,clock:null,start,stop,step,audio};
 let warm=0,saved=null,now=0,last=0,idle=0,lastGust=-1,swellE=0;

 /* ---------- deep space ---------- */
 const sU={uNeb:{value:null},uTime:U.uTime,uSun:U.uSun,uGlow:U.uGlow,uSpin:{value:new THREE.Matrix3()},uIn:{value:0},uPulse:{value:0},uA:{value:C('#0e6f7c')},uB:{value:C('#c93a5b')},uC:{value:C('#ff9a4d')}};
 // The nebula is costly noise, so it is painted once onto a cube and then only looked up.
 const neb=new THREE.WebGLCubeRenderTarget(768,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});let painted=false;
 const paint=()=>{if(painted)return;painted=true;
  const room=new THREE.Scene(),box=new THREE.Mesh(new THREE.SphereGeometry(5,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,uniforms:{uA:sU.uA,uB:sU.uB,uC:sU.uC},
   vertexShader:'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:noise+`uniform vec3 uA,uB,uC;varying vec3 vD;void main(){vec3 d=normalize(vD);float q=f3(d*2.1),n=f3(d*2.6+q*1.9+4.),m=f3(d*5.+n*2.2);
    float band=exp(-pow(abs(d.y*1.7+(q-.5)*1.1+d.x*.35),2.)*3.);
    vec3 col=mix(uA,uB,smoothstep(.42,.62,n))*pow(n,2.6)*1.5*(.2+band)+uC*pow(m,4.)*2.*band;
    gl_FragColor=vec4(col*(1.-.65*smoothstep(.5,.72,f3(d*4.+9.))*band),1.);}`}));
  room.add(box);const tm=renderer.toneMapping;renderer.toneMapping=THREE.NoToneMapping;new THREE.CubeCamera(.1,20,neb).update(renderer,room);renderer.toneMapping=tm;box.geometry.dispose();box.material.dispose()};
 const deep=new THREE.Mesh(new THREE.SphereGeometry(395,48,24),new THREE.ShaderMaterial({uniforms:sU,side:THREE.BackSide,depthWrite:false,transparent:true,
  vertexShader:'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:noise+`uniform samplerCube uNeb;uniform float uTime,uIn,uPulse;uniform vec3 uSun,uGlow;uniform mat3 uSpin;varying vec3 vD;
  float stars(vec3 d,float s,float cut){vec3 p=d*s,i=floor(p),f=fract(p)-.5;float h=h3(i);vec3 o=(vec3(h3(i+3.1),h3(i+7.7),h3(i+1.9))-.5)*.5;return step(cut,h)*smoothstep(.17,.0,length(f-o))*(.4+3.*pow(h3(i+5.),6.))*(.8+.2*sin(uTime*3.+h*700.));}
  void main(){vec3 w=normalize(vD),d=uSpin*w;
   vec3 col=vec3(.003,.006,.014)+textureCube(uNeb,vec3(-d.x,d.yz)).rgb*(.78+.75*uPulse);
   col+=vec3(.85,.93,1.)*(stars(d,70.,.965)+stars(d,130.,.97)*.7+stars(d,38.,.985)*1.6);
   float c=max(dot(w,uSun),0.);col+=uGlow*(pow(c,60.)*.08+pow(c,700.)*.6+smoothstep(.9997,.99985,c)*9.);
   gl_FragColor=vec4(col,uIn);}`}));
 deep.renderOrder=-9;

 const lit=`uniform vec3 uSun;varying vec3 vN,vP,vW;`;
 const vs='varying vec3 vN,vP,vW;void main(){vP=position;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
 const ball=new THREE.SphereGeometry(1,128,64);
 const earth=new THREE.Mesh(ball,new THREE.ShaderMaterial({uniforms:{uSun:U.uSun,uTime:U.uTime},vertexShader:vs,fragmentShader:noise+lit+`uniform float uTime;
  void main(){vec3 p=normalize(vP),n=normalize(vN),v=normalize(cameraPosition-vW);
   float h=f3(p*2.3+3.)+.28*f3(p*9.),land=smoothstep(.645,.675,h),ice=smoothstep(.78,.9,abs(p.y)+.1*h);
   vec3 g=mix(vec3(.05,.19,.07),vec3(.42,.31,.16),smoothstep(.66,.82,h+.2*f3(p*5.))),s=vec3(.012,.10,.26);
   vec3 c=mix(mix(s,g,land),vec3(.85),ice);float l=dot(n,uSun),day=smoothstep(-.12,.35,l);
   vec3 r=reflect(-v,n);c=c*day*.85+(1.-land)*pow(max(dot(r,uSun),0.),40.)*vec3(1.,.75,.45)*.35;
   c+=vec3(1.,.62,.25)*land*(1.-day)*step(.69,n3(p*90.))*smoothstep(.45,.65,n3(p*14.))*1.1;
   float cl=smoothstep(.56,.84,f3(p*vec3(4.,7.,4.)+f3(p*6.+uTime*.004)*1.4)+.55*(f3(p*vec3(24.,34.,24.)+f3(p*40.))-.5));c=mix(c,vec3(.62,.66,.7)*(.02+day),cl*.8);
   float rim=pow(1.-max(dot(n,v),0.),3.);c+=vec3(.2,.55,1.)*rim*(.06+.75*smoothstep(-.35,.4,l));
   c+=vec3(1.,.4,.12)*rim*exp(-l*l*30.)*.9;gl_FragColor=vec4(c,1.);}`}));
 const air=new THREE.Mesh(ball,new THREE.ShaderMaterial({uniforms:{uSun:U.uSun},transparent:true,depthWrite:false,side:THREE.BackSide,blending:THREE.AdditiveBlending,vertexShader:vs,
  fragmentShader:lit+`void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vW);float e=clamp(-dot(n,v)*3.6,0.,1.),l=dot(n,uSun);vec3 c=mix(vec3(1.,.42,.15),vec3(.22,.58,1.),smoothstep(-.1,.45,l));gl_FragColor=vec4(c*pow(e,3.)*smoothstep(-.4,.3,l)*.8,1.);}`}));
 air.scale.setScalar(1.045);earth.add(air);
 const giant=new THREE.Mesh(ball,new THREE.ShaderMaterial({uniforms:{uSun:{value:new V(.95,.35,.12).normalize()},uTime:U.uTime},vertexShader:vs,fragmentShader:noise+lit+`uniform float uTime;
  void main(){vec3 p=normalize(vP),n=normalize(vN),v=normalize(cameraPosition-vW);
   float w=f3(p*vec3(3.,9.,3.)+vec3(uTime*.01,0.,0.)),y=p.y*9.+w*1.7,b=.5+.5*sin(y*2.1),c2=.5+.5*sin(y*4.7+1.3);
   vec3 c=mix(vec3(.93,.72,.48),vec3(.70,.28,.20),b*.75);c=mix(c,vec3(.98,.90,.76),c2*.5);c*=.8+.4*f3(p*vec3(7.,40.,7.));
   float l=dot(n,uSun);c*=smoothstep(-.15,.8,l)*.8+.012;c+=vec3(1.,.55,.3)*pow(1.-max(dot(n,v),0.),3.5)*smoothstep(-.35,.3,l)*.45;gl_FragColor=vec4(c,1.);}`}));
 const rgU={uSun:U.uSun,uTime:U.uTime,uFlow:{value:0},uPulse:sU.uPulse,uR:{value:1},uIn2:{value:new THREE.Vector2(1.35,4.8)}};
 const rings=new THREE.Mesh(new THREE.RingGeometry(1.35,4.8,256,1).rotateX(-Math.PI/2),new THREE.ShaderMaterial({uniforms:rgU,transparent:true,depthWrite:false,side:THREE.DoubleSide,
  vertexShader:'varying vec3 vL,vW;void main(){vL=position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:noise+`uniform vec3 uSun;uniform float uTime,uFlow,uPulse;varying vec3 vL,vW;
  void main(){float r=length(vL.xz),a=atan(vL.z,vL.x),d=distance(cameraPosition,vW);
   float b=.5*n3(vec3(r*14.,1.,1.))+.3*mix(.5,n3(vec3(r*57.,4.,1.)),smoothstep(420.,140.,d))+.2*mix(.5,n3(vec3(r*260.,8.,1.)),smoothstep(90.,20.,d));
   float gap=smoothstep(.0,.05,abs(r-2.35))*smoothstep(0.,.03,abs(r-3.5)),al=smoothstep(1.35,1.6,r)*smoothstep(4.8,4.2,r)*gap*(.25+1.1*smoothstep(.3,.62,b));
   vec3 c=mix(vec3(.50,.20,.12),vec3(1.,.70,.38),b*1.3-.1);
   // close up, the ring is a river of lit ice streaming past
   float near=smoothstep(26.,1.5,d);vec2 q=vW.xz;q.x-=uFlow;
   float g1=n3(vec3(q*vec2(5.,22.),1.)),g2=n3(vec3(q*vec2(17.,60.),5.)),sp=smoothstep(.80,.95,n3(vec3(q*vec2(26.,38.),9.)));
   c=mix(c,c*(.35+1.1*g1*g1+.5*g2)+vec3(1.,.8,.55)*sp*(1.6+5.*uPulse),near);al=mix(al,al*(.45+.7*g1),near);
   vec3 v=normalize(vW-cameraPosition);c*=.2+.42*pow(max(dot(v,uSun),0.),5.)+.14*uPulse;
   gl_FragColor=vec4(c,clamp(al,0.,.97));}`}));
 rings.renderOrder=1;giant.add(rings);

 const NW=1500,warpG=new THREE.BufferGeometry(),wp=[],we=[];
 for(let i=0;i<NW;i++){const a=Math.random()*6.283,r=1.6+14*Math.random()**.7,z=Math.random(),y=Math.sin(a)*r*.8,q=Math.cos(a)*r;for(const e of [0,1]){wp.push(z,y,q);we.push(e)}}
 warpG.setAttribute('position',new THREE.Float32BufferAttribute(wp,3));warpG.setAttribute('aE',new THREE.Float32BufferAttribute(we,1));
 const warpU={uGo:{value:0},uLen:{value:0},uAm:{value:0},uHue:fx.hue};
 const warp=new THREE.LineSegments(warpG,new THREE.ShaderMaterial({uniforms:warpU,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  vertexShader:'uniform float uGo,uLen,uHue;attribute float aE;varying vec3 vC;varying float vA;void main(){float x=fract(position.x+uGo)*70.-40.;vec3 p=vec3(x-aE*uLen,position.yz);float e=fract(position.x*91.7);vC=mix(vec3(.75,.92,1.),.6+.5*cos(6.283*(uHue+e+vec3(0.,.33,.62))),.55);vA=(1.-aE)*smoothstep(-40.,-20.,x)*smoothstep(30.,12.,x);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
  fragmentShader:'uniform float uAm;varying vec3 vC;varying float vA;void main(){gl_FragColor=vec4(vC*1.1,vA*uAm*.75);}'}));
 warp.frustumCulled=false;warp.renderOrder=3;
 const all=[deep,earth,giant,warp];all.forEach(m=>{m.visible=false;scene.add(m)});

 /* ---------- controls ---------- */
 function start(){
  if(me.on)return;bind();x.stopTour();paint();sU.uNeb.value=neb.texture;
  $('dSeek').max=LEN;if(tune){keepNotes=fx.notes.value;fx.notes.value=tune}
  saved={ui:{...ui},pos:cam.position.clone(),auto:orbit.autoRotate,bloom:bloom.strength};me.on=true;now=last=0;lastGust=-1;
  document.body.classList.add('demo');orbit.enabled=false;orbit.autoRotate=false;
  Object.assign(ui,{forces:false,wind:true,wake:false,pressure:false,playing:true});
  if(ui.heading!==-78||ui.main!==null||ui.heel!==10){Object.assign(ui,{heading:-78,main:null,heel:10});x.sync(true,0)}
  swellE=0;fx.ride=v3?1:0;fx.trail.value=v3?1:0;fx.go=1;fx.yaw=0;fx.lean=0;fx.bend=0;
  x.sharpen();x.size();warm=3;audio.currentTime=0;x.say('Loading the music');
  audio.play().then(()=>x.say('')).catch(e=>{if(me.on&&e.name!=='AbortError'){stop();x.say('The music could not play');setTimeout(()=>x.say(''),2500)}});wake();
 }
 function stop(){
  if(!me.on)return;me.on=false;me.clock=null;audio.pause();x.say('');
  if(document.fullscreenElement)document.exitFullscreen();
  const moved=saved.ui.heading!==ui.heading||saved.ui.main!==ui.main||saved.ui.heel!==ui.heel;
  Object.assign(ui,saved.ui);all.forEach(m=>m.visible=false);water.visible=dome.visible=true;
  fx.alt.value=0;fx.wave.value=1;fx.bio.value=0;fx.rain.value=0;fx.wide.value=1;fx.hot.value=1;fx.flow=1;fx.sea=1;fx.ring.value.set(-1,-1,-1,-1);fx.trail.value=1;fx.ride=1;fx.music.value=0;if(tune)fx.notes.value=keepNotes;$('dSeek').max=188;fx.swellAmp=fx.swellPhase=null;fx.go=1;fx.floor=0;fx.yaw=0;fx.lean=0;fx.bend=0;
  $('veil').style.opacity=0;$('card').style.opacity=0;document.body.classList.remove('demo','idle');
  bloom.strength=saved.bloom;cam.up.set(0,1,0);cam.fov=38;cam.position.copy(saved.pos);orbit.enabled=true;orbit.autoRotate=saved.auto;orbit.target.set(.1,.62,0);
  x.size();x.setSun(ui.sun);x.sync(moved,0);$(x.button).focus({preventScroll:true});
 }
 const toggle=()=>audio.paused?audio.play():audio.pause();
 const wake=()=>{if(!me.on)return;document.body.classList.remove('idle');clearTimeout(idle);idle=setTimeout(()=>{if(me.on&&!audio.paused)document.body.classList.add('idle')},2600)};
 addEventListener('pointermove',wake);addEventListener('pointerdown',wake);
 const bind=()=>{$('dExit').onclick=stop;$('dPause').onclick=toggle;audio.onended=stop;
 audio.onplay=audio.onpause=()=>{$('dPause').textContent=audio.paused?'Play':'Pause';wake()};
 function go(t){audio.currentTime=clamp(t,0,LEN);now=audio.currentTime;lastGust=-1}
 $('dSeek').oninput=e=>go(+e.target.value)};
 const root=document.documentElement;if(!root.requestFullscreen)$('dFull').hidden=true;
 $('dFull').onclick=()=>document.fullscreenElement?document.exitFullscreen():root.requestFullscreen?.()?.catch?.(()=>{});
 addEventListener('keydown',e=>{if(!me.on)return;wake();if(e.key==='Escape')stop();if(e.target.closest?.('button,input'))return;if(e.key===' '){e.preventDefault();toggle()}if(e.key==='ArrowRight')go(audio.currentTime+5);if(e.key==='ArrowLeft')go(audio.currentTime-5)});

 const look=new V,e=new THREE.Euler(),m4=new THREE.Matrix4();
 function step(dt){
  if(!me.on)return;
  // audio.currentTime can tick coarsely: glide between ticks, snap if far off
  if(me.clock!==null)now=me.clock;else{const a=audio.currentTime;if(!audio.paused&&audio.readyState>2)now+=dt;const d=a-now;now+=Math.abs(d)>.12?d:d*.1}
  const rt=now,t=toStory(rt),b=(t-BAR0)/BAR,phase=(((rt-sBAR0)/sBEAT)%1+1)%1,cv=k=>curve(t,k);
  const K=read(tr.kick,rt),S=read(tr.snap,rt),B=read(tr.bass,rt),E=read(tr.energy,rt);
  const drive=b<7||(b>=48&&b<55.5)||b>=71?.25:1,pulse=clamp(Math.exp(-phase*4.2)*.55*drive+K*.6*drive,0,1.2),down=Math.exp(-(((b%1)+1)%1)*7)*drive;
  const soft=calm?.25:1,beat=v3?0:1; // Demo 3 keeps the camera off the beat

  fx.trail.value=v3?(b<6.6?0:1)*(b<48?1:Math.max(0,1-(b-48)*4)):0;fx.go=v3&&b<6.8?0:1;
  // the swell rolls under the boat once a bar, crest on the downbeat, and grows with the bass over a couple of bars
  if(v3){swellE+=(B-swellE)*(1-Math.exp(-dt/2.5));fx.swellAmp=(b<6.6?.004:.016+.07*swellE)*(b<48?1:Math.max(0,1-(b-48)/2));fx.swellPhase=2*Math.PI*(song?(rt-sBAR0)/(4*sBEAT):b)}fx.floor=v3&&b>=7&&b<48?.6:0;

  /* sea and sky */
  const space=b>=53.4;
  ui.sun=cv([-1,.0,6,.02,9,.1,15,.34,20,.4,24,.66,30,.73,32,.83,38,.88,40.5,1]);x.setSun(ui.sun);
  
  if(b<7)renderer.toneMappingExposure*=cv([-1,.42,6.6,.62,7,1]);
  if(b>38&&!space)U.uGlow.value.multiplyScalar(cv([38,1,41,.5]));
  fx.wave.value=cv([6.6,.07,7.4,.75,24,.8,31.5,1,33,1.75,39,1.7,40.5,.7,47,.55,48,.25]);
  fx.sea=cv([6.6,.3,8,1,31,1.2,33,4.2,39,4,41,1,48,.5]);
  fx.bio.value=b<39.5||b>52?0:cv([39.5,0,40,1,47.5,1,49,.35,51,0])*(.65+.5*pulse);
  for(let i=0,k=Math.floor((rt-sBAR0)/sBEAT);i<4;i++){const age=rt-(sBAR0+(k-i)*sBEAT);fx.ring.value.setComponent(i,b>=40&&b<48.1?age:b>=48.1&&b<49.5?age+.0:-1)}
  fx.alt.value=b<48?0:cv([48,0,48.6,.06,50,1.1,52,9,53.5,34]);
  water.visible=!space;dome.visible=!space;

  /* the wind is the instrument */
  me.wind=b<7?cv([5,0,6.8,.12])+(b>6.85?.9:0):b>=74?cv([74,1,78.6,0]):1;
  if(v3&&b>=48)me.wind*=b<56?Math.max(0,1-(b-48)/1.2):smooth(clamp(b-56)); // no wind once airborne; it returns with the warp
  fx.flow=cv([6.5,.35,7,1,15,1.15,24,1,32,1.55,40,1.1,47,1,48,.4,53,.5,55.4,.6,56,1.7,63,1.9,69,2.4,70.9,2.8,71.1,.45,78,.4])*(1+.25*pulse*soft);
  fx.rain.value=cv([38,0,41,.5,47,.75,49,.35,55,.5,56.2,.85,63,.6,69,1,71.2,.35,79,.2]);
  fx.hue.value=t*.035+.12*down+(b>=63?.35:0);
  fx.wide.value=1+pulse*(b>=40?1.1:.7)+(b>=56&&b<71?.4:0);fx.hot.value=(space?.72:b>=40?.6:1)*(1+pulse*(b>=40?.8:.3));
  ui.wake=b>=26&&b<28||b>=46&&b<48||b>=58&&b<60||b>=68&&b<71;ui.pressure=b>=17&&b<19||b>=33&&b<34||b>=62&&b<63;
  // real gusts, fired into the solver on the big downbeats
  const gi=[7,15,24,32,34,36,40,56,60,63,67].findLast?.(g=>b>=g&&b<g+.3)??-1,run=x.getRun();
  if(gi>=0&&gi!==lastGust&&run&&me.clock===null){lastGust=gi;run.gust=Math.round(.35*run.p.L/run.p.U)}

  /* space */
  deep.visible=b>=48;sU.uIn.value=space?1:0;deep.visible=space;sU.uPulse.value=clamp(B*.6+pulse*.5)*drive*soft;
  const spin=b<56?.1:.1+(b-56)*.012;sU.uSpin.value.setFromMatrix4(m4.makeRotationFromEuler(e.set(.5+spin*.5,spin,.35)));
  const rise=b>=71,ring=b>=63&&b<71;
  if(space){
   const a=ring?-2.42:rise?-2.15:-2.0,el=ring?.17:rise?cv([71,-.02,73.5,.07,79,.16]):.42;
   U.uSun.value.set(Math.cos(el)*Math.cos(a),Math.sin(el),Math.cos(el)*Math.sin(a));U.uGlow.value.set('#ffd3a0');U.uNight.value=.85;
   sunLight.position.copy(U.uSun.value).multiplyScalar(5);sunLight.color.set('#ffe3c4');sunLight.intensity=2;hemi.intensity=.42+.5*sU.uPulse.value;hemi.color.set(b<63?'#4f9fb8':'#b98a86');
   renderer.toneMappingExposure=.95;
  }
  earth.visible=space&&(b<60||rise);giant.visible=space&&b>=56&&!rise;
  if(b<56){earth.position.set(0,-141-cv([53.4,0,56,4]),0);earth.scale.setScalar(138);earth.rotation.set(1.15,2.8,.4+(t-124)*.004)}
  else if(!rise){const f=smooth(clamp((b-56)/4));earth.position.set(mix(20,60,f),mix(-146,-190,f),mix(0,120,f));earth.scale.setScalar(mix(138,60,f))}
  else{earth.position.set(-118,cv([71,-92,79,-58]),-150);earth.scale.setScalar(74);earth.rotation.set(.4,1.2+t*.01,.2)}
  if(ring){giant.position.set(-185,-.42,-160);giant.scale.setScalar(64);giant.rotation.set(0,t*.004,0);rings.rotation.set(0,0,0)}
  else{giant.position.set(-190,cv([56,30,63,58]),-135);giant.scale.setScalar(34);giant.rotation.set(.42,t*.01,-.38)}
  rgU.uFlow.value=(t-bar(63))*(b>69?9:6.5);
  const w=b>=55.5&&b<56?smooth((b-55.5)*2):b>=56&&b<71?cv([56,1,57,.32,62.8,.22,63,.9,64,.18,69,.3,70.9,1]):0;
  warp.visible=w>0;warpU.uAm.value=w*(.7+.5*pulse);warpU.uLen.value=.15+w*w*16;warpU.uGo.value=b<56?(b-55.5)*.6:.3+(t-bar(56))*.22+(b>=69?(t-bar(69))**2*.06:0);
  bloom.strength=(space?.3:mix(.32,.5,clamp((b-38)/3)))*(1+.55*pulse*soft*beat);

  // Draw every planet once behind the opening black, so nothing compiles mid-song.
  if(warm>0){warm--;for(const m of all){m.visible=true;m.traverse(c=>c.frustumCulled=warm===0)}warp.frustumCulled=false}

  /* Demo 4: a richer wind. The sail plays the song into it (pitch is height, distance is time), the streams run
     wider and brighter with the slow bass, and a soft aurora shimmer runs through them. Nothing lands on a beat. */
  if(song){const air=b>=48&&b<56,glow=.5+.5*read(tr.energy,rt);
   fx.music.value=air?0:.9;fx.song.value=rt*song.RATE/song.FRAMES;
   fx.wide.value=fx.wide.value*1.25+.5*swellE;fx.hot.value*=1.1+.25*glow;fx.rain.value=Math.max(fx.rain.value,.28+.2*swellE);
   fx.hue.value=rt*.02;bloom.strength*=1.2+.25*glow;}

  /* camera */
  const list=v3?calmShots:shots;let i=list.length-1;while(i&&b<list[i][0])i--;
  const s=list[i],end=list[i+1]?.[0]??81.8,q=clamp((b-s[0])/(end-s[0])),f=b>=71?smooth(q):q+.12*Math.sin(q*Math.PI*2)*-.5,g=j=>mix(s[j],s[j+1],f);
  const az=g(1)*Math.PI/180,tall=innerWidth<innerHeight?1.5:1.08,r=g(5)*tall;look.set(.08,g(7),0);
  cam.position.set(look.x+Math.cos(az)*r,g(3),Math.sin(az)*r);
  const floor=b<48?.07:-99;cam.position.y=Math.max(floor,cam.position.y);
  const sh=(b>=32&&b<40?.010:.004)*K*drive*(calm?0:1)*beat;cam.position.x+=sh*Math.sin(t*61);cam.position.y+=sh*Math.sin(t*47+1);
  cam.up.set(0,1,0);cam.lookAt(look);cam.rotateZ((s.length>11&&!calm&&!v3?g(11):0)*Math.PI/180);
  const fov=g(9)-(2.4*pulse*soft+3.5*down*(b>=7&&b<71?1:0)*soft)*beat;if(Math.abs(fov-cam.fov)>.005){cam.fov=fov;cam.updateProjectionMatrix()}

  /* veil: black, cloud, flash */
  const veil=$('veil').style;let o=0,c='#000';
  if(t<3.2)o=1-smooth(clamp(t/3.2));
  else if(b>52.2&&b<55){c='#9fb4cf';o=b<53.4?smooth(clamp((b-52.2)/1.1)):1-smooth(clamp((b-53.45)/1.5))}
  else if(b>=80.2)o=smooth(clamp((b-80.2)/1.4));
  else if(beat){for(const z of [7,24,40,56,63,71])if(b>=z&&b<z+.6){c=z>=56?'#fff3e2':'#fff';o=(z===56?.85:z===71?.6:.4)*Math.exp(-(b-z)*9)*(calm?.4:1)}}
  veil.background=c;veil.opacity=o.toFixed(3);
  const card=$('card'),ti=b<4?clamp((t-4)/1.6)*clamp((10.6-t)/1.2):b>=79.1?clamp((t-bar(79.1))/1.8)*clamp((188.6-t)/1.2):0;
  card.style.opacity=ti;const A=v3?(b<20?['FlowLab 3D','Engine by Marcus Quigley · 3D visuals and music by Scott Jeffers']:['FlowLab 3D','Engine by Marcus Quigley · 3D visuals and music by Scott Jeffers · Song: '+title]):b<20?['FlowLab 3D','Created by Marcus Quigley']:['Marcus Quigley','Created FlowLab 3D. Music: Fear of Loneliness'];
  if(card.firstChild.textContent!==A[0]||card.lastChild.textContent!==A[1]){card.firstChild.textContent=A[0];card.lastChild.textContent=A[1]}
  if(document.activeElement!==$('dSeek')||!audio.paused){$('dSeek').value=rt;$('dSeek').style.setProperty('--p',100*rt/LEN+'%')}
 }
 return me;
}
