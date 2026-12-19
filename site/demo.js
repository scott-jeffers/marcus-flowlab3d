// The music video, in one unbroken shot. Nothing is cut or shaken to the beat: the sail
// plays the song into the wind, and light, sea and stars follow its phrases.
// Everything is a function of the song's clock, so it can be paused or scrubbed anywhere.
import {BEAT,BAR0} from './score.js';
import {RATE,FRAMES,BANDS,notes,mood,low} from './notes.js';
const $=id=>document.getElementById(id),BAR=BEAT*4,bar=b=>BAR0+b*BAR;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t);

/* One unbroken shot. Each row is a place the camera passes through:
   bar, azimuth, height, distance, look-at height, lens. The sun is near azimuth 54. */
const pass=[
 [-1,18,.1,6.8,.5,34],[4,38,.14,4.6,.52,34],[7.5,54,.2,3.7,.55,35],[12,104,.55,3.4,.58,36],[17,190,1.15,3.7,.52,38],
 [21.5,290,.75,3.5,.55,38],[26,398,.22,3.6,.55,36],[30,420,.16,3.2,.55,36],[34,436,.5,2.9,.62,37],[38.5,424,1.2,3.5,.48,39],
 [43,398,1.75,3.8,.35,41],[48,411,.16,3.6,.52,38],[51,425,-.35,3.7,.5,40],[54,452,1.05,4.5,.45,46],[56.5,440,1.1,4.6,.48,50],
 [60,406,.55,4.1,.52,46],[63,402,.3,4.1,.5,45],[66,424,.18,3.5,.5,43],[69,452,.6,3.4,.52,44],[71.5,426,.36,3.9,.52,41],
 [75,418,.4,5.4,.52,38],[78,428,.8,9,.5,36],[82,440,2.6,44,.5,36]];
// Passes through every point with no overshoot and no sudden change of speed.
const through=(pts,c)=>{const n=pts.length,X=pts.map(p=>p[0]),Y=pts.map(p=>p[c]),D=[],M=[];
 for(let i=0;i<n-1;i++)D.push((Y[i+1]-Y[i])/(X[i+1]-X[i]));
 for(let i=0;i<n;i++){const a=D[i-1]??D[0],b=D[i]??D[n-2];M.push(a*b<=0?0:2*a*b/(a+b))}
 return x=>{let i=0;while(i<n-2&&x>X[i+1])i++;const h=X[i+1]-X[i],t=clamp((x-X[i])/h),u=1-t;
  return Y[i]*(1+2*t)*u*u+Y[i+1]*t*t*(3-2*t)+h*(M[i]*t*u*u-M[i+1]*t*t*u)}};
const [azim,high,far,aim,lens]=[1,2,3,4,5].map(c=>through(pass,c));
const line=(...k)=>{const p=[];for(let i=0;i<k.length;i+=2)p.push([k[i],k[i+1]]);const f=through(p,1);return b=>f(b)};
// the arc of the film, by bar
const arc={
 sun:line(-1,0,6,.03,11,.16,17,.36,22,.5,27,.7,32,.8,37,.875,42,1,90,1),
 wind:line(-1,.0,4.5,0,7,.55,10,1,74,1,78.5,0,90,0),
 wave:line(-1,.06,6,.1,9,.6,20,.8,30,1,35,1.35,40,.9,47,.35,52,.3),
 flow:line(-1,.35,6,.45,9,.9,24,1,34,1.3,44,.95,49,.45,54,.5,57,1.15,63,1.2,69,1.5,73,.6,79,.4),
 alt:line(47.6,0,49,.09,50.4,.9,52,7,53.6,34),
 cloud:line(51.4,0,53.2,1,53.6,1,55.4,0),
 haze:line(23,0,26,1,30,1,33,0,41,0,44,.7,47,.7,49.5,0,62,0,65.5,.5,69,.5,71,0),
 look:line(-1,.42,6,.62,9,1),
 az:line(53,-2,59,-2,64.5,-2.42,69.5,-2.42,74,-2.15,90,-2.12),
 el:line(53,.42,59,.42,64.5,.17,69.5,.17,72.2,-.02,74.5,.07,80,.17),
 warp:line(54.6,0,56.8,.75,59.5,.3,63,.16,68,.2,70.5,.34,72.5,0),
 settle:line(58.5,0,64.2,1),leave:line(69.4,0,72.8,1),
 rise:line(70.6,-215,73.6,-96,79.5,-60),away:line(55.4,0,60.5,1)};

const noise=`float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float f3(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n3(p);p=p*2.03+11.3;a*=.5;}return s;}`;

export function makeDemo(x){
 const {THREE,scene,cam,orbit,renderer,ui,fx,U,water,dome,bloom,sunLight,hemi}=x,V=THREE.Vector3,C=h=>new THREE.Color(h);
 const audio=x.audio;
 const me={on:false,wind:1,clock:null,start,stop,step,audio};
 let warm=0,saved=null,now=0,idle=0;

 /* ---------- deep space ---------- */
 const tune=new THREE.DataTexture(notes,FRAMES,BANDS,THREE.RedFormat);tune.minFilter=tune.magFilter=THREE.LinearFilter;tune.needsUpdate=true;fx.notes.value=tune;
 const sU={uNotes:{value:tune},uSong:{value:0},uNeb:{value:null},uTime:U.uTime,uSun:U.uSun,uGlow:U.uGlow,uSpin:{value:new THREE.Matrix3()},uIn:{value:0},uPulse:{value:0},uA:{value:C('#0e6f7c')},uB:{value:C('#c93a5b')},uC:{value:C('#ff9a4d')}};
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
  fragmentShader:noise+`uniform samplerCube uNeb;uniform sampler2D uNotes;uniform float uSong;uniform float uTime,uIn,uPulse;uniform vec3 uSun,uGlow;uniform mat3 uSpin;varying vec3 vD;
  float stars(vec3 d,float s,float cut){vec3 p=d*s,i=floor(p),f=fract(p)-.5;float h=h3(i);vec3 o=(vec3(h3(i+3.1),h3(i+7.7),h3(i+1.9))-.5)*.5;return step(cut,h)*smoothstep(.17,.0,length(f-o))*(.4+3.*pow(h3(i+5.),6.))*(.3+2.6*pow(texture2D(uNotes,vec2(uSong,h3(i+2.3))).r,1.5));}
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
  saved={ui:{...ui},pos:cam.position.clone(),auto:orbit.autoRotate,bloom:bloom.strength};me.on=true;now=0;
  document.body.classList.add('demo');orbit.enabled=false;orbit.autoRotate=false;
  Object.assign(ui,{forces:false,wind:true,wake:false,pressure:false,playing:true});
  if(ui.heading!==-78||ui.main!==null||ui.heel!==10){Object.assign(ui,{heading:-78,main:null,heel:10});x.sync(true,0)}
  x.sharpen();x.size();warm=3;audio.currentTime=0;x.say('Loading the music');
  audio.play().then(()=>x.say('')).catch(e=>{if(me.on&&e.name!=='AbortError'){stop();x.say('The music could not play');setTimeout(()=>x.say(''),2500)}});wake();
 }
 function stop(){
  if(!me.on)return;me.on=false;me.clock=null;audio.pause();x.say('');
  if(document.fullscreenElement)document.exitFullscreen();
  const moved=saved.ui.heading!==ui.heading||saved.ui.main!==ui.main||saved.ui.heel!==ui.heel;
  Object.assign(ui,saved.ui);all.forEach(m=>m.visible=false);water.visible=dome.visible=true;
  fx.alt.value=0;fx.wave.value=1;fx.bio.value=0;fx.rain.value=0;fx.wide.value=1;fx.hot.value=1;fx.music.value=0;fx.haze.value=1;fx.flow=1;fx.sea=1;fx.ring.value.set(-1,-1,-1,-1);
  $('veil').style.opacity=0;$('card').style.opacity=0;document.body.classList.remove('demo','idle');$('card').classList.remove('quiet');
  bloom.strength=saved.bloom;cam.up.set(0,1,0);cam.fov=38;cam.position.copy(saved.pos);orbit.enabled=true;orbit.autoRotate=saved.auto;orbit.target.set(.1,.62,0);
  x.size();x.setSun(ui.sun);x.sync(moved,0);$(x.button).focus({preventScroll:true});
 }
 const toggle=()=>audio.paused?audio.play():audio.pause();
 const wake=()=>{if(!me.on)return;document.body.classList.remove('idle');clearTimeout(idle);idle=setTimeout(()=>{if(me.on&&!audio.paused)document.body.classList.add('idle')},2600)};
 addEventListener('pointermove',wake);addEventListener('pointerdown',wake);
 const bind=()=>{$('dExit').onclick=stop;$('dPause').onclick=toggle;audio.onended=stop;
 audio.onplay=audio.onpause=()=>{$('dPause').textContent=audio.paused?'Play':'Pause';wake()};
 function go(t){audio.currentTime=clamp(t,0,188);now=audio.currentTime}
 $('dSeek').oninput=e=>go(+e.target.value)};
 const root=document.documentElement;if(!root.requestFullscreen)$('dFull').hidden=true;
 $('dFull').onclick=()=>document.fullscreenElement?document.exitFullscreen():root.requestFullscreen?.()?.catch?.(()=>{});
 addEventListener('keydown',e=>{if(!me.on)return;wake();if(e.key==='Escape')stop();if(e.target.closest?.('button,input'))return;if(e.key===' '){e.preventDefault();toggle()}if(e.key==='ArrowRight')go(audio.currentTime+5);if(e.key==='ArrowLeft')go(audio.currentTime-5)});

 const look=new V,e=new THREE.Euler(),m4=new THREE.Matrix4();
 const slow=(s,t)=>{const x=clamp(t*RATE,0,s.length-2),i=x|0;return mix(s[i],s[i+1],x-i)/255};
 function step(dt){
  if(!me.on)return;
  // audio.currentTime can tick coarsely: glide between ticks, snap if far off
  if(me.clock!==null)now=me.clock;else{const a=audio.currentTime;if(!audio.paused&&audio.readyState>2)now+=dt;const d=a-now;now+=Math.abs(d)>.12?d:d*.1}
  const t=now,b=(t-BAR0)/BAR,M=slow(mood,t),B=slow(low,t),space=b>=53.4;

  /* sea, sky and light follow whole phrases, never single beats */
  ui.sun=arc.sun(b);x.setSun(ui.sun);renderer.toneMappingExposure*=arc.look(b)*(.94+.1*M);
  if(b>36&&!space)U.uGlow.value.multiplyScalar(mix(1,.5,smooth(clamp((b-36)/6))));
  fx.wave.value=arc.wave(b)*(.8+.35*B);fx.sea=.4+1.6*arc.wave(b);
  fx.alt.value=b<47.6?0:arc.alt(b);water.visible=!space;dome.visible=!space;
  fx.bio.value=b>36&&b<53?.55*smooth(clamp((b-36)/6))*(1-smooth(clamp((b-48)/3)))*(.35+.65*B):0;fx.ring.value.set(-1,-1,-1,-1);

  /* the sail plays the song into the wind */
  me.wind=arc.wind(b);fx.flow=arc.flow(b)*(.85+.3*M);
  fx.song.value=t*RATE/FRAMES;fx.music.value=smooth(clamp((b-5)/5))*(space?1:mix(.75,1,clamp((b-34)/8)));
  fx.wide.value=.95;fx.hot.value=space?.7:mix(1,.62,smooth(clamp((b-36)/6)));
  fx.haze.value=.8*arc.haze(b);ui.wake=fx.haze.value>.01;ui.pressure=b>=15&&b<19.5;

  /* space */
  deep.visible=space;sU.uIn.value=1;sU.uPulse.value=.15+.5*B*M;sU.uSong.value=fx.song.value;
  const spin=.1+Math.max(0,b-53)*.011;sU.uSpin.value.setFromMatrix4(m4.makeRotationFromEuler(e.set(.5+spin*.5,spin,.35)));
  if(space){
   const a=arc.az(b),el=arc.el(b),near=smooth(clamp((b-60)/4))*(1-smooth(clamp((b-70)/3)));
   U.uSun.value.set(Math.cos(el)*Math.cos(a),Math.sin(el),Math.cos(el)*Math.sin(a));U.uGlow.value.set('#ffd3a0');U.uNight.value=.85;
   sunLight.position.copy(U.uSun.value).multiplyScalar(5);sunLight.color.set('#ffe3c4');sunLight.intensity=2;
   hemi.color.set('#4f9fb8').lerp(new THREE.Color('#b98a86'),near);hemi.intensity=.5+.3*M;renderer.toneMappingExposure=.95;
  }
  const up=arc.away(b),s=arc.settle(b),gone=arc.leave(b);
  earth.visible=space&&(b<60.5||b>70.6);giant.visible=space&&b>55&&b<73;
  if(b<65){earth.position.set(mix(0,60,up),mix(-143,-215,up),mix(0,120,up));earth.scale.setScalar(mix(138,60,up));earth.rotation.set(1.15,2.8,.4+(t-124)*.004)}
  else{earth.position.set(-118,arc.rise(b),-150);earth.scale.setScalar(74);earth.rotation.set(.4,1.2+t*.01,.2)}
  // the ringed planet drifts in, its ring plane levels out and rises to become the sea
  giant.position.set(mix(-190,-185,s)+gone*40,mix(mix(26,54,clamp((b-55)/5)),-.42,s)-gone*230,mix(-135,-160,s));
  giant.scale.setScalar(mix(34,64,s));giant.rotation.set(.42*(1-s),t*.006,-.38*(1-s));
  rgU.uFlow.value=(t-bar(58))*5.5;
  const w=arc.warp(b);warp.visible=space&&w>.004;warpU.uAm.value=w;warpU.uLen.value=.15+w*w*9;warpU.uGo.value=(t-bar(54))*.05+1.1*smooth(clamp((b-54.6)/6));
  bloom.strength=space?.3:mix(.3,.4,clamp((b-36)/6));
  if(warm>0){warm--;for(const m of all){m.visible=true;m.traverse(c=>c.frustumCulled=warm===0)}warp.frustumCulled=false}

  /* camera: one move, start to finish */
  const az=azim(b)*Math.PI/180,r=far(b)*(innerWidth<innerHeight?1.5:1.08);look.set(.08,aim(b),0);
  cam.position.set(look.x+Math.cos(az)*r,high(b),Math.sin(az)*r);cam.up.set(0,1,0);cam.lookAt(look);
  const fov=lens(b);if(Math.abs(fov-cam.fov)>.002){cam.fov=fov;cam.updateProjectionMatrix()}

  /* veil: fade in, cloud, fade out */
  const veil=$('veil').style;let o=0,c='#000';
  if(t<4)o=1-smooth(clamp(t/4));
  else if(b>51.4&&b<55.4){c='#9fb4cf';o=arc.cloud(b)}
  else if(b>=79.8)o=smooth(clamp((b-79.8)/1.8));
  veil.background=c;veil.opacity=o.toFixed(3);
  const card=$('card'),ti=b<6?smooth(clamp((t-4.5)/2.2))*smooth(clamp((13-t)/2)):b>=79?smooth(clamp((t-bar(79))/2.2))*smooth(clamp((188.7-t)/1.3)):0;
  card.style.opacity=ti;card.classList.add('quiet');const A=b<20?['FlowLab 3D','Created by Marcus Quigley']:['Marcus Quigley','Created FlowLab 3D. Music: Fear of Loneliness'];
  if(card.firstChild.textContent!==A[0]){card.firstChild.textContent=A[0];card.lastChild.textContent=A[1]}
  if(document.activeElement!==$('dSeek')||!audio.paused){$('dSeek').value=t;$('dSeek').style.setProperty('--p',100*t/188+'%')}
 }
 return me;
}
