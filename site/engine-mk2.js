'use strict';
// USNA Navy 44 BIB Rev 6. Feet relative to the upright lightship waterline.
const hullLOA=44.3,halfBeam=6.3625,deckRef=3.74;
const navySections=[[0,.005,4.48,4.5],[1.1,.57,2.8,4.46],[3.0,1.53,0,4.36],[4,2,-.78,4.26],[8,3.72,-1.96,4.06],[13,5.02,-2.75,3.87],[18,5.94,-3.10,3.72],[21,6.22,-3.1386,3.65],[25,halfBeam,-3,3.59],[29,6.3,-2.61,3.56],[34,5.89,-1.63,3.54],[38,5.23,-.56,3.58],[39.75,4.94,0,3.61],[42,4.5,.84,3.68],[44.3,4.02,1.66,3.76]];
const fin=[[2.76,14.85,10.78,1.45],[3.14,14.98,10.64,1.39],[5.95,17.1,7.55,1.04],[6.56,17.28,7.32,1.17],[7.19,17.02,7.98,1.89],[7.49,17.14,7.85,1.97],[7.638,17.39,7.48,1.59]];
const rudder=Array.from({length:19},(_,i)=>{
 const t=i*Math.PI/36,d=Math.sin(t),chord=3.247*Math.max(.012,Math.cos(t));
 return [.35+5.7*d,37.55+.53*d-.23*chord,chord,.14*chord]
});
const ship={light:29156,ballast:10472,ballastY:-5.65,restY:3.1,loadY:2.7};
function crossSections(form){
 const slices=[];
 for(let i=0;i<navySections.length-1;i++)for(let k=0;k<(i===navySections.length-2?5:4);k++){
  const [x,w,y,h]=[0,1,2,3].map(j=>stationOffset(i,k/4,j)),low=[],roof=[];
  for(let j=0;j<=40;j++){
   const t=j/20-1,a=Math.abs(t),z=w*t;
   const rise=1-Math.pow(Math.max(0,1-a*a),form);
   low.push([z,y+(h-y)*(.94*rise+.06*a**9)]);
   roof.push([z,h+.19*(1-t*t)*w/halfBeam]);
  }
  slices.push({x,w,h,low,roof,poly:low.concat(roof.slice().reverse())});
 }
 return slices
}
// Approximate fixed immersed foil volumes, excluding root overlap.
function foilVolume(stations,cut){
 let V=0,M=0;
 for(let i=1;i<stations.length;i++){
  const [a,,ca,ta]=stations[i-1],[b,,cb,tb]=stations[i];
  for(let k=0;k<20;k++){
   const u=(k+.5)/20,y=a+u*(b-a);
   if(y<cut)continue;
   const dv=(b-a)/20*.96*Math.PI/4*.9*(ca+(cb-ca)*u)*(ta+(tb-ta)*u);
   V+=dv;M-=y*dv;
  }
 }
 return {V,M}
}
const kv=foilVolume(fin,3),rv=foilVolume(rudder,.5);
function hydro(slices,deg,water){
 const sn=Math.sin(deg*Math.PI/180),cs=Math.cos(deg*Math.PI/180);
 let volume=kv.V+rv.V,moment=(kv.M+rv.M)*sn;
 for(let i=0;i<slices.length;i++){
  const s=slices[i],dx=((slices[i+1]||s).x-(slices[i-1]||s).x)/2;
  let x0,y0,px,py,A=0,M=0;
  function add(x,y){
   if(px===undefined){x0=x;y0=y}else{const q=px*y-py*x;A+=q;M+=(px+x)*q}
   px=x;py=y
  }
  let ax,ay;
  for(let j=-1;j<s.poly.length;j++){
   const [z,h]=s.poly[j<0?s.poly.length-1:j],x=z*cs+h*sn,y=h*cs-z*sn-water;
   if(j>=0){
    if((ay<=0)!==(y<=0))add(ax+(x-ax)*ay/(ay-y),0);
    if(y<=0)add(x,y)
   }
   ax=x;ay=y
  }
  if(px!==undefined)add(x0,y0);
  volume+=dx*A/2;moment+=dx*M/6;
 }
 return {volume,arm:moment/volume}
}
// Match lightship volume at the published draft by fitting section fullness.
const sections=(()=>{
 let a=.05,b=3,s;
 for(let i=0;i<20;i++){
  const f=(a+b)/2;s=crossSections(f);
  if(hydro(s,0,0).volume*64>ship.light)a=f;else b=f
 }
 return s
})();
const stableCache=new Map();
function stability(heel,load=0){
 const d=Math.abs(heel),key=d+'-'+load;
 if(stableCache.has(key))return stableCache.get(key);
 const W=ship.light+load,yg=(ship.ballast*ship.ballastY+(ship.light-ship.ballast)*ship.restY+load*ship.loadY)/W;
 let lo=-3,hi=3;
 for(let i=0;i<17;i++){
  const h=(lo+hi)/2;
  if(hydro(sections,d,h).volume*64<W)lo=h;else hi=h
 }
 const sink=(lo+hi)/2,gz=d?hydro(sections,d,sink).arm-yg*Math.sin(d*Math.PI/180):0;
 const r={W,yg,sink,gz,rm:W*gz};stableCache.set(key,r);return r
}
const boatDefaults={
 heading:40,heel:0,autoTack:true,rake:0,mastStep:19.63/hullLOA,mastHeight:50.5/hullLOA,headsail:100,reef:0,
 beamScale:1,depthScale:1,bowScale:1,sternScale:1,rocker:1,
 mainOn:true,mainTrim:18,mainDraft:.11,mainPeak:.41,mainTwist:11,mainFoot:18.08/hullLOA,
 jibOn:true,jibTrim:12,jibDraft:.095,jibPeak:.36,jibTwist:9,};
const boatLimits={
 heading:[-180,180],heel:[-35,35],rake:[-4,12],mastStep:[.22,.45],mastHeight:[.9,1.65],
 beamScale:[.65,1.45],depthScale:[.65,1.45],bowScale:[.65,1.4],sternScale:[.55,1.35],rocker:[.5,1.55],
 mainTrim:[-90,90],mainDraft:[0,.24],mainPeak:[.2,.7],mainTwist:[-30,45],mainFoot:[.34,.78],mainRoach:[-.08,.2],
 jibTrim:[-90,90],jibDraft:[0,.24],jibPeak:[.2,.7],jibTwist:[-30,45],jibFoot:[.15,.7],jibHoist:[.45,1.06]
};
const boatAngles=['heading','heel','rake','mainTrim','mainTwist','jibTrim','jibTwist'];
const boatParts=['Hull','Mast','Boom','Mainsail','Jib'];
const radBoat=a=>a*pi/180;
const boatCross=(u,v)=>[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
const boatSub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const unitBoat=a=>{const q=Math.hypot(...a)||1;return a.map(v=>v/q)};
function boatAxes(c){
 const ch=Math.cos(radBoat(c.heading)),sh=Math.sin(radBoat(c.heading)),cp=Math.cos(radBoat(c.heel)),sp=Math.sin(radBoat(c.heel));
 return {aft:[ch,0,sh],up:[-sh*sp,cp,ch*sp],beam:[-sh*cp,-sp,ch*cp],side:c.autoTack&&c.heading<0?1:-1};
}
// Interpolate the offsets with slope-limited cubic Hermite curves. No
// smoothing across the transom, the gunwale or the closing stem.
function stationOffset(i,t,j){
 const a=navySections[i],b=navySections[i+1],dx=b[0]-a[0],d=(b[j]-a[j])/dx;
 function slope(k){
  const p=navySections[k-1],q=navySections[k],r=navySections[k+1];
  if(!p||!r)return d;
  const l=(q[j]-p[j])/(q[0]-p[0]),m=(r[j]-q[j])/(r[0]-q[0]);
  return l*m<=0?0:2*l*m/(l+m);
 }
 const f=1-t;
 return (1+2*t)*f*f*a[j]+(1+2*f)*t*t*b[j]+dx*t*f*(f*slope(i)-t*slope(i+1));
}
const boatColors={
 well:[94,118,133],hull:[237,243,249],rail:[241,178,54],lip:[28,72,100],deck:[222,236,242],
 metal:[143,165,182],boom:[76,100,123],
 main:[248,244,220],jib:[229,240,247],amber:[255,191,48],jade:[30,60,96],
 luff:[82,113,132],stripe:[41,77,105]
};
function makeDinghy(c,p){
 const {L,W,H,D}=p,{aft,up,beam,side}=boatAxes(c),base=[c.cx*W,p.water?p.water.level-c.sink*L:c.cy*H,c.cz*D];
 // Break exact lattice coincidences with a deterministic sub-cell
 // shift in lattice coordinates, shared by the renderer and intersection test.
 const projectLocal=(u,h,b)=>[0,1,2].map(j=>base[j]+L*((u-.5)*aft[j]+h*up[j]+b*beam[j])+[.0000031,.0000057,.0000093][j]);
 const surfaces=[],box=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity],areas=[0,0,0,0,0];
 const surface=(part,rows,color,flip=false,tone=null)=>{
  for(const row of rows)for(const q of row)for(let j=0;j<3;j++){
   box[j]=Math.min(q[j],box[j]);box[j+3]=Math.max(q[j],box[j+3]);
  }
  surfaces.push({part,rows,color,flip,tone});
 };
 const lines=[],widest=halfBeam,F=hullLOA;
 const ft=(x,y,z)=>projectLocal(x/F,y/F,z/F);
 const bottom=[],deck=[],bands=[[],[]],deckX=[];
 for(const {x,w,h,low,roof} of sections){
  deckX.push(x/F);
  bottom.push(low.map(([z,y])=>ft(x,y,z)));
  deck.push(roof.map(([z,y])=>{
   const recess=Math.min(1,Math.max(0,(x-30)/1.25),Math.max(0,(41.6-x)/1.2),Math.max(0,(2.16-Math.abs(z))/.46));
   return ft(x,y-recess*1.44,z)
  }));
  for(let j=0;j<2;j++)bands[j].push([0,.12,.22].map(v=>ft(x,h-v*w/widest,(j*2-1)*w)));
 }
 surface(0,bottom,()=> 'hull',true);surface(0,deck,()=> 'deck');
 for(const i of [0,deck.length-1])surface(0,[bottom[i],deck[i]],()=> 'hull');
 function fitting(u,j){
  const k=deckX.reduce((m,x,i)=>Math.abs(x-u)<Math.abs(deckX[m]-u)?i:m,0);
  return deck[k][j];
 }
 // Closed foil sections. Each submerged part has its own interior.
 function solid(rows,color){
  const cap=r=>Array(r.length).fill(r[0]);
  surface(0,[cap(rows[0]),...rows,cap(rows.at(-1))],color);
  surfaces.at(-1).body=surfaces.length+3;
 }
 function foil(stations){
  solid(stations.map(([depth,x,chord,thick])=>Array.from({length:33},(_,i)=>{
   const t=i*pi/16,v=(1-Math.cos(t))/2;
   return ft(x+chord*v,-depth,thick*.48*Math.sin(t)*(1.3-.8*v));
  })),()=> 'lip');
 }
 foil(fin);foil(rudder);
 // Low coachroof with recessed dark glazing.
 solid([[3.45,13.5,30.6,3.65],[4.12,14,30.3,3.55],[4.83,15.6,29.8,3.23],[5.05,16,29.6,3.1]].map(([y,x,b,z])=>
 [[x,-z*.68],[x+2,-z],[b,-z],[b,z],[x+2,z],[x,z*.68],[x,-z*.68]].map(([a,c])=>ft(a,y,c))), ()=> 'deck');
 // Fine hardware is visual only.
 function detail(rows,color){surface(0,rows,typeof color==='string'?()=>color:color);surfaces.at(-1).detail=true}
 function tube(a,b,r=.055,col='metal'){
  spar(0,ft(...a),ft(...b),r/F*L,col);surfaces.at(-1).detail=true
 }
 function block(x,y,z,dx,dy,dz,col){
  const ring=h=>[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].map(([u,v])=>ft(x+dx*u/2,h,z+dz*v/2));
  detail([Array(5).fill(ft(x,y,z)),ring(y),ring(y+dy),Array(5).fill(ft(x,y+dy,z))],col)
 }
 function winch(x,y,z){
  for(const [a,b,r] of [[0,.12,.38],[.12,.56,.27],[.56,.66,.33]])tube([x,y+a,z],[x,y+b,z],r,a===0?'lip':'metal')
 }
 for(const band of bands)detail(band,(i,j)=>j?'rail':'lip');
 for(const side of [-1,1]){
  let prev;
  for(const i of [0,4,8,16,21,26,31,36,41,46,51,56]){
   const {x,w,h}=sections[i],z=w*.97*side;
   const post=[0,1.12,2.22].map(d=>[x,h+d,z]);
   tube(post[0],post[2],.043);
   if(prev)for(const k of [1,2]){
    if(i<=8||i>=51)tube(prev[k],post[k],.045);
    else lines.push([ft(...prev[k]),ft(...post[k])])
   }
   prev=post
  }
  tube([44.3,5.98,side*3.9],[44.3,5.98,side*.92]);
  tube([44.3,5.98,side*.92],[44.3,3.76,side*.92]);
  for(const [x,y,z] of [[4,4.31,1.08],[42,3.8,3.25],[22,3.74,5.78]]){
   block(x,y,side*z,.55,.16,.19,'metal');block(x,y+.16,side*z,.87,.09,.15,'boom')
  }
  for(const [x,len,z,y] of [[17,9,4.53,3.86],[24.7,8,4.02,3.77],[31,6,4.9,3.71]])
   block(x,y,side*z,len,.08,.11,'boom');
  for(const x of [17.1,20.6,24.3,27.4]){
   detail([4.25,4.73].map(y=>[-1,1].map(d=>ft(x+d*(x<22?1.37:.94),y,side*(3.56-(y-4.12)*.45)))),'lip')
  }
  block(35,3.5,side*3.39,9.8,.75,.46,'deck');
  block(34.35,3.44,side*2.42,7.8,.47,1.34,'deck');
  block(34.35,3.91,side*2.42,7.3,.05,1.18,'well');
  block(41.35,3.55,side*2.1,2.2,.45,2.55,'deck');
  for(const [x,y,z] of [[32.5,4.25,3.39],[36.9,4.25,3.39],[24.6,5.05,2.49],[28.9,5.05,2.49]])
   winch(x,y,side*z);
  block(16.85,5.05,side*1.59,1.52,.13,1.39,'lip');
  tube([4.9,4.57,side*.8],[4.9,4.88,side*.8],.19);
 }
 block(9.45,4.24,0,4.8,.29,3.13,'deck');block(9.45,4.53,0,4.4,.08,2.88,'lip');
 block(23.15,5.05,0,1.7,.16,2.26,'lip');block(27.78,5.05,0,3.5,.16,2.85,'well');
 block(29.9,4,0,.18,1.03,2.75,'lip');block(30.52,3.55,0,1.5,.24,2.8,'well');
 block(36.8,4.27,0,.16,.16,6.96,'metal');
 tube([39.1,2.62,0],[39.1,5.72,0],.28,'deck');
 tube([38.67,5.35,0],[39.2,5.35,0],.13,'boom');
 for(let i=0;i<36;i++){
  const rim=j=>[38.68,5.35+2.13*Math.cos(j*pi/18),2.13*Math.sin(j*pi/18)];
  tube(rim(i),rim(i+1),.056,'boom');if(i%4===0)tube([38.68,5.35,0],rim(i),.029)
 }
 // Shaft, strut, two feathered blades and balanced rudder stock.
 tube([26,-2.55,0],[33,-4.04,0],.089);tube([32,-1.8,0],[32.5,-3.94,0],.12,'boom');
 tube([32.73,-3.99,0],[33.35,-4.11,0],.17,'rail');
 for(const s of [-1,1])detail([0,.4,.77,.792].map((r,i)=>[-1,1].map(q=>ft(33.13+q*[.11,.23,.13,.01][i],-4.07+r*s,.07*q*s))),'rail');
 tube([37.55,.03,0],[37.55,-1.04,0],.18,'lip');
 // Closed circular spars. Their diameter is small enough to straddle
 // two fluid nodes, so they share the direct link treatment with the hull.
 function spar(part,A,B,r,color){
  const dir=unitBoat(boatSub(B,A)),a=unitBoat(boatCross(dir,Math.abs(dir[1])>.8?[1,0,0]:[0,1,0])),b=boatCross(dir,a);
  const rings=[A,B].map(o=>Array.from({length:17},(_,i)=>{
   const t=i*pi/8;
   return o.map((x,j)=>x+r*(a[j]*Math.cos(t)+b[j]*Math.sin(t)));
  }));
  surface(part,[Array(17).fill(A),...rings,Array(17).fill(B)],()=>color,true);
 }
 const footY=deckRef/F,mainTack=(deckRef+6.05)/F,top=mainTack+c.mastHeight,step=19.63;
 const mast=h=>c.mastStep;
 spar(1,ft(step,3.41,0),ft(step,63.09,0),.334/F*L,'metal');
 const head=ft(step,63.09,0);
 lines.push([head,fitting(.989,20)],[head,ft(1.2,4.46,0)]);
 for(const sign of [-1,1]){
  let last=fitting(.45,20+sign*18);
  for(const [y,z] of [[deckRef+21,5.1],[deckRef+39,3.7]]){
   const tip=[step,y+z*Math.tan(radBoat(4)),sign*z];
   lines.push([last,ft(...tip)],[last,ft(step,y,0)]);
   tube([step,y,0],tip,.08);last=ft(...tip)
  }
  lines.push([last,head],[fitting(.505,20+sign*17),ft(step,deckRef+21,0)]);
 }
 // BIB Fig 1-7. Reefing lowers the head and moves the clew forward at the boom.
 const reef=c.reef||0,lp=(c.headsail||100)/100;
 const target=[498,350,270][reef],scale=Math.sqrt(target/498);
 const hoist=[50.5,41.8,36.25][reef],foot=18.08*scale*scale*50.5/hoist;
 function cloth(main){
  const key=main?'main':'jib',part=main?3:4,peak=c[key+'Peak'],Hs=36,Ns=28;
  let ratio=lp===.85?.84:lp===1?1044/(18.43*Math.hypot(18.43,58.63)):.99;
  let h0=main?mainTack:4.46/F,h1=main?mainTack+hoist/F:h0+ratio*58.63/F;
  const footJ=lp*18.43*Math.hypot(18.43,58.63)/58.63;
  function make(roach){
   const rows=[];
   for(let j=0;j<=Hs;j++){
    const v=j/Hs,h=h0+(h1-h0)*v;
    const start=main?mast(h)+.0076:(1.2+18.43*v*ratio)/F;
    const chord=main?foot/F*(1-v+.007*v+4*roach*v*(1-v)):footJ/F*(1-v);
    const a=radBoat(c[key+'Trim']+v*c[key+'Twist']),cs=Math.cos(a),sn=Math.sin(a),row=[];
    for(let i=0;i<=Ns;i++){
     const u=i/Ns,draft=c[key+'Draft']*(1-.35*v)*(1-sq((u-peak)/(u<peak?peak:1-peak)));
     row.push(projectLocal(start+chord*(u*cs-draft*sn),h,side*chord*(u*sn+draft*cs)))
    }
    rows.push(row)
   }
   return rows
  }
  // Fit the cambered surface area while retaining the foot and luff endpoints.
  function area(rows){
   let A=0;
   forEachFacet({surfaces:[{rows}]},(a,b,c)=>A+=Math.hypot(...boatCross(boatSub(b,a),boatSub(c,a))));
   return A*.5*(F/L)**2
  }
  let rows=make(0);
  if(!main&&lp===1){for(let k=0;k<3;k++){ratio*=522/area(rows);h1=h0+ratio*58.63/F;rows=make(0)}}
  if(main){
   const a=area(rows),b=area(make(.1));rows=make(.1*(target-a)/(b-a))
  }
  surface(part,rows,(j,i)=>{
   if(i===0)return 'luff';
   if(i===Ns-1||j===0)return 'stripe';
   if(j===29||j===30||i===1)return main?'amber':'jade';
   return main?'main':'jib'
  });
  if(main){
   for(const j of [8,16,24,32])for(let i=j===32?0:17;i<Ns;i++)lines.push([rows[j][i],rows[j][i+1]]);
   const end=rows[0][Ns],start=projectLocal(mast(mainTack),mainTack,0);
   const boomEnd=end.map((x,i)=>start[i]+(x-start[i])*(18.08+.34)/(foot+.34));
   spar(2,start,boomEnd,.0062*L,'boom');
   lines.push([start.map((x,i)=>.71*x+.29*boomEnd[i]),fitting(c.mastStep,20)],[boomEnd,ft(36.8,4.45,0)],[rows[Hs][0],head]);
   for(const j of reef===0?[6,10]:reef===1?[5]:[])for(let i=2;i<Ns;i+=4)lines.push([rows[j][i],rows[j][i+1]])
  }else{
   lines.push([rows[0][0],fitting(1.2/F,20)],[rows[0][Ns],fitting(lp>1?.72:.55,20+side*15)],[rows[Hs][0],head])
  }
 }
 if(c.mainOn)cloth(true);
 if(c.jibOn)cloth(false);
 const hullBottom=box[1],canoeBottom=bottom.reduce((low,row)=>row.reduce((y,q)=>Math.min(y,q[1]),low),Infinity);
 const outside=box.some((v,i)=>i<3?v<1:v>[W,H,D][i-3]-1);
 const o={type:'dinghy',surfaces,box,areas,base,lines,outside,hullBottom,beam:2*widest/hullLOA};
 forEachFacet(o,(A,B,C,k)=>{
  if(k>=3)areas[k]+=.5*Math.hypot(...boatCross(boatSub(B,A),boatSub(C,A)))/(L*L);
 });
 return o;
}
// Mesh diagonal is shared by rasterization and the kinetic boundary.
function forEachFacet(boat,visit){
 for(const {part,rows,flip,body=part,detail} of boat.surfaces){
  if(detail)continue;
  for(let i=0;i<rows.length-1;i++)for(let j=0;j<rows[0].length-1;j++){
   const a=rows[i][j],b=rows[i][j+1],c=rows[i+1][j],d=rows[i+1][j+1];
   visit(a,c,b,part,flip,body);visit(b,c,d,part,flip,body);
  }
 }
}

// Intersect each facet with the 9 families of parallel D3Q19 links.
// Project along e onto the integer lattice of rays perpendicular to axis k.
// A ray crossing between two FLUID nodes is stored twice, once per pull.
// This keeps both faces of a sail impermeable without borrowing a cell of
// thickness. Multiple crossings on one link use the nearest from each end.
function embedDinghy(c,p,o,g){
 const {W,H,D}=p,{tag}=g,hits=new Map(),closed=Array.from({length:o.surfaces.length+4},()=>new Map());
 const dims=[W,H,D],counts=Array(6).fill(0),dirs=[];
 for(let i=1;i<19;i+=2){
  const e=C[i],k=e.indexOf(1);
  dirs.push({i,e,k,u:(k+1)%3,v:(k+2)%3,stride:e[0]+W*(e[1]+H*e[2])});
 }
 function register(n,i,q,part){
  const key=n*20+i,old=hits.get(key);
  if(!old||q<old[0])hits.set(key,[q,part]);
 }
 for(const [n,i,q] of g.links)register(n,i,q,5);
 for(const n of g.nodes)tag[n]=0;
 const xyz=[0,0,0],eps=1e-9;
 forEachFacet(o,(P,Q,S,part,flip,body)=>{
  for(const {i,e,k,u,v,stride} of dirs){
   const x=P[k]-.5,dx=Q[k]-P[k],ex=S[k]-P[k];
   const a0=P[u]-.5-e[u]*x,b0=P[v]-.5-e[v]*x;
   const da=Q[u]-P[u]-e[u]*dx,db=Q[v]-P[v]-e[v]*dx;
   const ea=S[u]-P[u]-e[u]*ex,eb=S[v]-P[v]-e[v]*ex;
   const det=da*eb-db*ea;
   if(Math.abs(det)<1e-13)continue;
   const aMin=Math.ceil(a0+Math.min(0,da,ea)-eps),aMax=a0+Math.max(0,da,ea)+eps;
   const bMin=Math.ceil(b0+Math.min(0,db,eb)-eps),bMax=b0+Math.max(0,db,eb)+eps;
   for(let a=aMin;a<=aMax;a++)for(let b=bMin;b<=bMax;b++){
    const s=((a-a0)*eb-(b-b0)*ea)/det,t=(da*(b-b0)-db*(a-a0))/det;
    if(s< -eps||t< -eps||s+t>1+eps)continue;
    const hit=x+s*dx+t*ex,j=Math.floor(hit);
    // Only watertight pieces have an interior. Union the solids
    // independently to handle the mast foot and gooseneck overlaps.
    if(i===1&&part<3&&a>=0&&a<H&&b>=0&&b<D){
     const base=W*(a+H*b),m=closed[body];
     if(!m.has(base))m.set(base,[]);
     m.get(base).push(hit);
    }
    xyz[k]=j;xyz[u]=a+j*e[u];xyz[v]=b+j*e[v];
    if(xyz.some((z,l)=>z<0||z>=dims[l]||z+e[l]<0||z+e[l]>=dims[l]))continue;
    const n=xyz[0]+W*(xyz[1]+H*xyz[2]),q=clamp(hit-j,1e-6,.999999);
    register(n,opp[i],q,part);register(n+stride,i,1-q,part);
   }
  }
 });
 let solids=g.solids;
 for(const rays of closed)for(const [base,raw] of rays){
  const pts=raw.sort((a,b)=>a-b).filter((s,i)=>!i||s-raw[i-1]>1e-8);
  for(let j=0;j+1<pts.length;j+=2){
   for(let x=Math.max(0,Math.ceil(pts[j]));x<=Math.min(W-1,pts[j+1]);x++){
    if(tag[base+x]>=0){tag[base+x]=-1;solids++}
   }
  }
 }
 const nodes=[],links=[],cut=[];
 for(const [key,[dist,part]] of hits){
  const i=key%20,n=(key-i)/20;
  if(tag[n]<0)continue;
  const [a,b,d]=C[i],x=n%W+a,y=Math.floor(n/W)%H+b,z=Math.floor(n/(W*H))+d;
  const row=Math.floor(n/W)%H;
  // An interface splits a crossing link at q=1/2. Neither phase can
  // see a body farther away than the interface, even for thin sheets.
  const intoPlane=straddles(p,row,row-b);
  if(intoPlane&&dist>.5)continue;
  if(!tag[n]){tag[n]=nodes.push(n);for(let j=0;j<20;j++)cut.push(0)}
  if(intoPlane)cut[(tag[n]-1)*20]=1;
  // Bouzidi's short-link interpolation needs a clear donor on the
  // opposite side. Fall back locally in a narrow slot between surfaces.
  const blocked=straddles(p,row,y)||hits.has(20*n+opp[i])||x<0||x>=W||y<0||y>=H||z<0||z>=D||tag[x+W*(y+H*z)]<0;
  const q=(!c.curve||dist<.5&&blocked) ? .5 : dist;
  cut[(tag[n]-1)*20+i]=q;links.push([n,i,q,part]);counts[part]++;
 }
 if(p.water){
  o.wetLinks=0;o.dryLinks=0;
  for(const [n,,,part] of links)if(part===0){if(wetNode(p,n))o.wetLinks++;else o.dryLinks++}
 }
 o.counts=counts;
 o.crosses=segmentTest(o,p);
 return {tag,nodes,links,objects:[o,...g.objects],solids,cut:new Float32Array(cut.length?cut:[0,0,0,0])};
}

// Tracers and streamline segments use the same triangle mesh. Bin facets
// into two-cell cubes so most rejected segments never test a triangle.
function segmentTest(o,p){
 const bins=new Map(),nx=Math.ceil(p.W/2),ny=Math.ceil(p.H/2),B=o.box;
 function nearby(lo,hi,fn){
  for(let z=Math.floor(lo[2]/2);z<=hi[2]/2;z++)for(let y=Math.floor(lo[1]/2);y<=hi[1]/2;y++)
   for(let x=Math.floor(lo[0]/2);x<=hi[0]/2;x++)if(fn(x+nx*(y+ny*z)))return true;
  return false;
 }
 forEachFacet(o,(a,b,c,part)=>{
  const tri=[a,boatSub(b,a),boatSub(c,a),part];
  nearby(a.map((x,i)=>Math.min(x,b[i],c[i])),a.map((x,i)=>Math.max(x,b[i],c[i])),k=>{
   if(!bins.has(k))bins.set(k,[]);
   bins.get(k).push(tri);
  });
 });
 const crosses=(a,b,part=-1)=>{
  for(let i=0;i<3;i++)if(Math.max(a[i],b[i])<B[i]||Math.min(a[i],b[i])>B[i+3])return false;
  const d=boatSub(b,a);
  return nearby(a.map((x,i)=>Math.min(x,b[i])),a.map((x,i)=>Math.max(x,b[i])),k=>{
   const tris=bins.get(k);if(!tris)return false;
   for(const [P,u,v,id] of tris){
    if(part!==-1&&part!==id)continue;
    const h=boatCross(d,v),det=dot(u,h);if(Math.abs(det)<1e-12)continue;
    const w=boatSub(a,P),s=dot(w,h)/det;if(s<0||s>1)continue;
    const q=boatCross(w,u),t=dot(d,q)/det;if(t<0||s+t>1)continue;
    const f=dot(v,q)/det;if(f>=0&&f<=1)return true;
   }
   return false;
  });
 };
 // Test the two sheets separately. A true crossing invalidates the
 // interpretation of the result as an open aerodynamic slot.
 o.contact=false;
 if(o.areas[3]&&o.areas[4]){
  for(const {part,rows} of o.surfaces)if(part>=3&&!o.contact){
   const other=7-part;
   outer:for(let i=0;i<rows.length;i++)for(let j=0;j<rows[0].length;j++){
    const a=rows[i][j],b=rows[i][j+1],c=rows[i+1]?.[j];
    if(b&&crosses(a,b,other)||c&&crosses(a,c,other)||b&&c&&crosses(b,c,other)){o.contact=true;break outer}
   }
  }
 }
 return crosses;
}

// Two immiscible layers with a pinned flat interface. Units of length,
// time and velocity are shared. Both PDFs use their OWN density scale.
// Restrict this model to the sailboat in the open tunnel.
const waterDefaults={waterOn:true,waterVisible:true,currentRatio:.2,densityRatio:816,nuRatio:.067,sink:0};
const waterLimits={currentRatio:[0,1],densityRatio:[1,1200],nuRatio:[.02,1],sink:[-.02,.04]};
const layered=c=>c.id==='wake'&&c.shape==='sailboat'&&c.waterOn;
function fluidLayer(c,H,L,U,nu){
 const level=clamp(Math.round(c.cy*H),2,H-2),speed=c.currentRatio*U;
 const target=nu*c.nuRatio,tau=Math.max(.5005,.5+3*target),actual=(tau-.5)/3;
 return {level,closedZ:c.zwall!=='periodic',U:speed,ratio:c.densityRatio,tau,nu:actual,re:speed*L/actual,limited:target<.0005/3};
}
const wetNode=(p,n)=>!!p.water&&Math.floor(n/p.W)%p.H<p.water.level;
const phaseName=(p,y)=>y<p.water.level?'Water':'Air';
const straddles=(p,a,b)=>p.water&&(a<p.water.level)!==(b<p.water.level);

// Paired, moving halfway bounce-back. No populations pass from one phase
// into the other. K is the outgoing tangential first moment (two diagonals
// per tangential axis). The return impulse is -2 K + rho u_s / 3 on
// each side. Balancing these impulses in common units fixes the single
// unknown interfacial velocity, u_s/6 = (K_a + R K_w)/(rho_a + R rho_w).
// Mass cancels locally, shear is equal and opposite, and the constraint
// supports the normal-stress jump. The bulk collisions set each viscosity.
function interfaceCode(p,geo,src,qval,tagAt,f){
 const {level,ratio}=p.water;
 let s='';
 for(const side of [1,-1]){
  // side +1 is the first air row. Populations with c_y=+1 are unknown.
  const air=side===1,ya=air?'n':'n+'+p.W,yw=air?'n-'+p.W:'n',other=air?yw:ya;
  s+='if(y=='+(air?level:level-1)+'){\n';
  s+='float pairTag='+tagAt(other)+';float sx=0.0;float sz=0.0;\n';
  s+='float openFace=1.0;if(pairTag<0.0){openFace=0.0;}\n';
  if(geo.nodes.length){
   // cut[0] flags a contact line. Pin incomplete pairs to the body.
   for(const node of ['tag','pairTag'])s+='if('+node+'>0.0){int id=int('+node+')-1;if('+qval(0)+'>0.0){openFace=0.0;}}\n';
  }
  const rho=n=>'1.0+'+dirs.map(i=>src(i,n)).join('+');
  s+='if(openFace>0.0){float ra='+rho(ya)+';float rw='+rho(yw)+';\n';
  s+='float dI='+(air?'ra':'rw')+'/(ra+'+f(ratio)+'*rw);\n';
  for(const j of [0,2]){
   const pop=(sy,sx,n)=>src(C.findIndex(e=>e[1]===sy&&e[j]===sx),n);
   const K=(sy,n)=>'('+pop(sy,1,n)+'-'+pop(sy,-1,n)+')';
   s+=(j?'sz':'sx')+'=dI*('+K(-1,ya)+'+'+f(ratio)+'*'+K(1,yw)+');\n';
  }
  s+='}\n';
  // At an edge of the box the two planes meet at a single point.
  if(p.water.closedZ)s+='if(z==0||z=='+(p.D-1)+'){sz=0.0;}\n';
  for(let i=1;i<19;i++)if(C[i][1]===side){
   const [x,,z]=C[i],corr=x?(x>0?'+sx':'-sx'):z?(z>0?'+sz':'-sz'):'';
   const put='a'+i+'='+src(opp[i])+corr+';';
   // Body hits on this side of the plane have precedence.
   s+=geo.nodes.length?'{int id=int(tag)-1;if(tag<=0.0||'+qval(i)+'==0.0){'+put+'}}\n':put+'\n';
  }
  s+='}\n';
 }
 return s;
}
// Independent, small CPU verification of the same interface kernel in
// laminar, two-layer Couette flow. Analytical slope is inversely
// proportional to dynamic viscosity. No geometry or wind inlet in this test.
async function verifyCouette(r){
 if(!r?.p.water||r.shearBusy)return;
 r.shearBusy=true;r.shearCheck=null;r.shearNote='Computing two-layer profile…';
 text('shearResult',r.shearNote);
 let worker;
 try{
  const c={...defaults('couette'),L:12,ax:.25,az:.25,ma:.025,cy:5/12,
   collision:r.c.collision,lambda:r.c.lambda,densityRatio:r.c.densityRatio,nuRatio:r.c.nuRatio};
  c.re=c.L*c.ma*cs/.12;
  const p=params(c);p.water=fluidLayer(c,p.H,c.L,p.U,p.nu);
  const g=geometry(c,p),start=initialize(c,p,g,Float64Array),level=p.water.level;
  const mRatio=p.water.ratio*p.water.nu/p.nu,stress=1/(level/mRatio+p.H-level);
  const steps=Math.ceil(2.4*sq(level/Math.sqrt(p.water.nu)+(p.H-level)/Math.sqrt(p.nu)));
  let m;
  try{
   worker=new Thread(c,p,g,start);r.shearWorker=worker;await worker.ready;
   await worker.step(steps,still);m=worker.m;
  }catch{
   if(r!==run)return;
   const tick=Function('return '+cpuCode(c,p,g))(),zero=xyz(still,0),forces=new Float64Array(4*p.N);
   let a=start.a,b=new Float64Array(a.length);m=start.m;
   for(let i=0;i<steps;i++){
    tick(a,b,m,forces,g.tag,g.cut,zero,zero);[a,b]=[b,a];
    if(!(i%500)){await wait(0);if(r!==run)return}
   }
  }
  const profile=[];let num2=0,den2=0;
  for(let y=0;y<p.H;y++){
   const exact=stress*(Math.min(y+.5,level)/mRatio+Math.max(0,y+.5-level));
   let u=0;
   for(let z=0;z<p.D;z++)for(let x=0;x<p.W;x++)u+=m[4*(x+p.W*(y+p.H*z))];
   u/=p.W*p.D*p.U;
   num2+=sq(u-exact);den2+=exact*exact;
   profile.push([(y+.5)/p.H,y<level?'Water':'Air',u,exact]);
  }
  const error=100*Math.sqrt(num2/den2);
  if(!Number.isFinite(error))throw Error('Non-finite test result.');
  r.shearCheck={steps,error,profile,mRatio};
  r.shearNote='Relative L₂ error '+fmt(error,6)+'% · '+num(steps)+' CPU steps. Profile in Validation CSV.';
 }catch(err){r.shearNote='Check stopped. '+err.message}
 finally{
  worker?.destroy();r.shearWorker=null;r.shearBusy=false;
  if(r===run)text('shearResult',r.shearNote);
 }
}
// Files saved before this option existed describe the original dry tunnel.
function restoredConfig(c){
 return c?.shape==='sailboat'&&!Object.hasOwn(c,'waterOn')?{...c,waterOn:false}:c;
}

// FlowLab 3D • isothermal D3Q19. Cartesian axes x streamwise, y up, z spanwise.
// Distributions are shifted by w_i for better precision at low Mach number.
// A cell occupies five RGBA planes. The twentieth component is padding.
const pi=Math.PI,cs=1/Math.sqrt(3),clamp=(x,l,h)=>Math.max(l,Math.min(h,x)),sq=x=>x*x;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const C=[[0,0,0],[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1],
 [1,1,0],[-1,-1,0],[1,-1,0],[-1,1,0],[1,0,1],[-1,0,-1],[1,0,-1],[-1,0,1],
 [0,1,1],[0,-1,-1],[0,1,-1],[0,-1,1]];
const dirs=C.map((_,i)=>i),opp=dirs.map(i=>i===0?0:i%2?i+1:i-1),wt=dirs.map(i=>!i?1/3:i<=6?1/18:1/36);
const cases={wake:'Wind tunnel',tg:'Taylor–Green vortex',helix:'Helical shear wave',cavity:'Lid-driven cavity',poiseuille:'Poiseuille channel',couette:'Couette channel',step:'Backward-facing step'};
const shapes={sphere:'Sphere',cylinder:'Circular cylinder',wing:'NACA wing',wingtip:'Rounded wingtip',winglet:'Blended winglet',elliptic:'Elliptical wing',pod:'Teardrop pod',sailboat:'Sailboat · Mk II Navy 44',plate:'Flat plate',polygon:'Polygonal prism',box:'Cube',array:'Cylinder array',none:'Empty tunnel'};
const isTip=s=>s==='wingtip'||s==='winglet',isLoftWing=s=>isTip(s)||s==='elliptic',isWing=s=>s==='wing'||isLoftWing(s);
const operators={MRT:'MRT · moment space',TRT:'TRT · two rates',BGK:'BGK · single rate',REG:'Regularized'};
const bcNames={slip:'Free-slip',wall:'No-slip',periodic:'Periodic'};
const still=[0,0,0,0,0,0,0,0];
function defaults(id='wake'){
 const [L,re,ax,ay,az]={
  wake:[8,100,12,5,5],tg:[32,400,1,1,1],helix:[48,100,1,1,1],cavity:[32,100,1,1,1],
  poiseuille:[16,10,.5,1,.5],couette:[16,10,.5,1,.5],step:[10,81.92,24,2.0625,1.2]
 }[id];
 const channel=id==='poiseuille'||id==='couette';
 return {...boatDefaults,...waterDefaults,id,L,re,ax,ay,az,ma:id==='step'?.05:.065,collision:channel||id==='helix'?'TRT':'MRT',lambda:.1875,
  model:'off',smag:.16,curve:true,shape:id==='wake'?'sphere':'none',profile:id==='step'?'parabolic':'uniform',
  ywall:id==='wake'?'slip':channel||id==='step'||id==='cavity'?'wall':'periodic',
  zwall:id==='wake'?'slip':id==='cavity'?'wall':'periodic',cx:.28,cy:.5,cz:.5,
  taper:.65,rounding:.2,sweep:15,twist:-4,bend:70,podWidth:.48,podHeight:.36,podPeak:.32,
  angle:7,span:2,thickness:.13,naca:'2412',sides:6,rotation:15,extras:[],mask:null,
  backend:'auto',steps:8,realL:.1,realU:1,realNu:.000015,
  field:id==='tg'?'curl':'speed',palette:'auto',auto:true,min:0,max:1.5,
  surface:'smooth',plane:'xy',slice:.5,sliceSweep:false,sliceRate:'normal',sliceBack:false,opacity:id==='wake'?.71:id==='tg'?.42:.86,
  showSlice:true,particles:true,lines:true,showBox:true,iso:id==='tg',isoLevel:id==='tg'?3:.72,traceCount:1300,
  yaw:-.39,tilt:.32,zoom:1,panX:0,panY:0,probe:[.59,.52,.5],showProbe:false,radius:.28};
}
function params(c){
 const {L}=c,W=Math.round(c.ax*L),H=Math.round(c.ay*L),D=Math.round(c.az*L),N=W*H*D,U=c.ma*cs;
 const tau=Math.max(.5005,.5+3*U*L/c.re),nu=(tau-.5)/3,re=L*U/nu,dt=U/L;
 const area=forceArea(c,L,D);
 return {W,H,D,L,N,U,tau,nu,re,dt,area,...(layered(c)?{water:fluidLayer(c,H,L,U,nu)}:{}),acc:c.id==='poiseuille'?8*nu*U/(L*L):0};
}
const index=(i,n,N)=>4*((i>>2)*N+n)+(i&3);
function inlet(c,p,y){
 if(p.water&&y<p.water.level)return p.water.U;
 const b=p.water?p.water.level:c.id==='step'?p.L:0,t=(y+.5-b)/(p.H-b);
 return c.profile==='uniform'?p.U:6*p.U*t*(1-t);
}
// NACA 4-digit section, closed trailing edge. Points go from the leading
// edge over the top to the trailing edge and back along the lower surface.
function nacaSection(code,count=100){
 const m=+code[0]/100,k=+code[1]/10,t=+code.slice(2)/100,pts=[],lo=[];
 for(let i=0;i<=count;i++){
  const u=(1-Math.cos(i*pi/count))*.5,r=k?m/(u<k?k*k:sq(1-k)):0;
  const yc=r*((u<k?0:1-2*k)+2*k*u-u*u),a=Math.atan(2*r*(k-u));
  const h=5*t*(.2969*Math.sqrt(u)-.126*u-.3516*u*u+.2843*u**3-.1036*u**4);
  pts.push([u-.5-h*Math.sin(a),yc+h*Math.cos(a)]);
  if(i&&i<count)lo.push([u-.5+h*Math.sin(a),yc-h*Math.cos(a)]);
 }
 return pts.concat(lo.reverse());
}
function inSection(pts,a,b){
 let hit=false;
 for(let i=0,j=pts.length-1;i<pts.length;j=i++){
  const A=pts[i],B=pts[j];
  if((A[1]>b)!==(B[1]>b)&&a<A[0]+(B[0]-A[0])*(b-A[1])/(B[1]-A[1]))hit=!hit;
 }
 return hit;
}
// Nominal reference area in lattice units. A bent wing is measured on
// its developed span. The end cap integrates a quarter ellipse.
function forceArea(c,L,D){
 if(c.shape==='sphere')return pi*L*L/4;
 if(c.shape==='box'||c.shape==='sailboat')return L*L;
 if(c.shape==='pod')return pi*c.podWidth*c.podHeight*L*L/4;
 if(c.shape==='elliptic')return pi*c.span*L*L/4;
 if(isTip(c.shape))return c.span*L*L*((1-c.rounding)*(1+c.taper)/2+c.rounding*c.taper*pi/4);
 return ['wing','plate'].includes(c.shape)?L*L*c.span:L*D;
}
// The mesh samples the continuous section law for display only. The
// solver inverts that law directly, including at subcell link queries.
function wingLoft(c,p,x,y,z){
 const {L}=p,B=c.span*L,elliptic=c.shape==='elliptic',profile=nacaSection(c.naca);
 const theta=c.shape==='winglet'?c.bend*pi/180:0;
 // The outer arc rotates each section about X. Keep its radius larger
 // than the section radius so the normal coordinates remain one-to-one.
 const arc=theta?Math.max(.42*B,.8*theta*L):0,R=theta?arc/theta:0;
 const flat=B-arc,z0=z-(flat+R*Math.sin(theta))*.5;
 const sweep=Math.tan(c.sweep*pi/180)*B*(elliptic?.5:1),end=1-c.rounding;
 function section(s){
  let q,offset;
  if(elliptic){
   offset=sq(2*s-1);q=Math.sqrt(Math.max(0,1-offset));
  }else{
   const a=Math.min(s/end,1);
   q=1-(1-c.taper)*a*a*(3-2*a);
   if(s>end)q*=Math.sqrt(Math.max(0,1-sq((s-end)/c.rounding)));
   offset=s;
  }
  const rot=-(c.angle+c.twist*offset)*pi/180;
  return {chord:q*L,center:x+sweep*offset,ca:Math.cos(rot),sa:Math.sin(rot)};
 }
 function inside(X,Y,Z){
  let d=Z-z0,h=Y-y;
  if(d<0)return false;
  if(d>flat){
   if(!theta)return false;
   const angle=Math.atan2(d-flat,R-h);
   if(angle>theta)return false;
   h=R-Math.hypot(R-h,d-flat);d=flat+R*angle;
  }
  const {chord,center,ca,sa}=section(d/B);
  if(chord<=1e-10)return false;
  const u=((X-center)*ca+h*sa)/chord,v=(h*ca-(X-center)*sa)/chord;
  return Math.abs(u)<1.1&&Math.abs(v)<1.1&&inSection(profile,u,v);
 }
 const stations=elliptic?Array.from({length:65},(_,i)=>.5*(1-Math.cos(pi*i/64))):
  [...Array.from({length:33},(_,i)=>end*i/32),...Array.from({length:16},(_,i)=>end+c.rounding*Math.sin(pi*(i+1)/32))];
 if(theta)stations.push(flat/B);
 const box=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
 const rings=[...new Set(stations)].sort((a,b)=>a-b).map(s=>{
  const {chord,center,ca,sa}=section(s),a=s*B>flat?(s*B-flat)/R:0;
  const co=Math.cos(a),si=Math.sin(a),yc=y+R*(1-co),zc=z0+Math.min(flat,s*B)+R*si;
  return profile.map(([u,v])=>{
   const h=chord*(u*sa+v*ca),q=[center+chord*(u*ca-v*sa),yc+h*co,zc-h*si];
   for(let j=0;j<3;j++){box[j]=Math.min(box[j],q[j]);box[j+3]=Math.max(box[j+3],q[j])}
   return q;
  });
 });
 // Small allowance for extrema between axial stations in the node search.
 return {type:'loft',rings,inside,box,margin:.015*L,root:!elliptic,foil:true};
}
// An asymmetric body with elliptical YZ sections. The radius law is
// normalized to one at the user-selected station along the body.
function podLoft(c,p,x,y,z){
 const {L}=p,ry=c.podHeight*L/2,rz=c.podWidth*L/2,peak=c.podPeak,x0=x-.5*L;
 const radius=s=>Math.sqrt(s/peak)*Math.pow((1-s)/(1-peak),.5*(1-peak)/peak);
 const stations=Array.from({length:65},(_,i)=>(1-Math.cos(i*pi/64))/2);
 const rings=stations.map(s=>{
  const r=radius(s);
  return Array.from({length:80},(_,i)=>[x0+s*L,y+ry*r*Math.cos(i*pi/40),z-rz*r*Math.sin(i*pi/40)]);
 });
 return {type:'loft',rings,box:[x0,y-ry,z-rz,x0+L,y+ry,z+rz],
  inside:(a,b,d)=>{
   const s=(a-x0)/L;
   return s>=0&&s<=1&&sq((b-y)/ry)+sq((d-z)/rz)<=sq(radius(s));
  }};
}
// Surface definitions are shared by cut-link tests and the smooth renderer.
function bodies(c,p){
 const {W,H,D,L}=p,x=c.cx*W,y=c.cy*H,z=c.cz*D,out=[];
 function sphere(x,y,z,r){
  out.push({type:'sphere',x,y,z,r,box:[x-r,y-r,z-r,x+r,y+r,z+r],
   inside:(a,b,d)=>sq(a-x)+sq(b-y)+sq(d-z)<=r*r});
 }
 function cylinder(x,y,r){
  out.push({type:'cylinder',x,y,r,z0:0,z1:D,box:[x-r,y-r,0,x+r,y+r,D],
   inside:(a,b,d)=>sq(a-x)+sq(b-y)<=r*r});
 }
 function prism(pts,z0,z1){
  const xs=pts.map(v=>v[0]),ys=pts.map(v=>v[1]);
  out.push({type:'prism',pts,z0,z1,box:[Math.min(...xs),Math.min(...ys),z0,Math.max(...xs),Math.max(...ys),z1],
   inside:(a,b,d)=>{
    if(d<z0||d>z1)return false;
    return inSection(pts,a,b);
   }});
 }
 if(c.id==='step')prism([[0,0],[4*L,0],[4*L,L],[0,L]],0,D);
 if(isLoftWing(c.shape))out.push(wingLoft(c,p,x,y,z));
 if(c.shape==='pod')out.push(podLoft(c,p,x,y,z));
 if(c.shape==='sphere')sphere(x,y,z,L/2);
 if(c.shape==='cylinder')cylinder(x,y,L/2);
 if(c.shape==='array')for(let i=-1;i<=1;i++)cylinder(x,y+1.65*i*L,L/2);
 if(['polygon','box','plate','wing'].includes(c.shape)){
  let pts=[],ang=(c.shape==='polygon'?c.rotation:c.shape==='box'?0:-c.angle)*pi/180;
  if(c.shape==='polygon')pts=Array.from({length:c.sides},(_,i)=>[.5*Math.cos(2*pi*i/c.sides),.5*Math.sin(2*pi*i/c.sides)]);
  else if(c.shape==='wing')pts=nacaSection(c.naca);
  else{
   let r=c.shape==='box'?.5:c.thickness/2;pts=[[-.5,-r],[.5,-r],[.5,r],[-.5,r]];
  }
  const d=(c.shape==='box'?1:c.span)*L/2;
  prism(pts.map(([a,b])=>[x+L*(a*Math.cos(ang)-b*Math.sin(ang)),y+L*(b*Math.cos(ang)+a*Math.sin(ang))]),
    c.shape==='polygon'?0:z-d,c.shape==='polygon'?D:z+d);
 }
 if(c.mask){
  const {w,h,coverage}=c.mask,bytes=atob(coverage),v=Uint8Array.from(bytes,t=>t.charCodeAt(0));
  const z0=z-c.span*L*.5,z1=z+c.span*L*.5;
  const inside=(a,b,d)=>{
   if(d<z0||d>z1)return false;
   const xx=clamp(a*w/W-.5,0,w-1),yy=clamp(b*h/H-.5,0,h-1),i=xx|0,j=yy|0,f=xx-i,g=yy-j;
   const n=j*w+i,u=i===w-1?0:1,t=j===h-1?0:w;
   return (1-g)*((1-f)*v[n]+f*v[n+u])+g*((1-f)*v[n+t]+f*v[n+t+u])>=127.5;
  };
  out.push({type:'mask',inside,z0,z1,box:[0,0,z0,W,H,z1]});
 }
 for(const [a,b,d,r] of c.extras)sphere(a*W,b*H,d*D,r*L);
 return out;
}
function geometry(c,p){
 if(c.shape==='sailboat')return embedDinghy(c,p,makeDinghy(c,p),geometry({...c,shape:'none',curve:p.water?true:c.curve},p));
 const {W,H,D,N}=p,objects=bodies(c,p),tag=new Float32Array(N),links=[],nodes=[],cut=[];
 let solids=0;
 for(const o of objects){
  const [x0,y0,z0,x1,y1,z1]=o.margin?o.box.map((a,i)=>a+(i<3?-o.margin:o.margin)):o.box;
  for(let z=Math.max(0,Math.floor(z0));z<Math.min(D,z1);z++)
   for(let y=Math.max(0,Math.floor(y0));y<Math.min(H,y1);y++)
    for(let x=Math.max(0,Math.floor(x0));x<Math.min(W,x1);x++){
     const n=x+W*(y+z*H);
     if(!tag[n]&&o.inside(x+.5,y+.5,z+.5)){tag[n]=-1;solids++}
    }
 }
 // Match the streaming stencil where an extruded body meets a paired
 // face. A diagonal link across the periodic seam can still hit the body.
 function face(i,n,bc){
  if(i>=0&&i<n)return i;
  if(bc==='periodic')return (i+n)%n;
  if(bc==='slip')return i<0?0:n-1;
  return -1;
 }
 function mapped(s,n,bc){
  if(s>=0&&s<=n)return s;
  if(bc==='periodic')return (s+n)%n;
  return s<0?-s:2*n-s;
 }
 // Sparse 20-float records exist only at fluid cells adjacent to a solid.
 if(solids)for(let z=0,n=0;z<D;z++)for(let y=0;y<H;y++)for(let x=0;x<W;x++,n++){
  if(tag[n]<0)continue;
  for(let i=1;i<19;i++){
   const [u,v,w]=C[i],a=x-u,b=face(y-v,H,c.ywall),d=face(z-w,D,c.zwall);
   if(a<0||a>=W||b<0||b>=H||d<0||d>=D||tag[a+W*(b+H*d)]!==-1)continue;
   let q=.5;
   if(c.curve&&c.id!=='step'){
    let left=0,right=1;
    for(let iter=0;iter<15;iter++){
     const s=(left+right)*.5;
     if(objects.some(o=>o.inside(x+.5-u*s,mapped(y+.5-v*s,H,c.ywall),mapped(z+.5-w*s,D,c.zwall))))right=s;else left=s;
    }
    q=.5*(left+right);
    if(q<.5){
     const j=face(y+v,H,c.ywall),k=face(z+w,D,c.zwall);
     if(x+u<0||x+u>=W||j<0||k<0||tag[x+u+W*(j+H*k)]<0)q=.5;
    }
   }
   if(tag[n]===0){
    nodes.push(n);tag[n]=nodes.length;for(let k=0;k<20;k++)cut.push(0);
   }
   const at=(tag[n]-1)*20+i;
   cut[at]=q;links.push([n,i,q]);
  }
 }
 return {tag,nodes,links,objects,solids,cut:new Float32Array(cut.length?cut:[0,0,0,0])};
}
function initialize(c,p,geo,T){
 const {N,W,H,D,L,U,acc}=p,a=new T(20*N),m=new T(4*N);
 for(let z=0,n=0;z<D;z++)for(let y=0;y<H;y++)for(let x=0;x<W;x++,n++){
  if(geo.tag[n]<0)continue;
  let u=0,v=0,w=0,d=0;
  if(c.id==='wake'){
   u=inlet(c,p,y);
   const dx=(x+.5-c.cx*W)/L,dy=(y+.5-c.cy*H)/L,dz=(z+.5-c.cz*D)/L;
   if(c.shape==='sphere'){
    // Potential flow about a sphere as an initial condition only.
    const r2=dx*dx+dy*dy+dz*dz,f=.0625*u/Math.pow(r2,1.5);
    u+=f*(1-3*dx*dx/r2);v=-3*f*dx*dy/r2;w=-3*f*dx*dz/r2;
   }else if(c.shape!=='none'&& !p.water){
    v=.02*U*Math.exp(-sq(dx-1.3)-sq(dy))*(1+.08*Math.cos(2*pi*(z+.5)/D));
   }
  }else if(c.id==='step'){
   const t=(y+.5)/H;u=x<4*L?inlet(c,p,y):6*U*(H-L)/H*t*(1-t);
  }else if(c.id==='tg'||c.id==='helix'){
   const A=2*pi*(x+.5)/W,B=2*pi*(y+.5)/H,F=2*pi*(z+.5)/D;
   if(c.id==='tg'){
    u=U*Math.sin(A)*Math.cos(B)*Math.cos(F);v=-U*Math.cos(A)*Math.sin(B)*Math.cos(F);
    d=3*U*U/16*(Math.cos(2*A)+Math.cos(2*B))*(Math.cos(2*F)+2);
   }else{
    const a=U*Math.cos(A+B+F)/Math.sqrt(2),b=U*Math.sin(A+B+F)/Math.sqrt(6);
    u=a+b;v=-a+b;w=-2*b;
   }
  }
  m[4*n]=u;m[4*n+1]=v;m[4*n+2]=w;m[4*n+3]=d;
  for(let i=0;i<19;i++){
   const e=C[i][0]*u+C[i][1]*v+C[i][2]*w;
   a[index(i,n,N)]=wt[i]*(d+(1+d)*(3*e+4.5*e*e-1.5*(u*u+v*v+w*w)+1.5*C[i][0]*acc));
  }
 }
 return {a,m};
}

// One scalar generator shared by the worker, WebGPU and the two WebGL2 passes.
// All substituted parameters are validated numbers or discrete method choices.
function kernel(c,p,geo,lang,pass=0){
 const {W,H,D,N,U,tau,L,acc}=p,js=lang==='js',wg=lang==='wg',gl=!js&&!wg;
 const f=n=>{if(!Number.isFinite(n))throw Error('Invalid kernel parameter');return Number.isInteger(n)?n+'.0':String(n)};
 const src=(i,n='n')=>{
  const b=i>>2,j=i&3;
  return js?'src[4*('+n+')+'+(b*4*N+j)+']':(wg?'src['+n+'+'+b*N+']':'read'+b+'('+n+')')+'.'+'xyzw'[j];
 };
 const tagAt=n=>js||wg?'tags['+n+']':'readTag('+n+')';
 const qval=i=>js?'cut[20*id+'+i+']':(wg?'cut[5*id+'+(i>>2)+']':'readQ(5*id+'+(i>>2)+')')+'.'+'xyzw'[i&3];
 const axes=['x','y','z'],off=dir=>'n'+dir.map((v,j)=>v?'+'+axes[j]+(v>0?'p':'m'):'').join('');
 const neigh=(i,sign=-1)=>off(C[i].map(v=>sign*v));
 const expr=(coeff,base)=>coeff.map((k,i)=>k?(k===1?'+':k===-1?'-':(k<0?'':'+')+f(k)+'*')+base+i:'').join('').replace(/^\+/,'')||'0.0';
 const dot=(v,vars)=>v.map((s,j)=>s?(s===1?'+':'-')+vars[j]:'').join('').replace(/^\+/,'')||'0.0';
 const vec=v=>(wg?'vec4<f32>(':'vec4(')+v.join(',')+')';
 function save(pdf,macro,force){
  let s='';const planes=[];
  for(let i=0;i<5;i++)planes.push([0,1,2,3].map(j=>pdf[4*i+j]??'0.0'));
  planes.push(macro,force);
  for(let i=0;i<planes.length;i++){
   if(i===6&&!geo.nodes.length)continue;
   const dest=i===6?'forces':i===5?'macro':'dst',offset=i<5?i*N:0;
   if(js)s+=planes[i].map((v,k)=>dest+'[4*n+'+(4*offset+k)+']='+v+';').join('')+'\n';
   else if(wg)s+=dest+'[n+'+offset+']='+vec(planes[i])+';\n';
   else if((i<4)===(pass===0))s+='res'+(i%4)+'='+vec(planes[i])+';\n';
  }
  return s;
 }
 const zeros=['0.0','0.0','0.0','0.0'],leave=js?'continue;':'return;';
 let s='float tag='+(js||wg?'tags[n]':'readTag(n)')+';\n';
 if(geo.solids)s+='if(tag<0.0){'+save([],zeros,zeros)+leave+'}\n';
 for(let j=0;j<3;j++){
  const a=axes[j],n=[W,H,D][j],k=[1,W,W*H][j];
  s+='int '+a+'m=-'+k+';int '+a+'p='+k+';if('+a+'==0){'+a+'m='+(n-1)*k+';}if('+a+'=='+(n-1)+'){'+a+'p=-'+(n-1)*k+';}\n';
 }
 const wind=c.id==='wake'||c.id==='step',mom=(j,base)=>expr(C.map(v=>v[j]),base);
 // First-order advective outlet for all populations at the rightmost nodes.
 if(wind){
  s+='if(x=='+(W-1)+'){\n';
  if(p.water)s+='float adv='+f(U)+';if(y<'+p.water.level+'){adv='+f(p.water.U||U)+';}\n';
  for(const i of dirs)s+='float b'+i+'='+(p.water?'(1.0-adv)':f(1-U))+'*'+src(i)+'+'+(p.water?'adv':f(U))+'*'+src(i,'n-1')+';\n';
  s+='float db='+dirs.map(i=>'b'+i).join('+')+';\n';
  s+=save(dirs.map(i=>'b'+i),[0,1,2].map(j=>'('+mom(j,'b')+')/(1.0+db)').concat('db'),zeros)+leave+'}\n';
 }
 for(const i of dirs)s+='float a'+i+'='+src(i,neigh(i))+';\n';
 s+='float fx=0.0;float fy=0.0;float fz=0.0;\n';
 if(geo.nodes.length){
  s+='if(tag>0.0){int id=int(tag)-1;\n';
  for(let i=1;i<19;i++){
   s+='{float q='+qval(i)+';if(q>0.0){float outpop='+src(opp[i])+';';
   if(c.curve){
    // Specularly extend both position and velocity index of the second
    // fluid donor when a short Bouzidi link lies beside a slip plane.
    s+='if(q<0.5){float donor='+src(opp[i],neigh(i,1))+';';
    const reflections=[];
    for(let j of [1,2])if((j===1?c.ywall:c.zwall)==='slip'&&C[i][j]){
     const q=C[i].slice(),test=axes[j]+'=='+(q[j]>0?([W,H,D][j]-1):0);
     q[j]*=-1;const reflected=opp[C.findIndex(v=>v.every((x,k)=>x===q[k]))];
     q[j]=0;s+='if('+test+'){donor='+src(reflected,off(q))+';}';reflections.push(test);
    }
    if(reflections.length===2)s+='if('+reflections.join('&&')+'){donor='+src(i)+';}';
    s+='a'+i+'=2.0*q*outpop+(1.0-2.0*q)*donor;}else{a'+i+'=(outpop+(2.0*q-1.0)*'+src(i)+')/(2.0*q);}';
   }
   else s+='a'+i+'=outpop;';
   // Ladd / Mei momentum exchange on the actual returned population.
   // Use gauge impulse on a split surface. The two reference
   // pressures must not generate a spurious waterline force.
   s+='float imp=a'+i+'+outpop+'+f(p.water?0:2*wt[i])+';';
   for(let j=0;j<3;j++)if(C[i][j])s+='f'+axes[j]+'=f'+axes[j]+(C[i][j]>0?'-':'+')+'imp;';
   s+='}}\n';
  }s+='}\n';
 }
 // Paired walls, specular slip or periodic wrap. At a moving lid both
 // diagonals get equal and opposite mass increments at every lid node.
 const walls=[c.id==='cavity'?'wall':'periodic',c.ywall,c.zwall];
 for(let j of [0,2,1]){
  if(walls[j]==='periodic')continue;
  for(let side of [1,-1]){
   const a=axes[j],test=a+'=='+(side===1?'0':([W,H,D][j]-1)),lid=j===1&&side===-1&&['couette','cavity'].includes(c.id);
   s+='if('+test+'){\n';
   if(lid)s+='float lidrho=1.0+'+dirs.map(i=>src(i)).join('+')+';\n';
   for(const i of dirs)if(C[i][j]===side){
    let val=src(opp[i]);
    if(walls[j]==='slip'){
     const ref=C[i].slice();ref[j]*=-1;
     const idx=C.findIndex(a=>a.every((v,k)=>v===ref[k]));
     val=src(idx,off(C[i].map((v,k)=>k===j?0:-v)));
    }
    if(lid&&C[i][0])val+='+'+f(6*wt[i]*C[i][0]*U)+'*lidrho';
    // A reflected source can itself be solid at a slip-face junction.
    if(walls[j]==='slip'&&geo.nodes.length){
     s+='{int id=int(tag)-1;if(tag<=0.0||'+qval(i)+'==0.0){a'+i+'='+val+';}}\n';
    }else s+='a'+i+'='+val+';\n';
   }s+='}\n';
  }
 }
 if(c.ywall!=='periodic'&&c.zwall!=='periodic'&&(c.ywall==='slip'||c.zwall==='slip')){
  for(let i=15;i<=18;i++)s+='if(y=='+(C[i][1]>0?0:H-1)+'&&z=='+(C[i][2]>0?0:D-1)+'){a'+i+'='+src(opp[i])+';}\n';
 }
 if(p.water)s+=interfaceCode(p,geo,src,qval,tagAt,f);
 // Hecht & Harting (2010) D3Q19 velocity inlet. Reconstruct normal momentum
 // from known populations and cancel both transverse momentum residuals.
 if(wind){
  s+='if(x==0){float ub='+f(U)+';';
  if(c.profile==='parabolic'){
   const base=p.water?p.water.level:c.id==='step'?L:0;
   s+='float eta=(float(y)+0.5-'+f(base)+')/'+f(H-base)+';ub=6.0*ub*eta*(1.0-eta);';
  }
  if(p.water)s+='if(y<'+p.water.level+'){ub='+f(p.water.U)+';}';
  s+='float ju=ub*(1.0+'+expr(C.map(v=>1-v[0]),'a')+')/(1.0-ub);\n';
  for(const i of dirs)if(C[i][0]===1)s+='a'+i+'=a'+opp[i]+'+'+f(6*wt[i])+'*ju;';
  s+='float jt=0.5*('+mom(1,'a')+');float jz=0.5*('+mom(2,'a')+');a7=a7-jt;a9=a9+jt;a11=a11-jz;a13=a13+jz;}\n';
 }
 s+='float dr='+dirs.map(i=>'a'+i).join('+')+';float rho=1.0+dr;float gx='+f(acc)+';float gy=0.0;float gz=0.0;\n';
 const samePhase=p.water?'&&((y<'+p.water.level+')==(touch.y<'+f(p.water.level-.5)+'))':'';
 s+='if(touch.w>0.0'+samePhase+'){float xx=float(x)-touch.x;float yy=float(y)-touch.y;float zz=float(z)-touch.z;float amp=exp(-(xx*xx+yy*yy+zz*zz)/touch.w);gx=gx+amp*kick.x;gy=amp*kick.y;gz=amp*kick.z;}\n';
 const vel=['u','v','w'],grav=['gx','gy','gz'];
 for(let j=0;j<3;j++)s+='float '+vel[j]+'=('+mom(j,'a')+')/rho+0.5*'+grav[j]+';\n';
 s+='float us=1.5*(u*u+v*v+w*w);float ug=3.0*(u*gx+v*gy+w*gz);\n';
 // Guo forcing in each relaxation eigenspace. h is free of conserved moments.
 for(const i of dirs){
  s+='float e'+i+'='+dot(C[i],vel)+';float eq'+i+'='+f(wt[i])+'*(dr+rho*(3.0*e'+i+'+4.5*e'+i+'*e'+i+'-us));\n';
  s+='float hs'+i+'='+f(.5*wt[i])+'*rho*((3.0+9.0*e'+i+')*('+dot(C[i],grav)+')-ug);float h'+i+'=a'+i+'-eq'+i+'+hs'+i+';\n';
 }
 // The thin water layer can amplify unresolved kinetic inlet modes
 // as tau approaches 1/2. Use the reconstructed density and prescribed
 // velocity, discarding non-hydrodynamic populations at the inlet.
 if(p.water&&wind)s+='if(x==0){'+save(dirs.map(i=>'eq'+i),['u','v','w','dr'],zeros)+leave+'}\n';
 const project=c.collision==='MRT'||c.collision==='REG';
 if(project||c.model==='smag'){
  for(let j=0;j<3;j++)for(let k=j;k<3;k++)s+='float p'+axes[j]+axes[k]+'='+expr(C.map(v=>v[j]*v[k]),'h')+';\n';
 }
 s+='float tau='+f(tau)+';';
 if(p.water)s+='if(y<'+p.water.level+'){tau='+f(p.water.tau)+';}';
 if(c.model==='smag'){
  s+='float mag=sqrt(2.0*(pxx*pxx+pyy*pyy+pzz*pzz+2.0*(pxy*pxy+pxz*pxz+pyz*pyz)));tau=0.5*(tau+sqrt(tau*tau+'+f(18*sq(c.smag))+'*mag/rho));';
 }
 s+='float keep=1.0-1.0/tau;\n';
 if(c.collision==='TRT')s+='float odd=1.0-1.0/(0.5+'+f(c.lambda)+'/(tau-0.5));\n';
 if(project)s+='float trace3=(pxx+pyy+pzz)/3.0;\n';
 const pdf=dirs.map(i=>{
  const even='(0.5*(h'+i+'+h'+opp[i]+'))',odd='(0.5*(h'+i+'-h'+opp[i]+'))';
  let rem='keep*h'+i;
  if(c.collision==='TRT')rem='keep*'+even+'+odd*'+odd;
  if(project){
   const [a,b,d]=C[i],k=4.5*wt[i];
   // Second-order Hermite stress, with trace and deviatoric parts separated.
   s+='float stress'+i+'='+f(k)+'*('+f(a*a)+'*pxx+'+f(b*b)+'*pyy+'+f(d*d)+'*pzz+'+f(2*a*b)+'*pxy+'+f(2*a*d)+'*pxz+'+f(2*b*d)+'*pyz-trace3);\n';
   if(c.collision==='REG')rem='keep*stress'+i;
   else{
    // Orthogonal MRT projectors: shear, bulk, remaining even, remaining odd.
    const bulk=f(k*(a*a+b*b+d*d-1))+'*trace3';
    rem='keep*stress'+i+'+(-0.3-keep)*('+bulk+')-0.4*('+even+'-stress'+i+')-0.2*'+odd;
   }
  }
  return 'eq'+i+'+hs'+i+'+'+rem;
 });
 s+=save(pdf,['u','v','w','dr'],['fx','fy','fz','0.0']);
 s=s.replace(/\+\-/g,'+ -').replace(/--/g,'- -');
 if(js)return s.replace(/\b(float|int) /g,'let ').replace(/float\(([xyz])\)/g,'$1').replace(/int\((tag|pairTag)\)/g,'$1').replace(/\b(sqrt|exp)\(/g,'Math.$1(');
 if(wg)return s.replace(/float (\w+)=/g,'var $1:f32=').replace(/int (\w+)=/g,'var $1:i32=').replace(/float\(/g,'f32(').replace(/int\(/g,'i32(');
 return s;
}
function cpuCode(c,p,geo){
 return 'function tick(src,dst,macro,forces,tags,cut,touch,kick){for(let z=0,n=0;z<'+p.D+';z++)for(let y=0;y<'+p.H+';y++)for(let x=0;x<'+p.W+';x++,n++){'+kernel(c,p,geo,'js')+'}}';
}
function sumCoeffs(p,geo,f){
 let x=0,y=0,z=0;
 for(const n of geo.nodes){
  const scale=wetNode(p,n)?p.water.ratio:1;
  x+=scale*f[4*n];y+=scale*f[4*n+1];z+=scale*f[4*n+2];
 }
 const g=2/(p.U*p.U*p.area);return [x*g,y*g,z*g];
}

// All transport backends return the same four macro fields (u,v,w,ρ−1) and
// momentum exchange. Each readback covers one adjustable batch of steps.
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const CPU_MAX=180000,GPU_MAX=1200000;
const xyz=(a,k)=>({x:a[k],y:a[k+1],z:a[k+2],w:a[k+3]});
class Scalar{
 constructor(c,p,g,start){
  this.name='CPU · f64';this.tick=Function('return '+cpuCode(c,p,g))();this.a=start.a;this.b=new Float64Array(this.a.length);
  this.m=start.m;this.f=new Float64Array(4*p.N);this.g=g;
 }
 async step(n,t){
  const touch=xyz(t,0),kick=xyz(t,4);
  while(n-->0&&!this.closed){
   this.tick(this.a,this.b,this.m,this.f,this.g.tag,this.g.cut,touch,kick);
   const temp=this.a;this.a=this.b;this.b=temp;await wait(0);
  }
 }
 destroy(){this.closed=true}
}
class Thread{
 constructor(c,p,g,start){
  const script=cpuCode(c,p,g)+`
  let a,b,m,f,tags,cut;
  onmessage=e=>{
   const data=e.data;
   if(data.a){
    a=data.a;tags=data.tags;cut=data.cut;b=new Float64Array(a.length);
    m=new Float64Array(${4*p.N});f=new Float64Array(m.length);
    postMessage(null);return
   }
   for(let j=0;j<data.n;j++){
    tick(a,b,m,f,tags,cut,data.touch,data.kick);const s=a;a=b;b=s;
   }
   const field=m.slice(),force=${g.nodes.length?'f.slice()':'new Float64Array(0)'};
   postMessage({field,force},[field.buffer,force.buffer]);
  }`;
  const url=URL.createObjectURL(new Blob([script],{type:'text/javascript'}));this.worker=new Worker(url);URL.revokeObjectURL(url);
  this.name='CPU · f64';this.m=start.m;this.f=new Float64Array(4*p.N);
  this.ready=this.send({a:start.a,tags:g.tag,cut:g.cut});
 }
 send(msg){
  return new Promise((resolve,reject)=>{
   this.abort=()=>reject(Error('Worker stopped'));
   this.worker.onmessage=e=>{this.abort=null;resolve(e.data)};
   this.worker.onerror=e=>{e.preventDefault();reject(Error(e.message||'Worker unavailable'))};
   this.worker.postMessage(msg);
  });
 }
 async step(n,t){const v=await this.send({n,touch:xyz(t,0),kick:xyz(t,4)});this.m=v.field;this.f=v.force}
 destroy(){this.abort?.();this.worker.terminate()}
}
function wgSource(c,p,g){
 return `struct InputForces { pos: vec4<f32>, acc: vec4<f32> }
 @group(0) @binding(0) var<storage,read> src: array<vec4<f32>>;
 @group(0) @binding(1) var<storage,read_write> dst: array<vec4<f32>>;
 @group(0) @binding(2) var<storage,read> tags: array<f32>;
 @group(0) @binding(3) var<storage,read> cut: array<vec4<f32>>;
 @group(0) @binding(4) var<storage,read_write> fields: array<vec4<f32>>;
 @group(0) @binding(5) var<storage,read_write> forces: array<vec4<f32>>;
 @group(0) @binding(6) var<uniform> params3: InputForces;
 @compute @workgroup_size(8,4,4)
 fn main(@builtin(global_invocation_id) loc:vec3<u32>){
 let x=i32(loc.x);let y=i32(loc.y);let z=i32(loc.z);
 if(x>=${p.W}||y>=${p.H}||z>=${p.D}){return;}
 let n=x+${p.W}*(y+${p.H}*z);
 let touch=params3.pos;let kick=params3.acc;
 ${kernel(c,p,g,'wg').replaceAll('macro[','fields[')}
 }`;
}
class Compute{
 static async create(c,p,g,start){
  if(!navigator.gpu)throw Error('No WebGPU context');
  const a=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});
  if(!a)throw Error('No WebGPU adapter');
  const e=new Compute();e.device=await a.requestDevice();e.name='WebGPU · f32';
  try{await e.build(c,p,g,start);return e}catch(err){e.destroy();throw err}
 }
 async build(c,p,g,start){
  const d=this.device,N=p.N,B=GPUBufferUsage;
  d.lost.then(info=>{if(info.reason!=='destroyed')this.error=info.message||'WebGPU device lost'});
  d.onuncapturederror=e=>{this.error=e.error.message};
  d.pushErrorScope('validation');
  const module=d.createShaderModule({code:wgSource(c,p,g)});
  if(module.getCompilationInfo){
   const errors=(await module.getCompilationInfo()).messages.filter(m=>m.type==='error');
   if(errors.length)throw Error(errors[0].lineNum+' '+errors[0].message);
  }
  const layout=d.createBindGroupLayout({entries:['read-only-storage','storage','read-only-storage','read-only-storage','storage','storage','uniform'].map((type,binding)=>({binding,visibility:GPUShaderStage.COMPUTE,buffer:{type}}))});
  this.pipeline=await d.createComputePipelineAsync({layout:d.createPipelineLayout({bindGroupLayouts:[layout]}),compute:{module,entryPoint:'main'}});
  const buf=(size,usage,data)=>{
   const b=d.createBuffer({size,usage,mappedAtCreation:!!data});if(data){new Float32Array(b.getMappedRange()).set(data);b.unmap()}return b;
  };
  const states=[buf(80*N,B.STORAGE,start.a),buf(80*N,B.STORAGE)],tags=buf(4*N,B.STORAGE,g.tag),cut=buf(g.cut.byteLength,B.STORAGE,g.cut);
  this.hasForce=!!g.nodes.length;this.bytes=16*N;
  this.field=buf(this.bytes,B.STORAGE|B.COPY_SRC);this.force=buf(this.hasForce?this.bytes:16,B.STORAGE|B.COPY_SRC);
  this.ctrl=buf(32,B.UNIFORM|B.COPY_DST);this.read=buf(this.bytes*(this.hasForce?2:1),B.COPY_DST|B.MAP_READ);
  this.groups=[0,1].map(i=>d.createBindGroup({layout,entries:[states[i],states[1-i],tags,cut,this.field,this.force,this.ctrl].map((buffer,binding)=>({binding,resource:{buffer}}))}));
  this.work=[Math.ceil(p.W/8),Math.ceil(p.H/4),Math.ceil(p.D/4)];
  this.ping=0;this.m=start.m;this.f=new Float32Array(N*4);
  const error=await d.popErrorScope();if(error)throw Error(error.message);
 }
 async step(count,t){
  if(this.error)throw Error(this.error);
  const d=this.device,enc=d.createCommandEncoder();
  d.queue.writeBuffer(this.ctrl,0,new Float32Array(t));
  const pass=enc.beginComputePass();pass.setPipeline(this.pipeline);
  for(let k=0;k<count;k++){pass.setBindGroup(0,this.groups[this.ping]);pass.dispatchWorkgroups(...this.work);this.ping^=1}
  pass.end();
  enc.copyBufferToBuffer(this.field,0,this.read,0,this.bytes);
  if(this.hasForce)enc.copyBufferToBuffer(this.force,0,this.read,this.bytes,this.bytes);
  d.queue.submit([enc.finish()]);await this.read.mapAsync(GPUMapMode.READ);
  const r=this.read.getMappedRange();this.m.set(new Float32Array(r,0,this.bytes/4));
  if(this.hasForce)this.f.set(new Float32Array(r,this.bytes,this.bytes/4));this.read.unmap();
 }
 destroy(){this.device.destroy()}
}
// WebGL2 has only four guaranteed color targets. Both passes pull the same
// old state. Pass A writes PDFs 0–15, pass B writes 16–18 and diagnostics.
const atlas=1024;
function glSource(c,p,g,pass){
 return `#version 300 es
 precision highp float;precision highp int;precision highp sampler2D;
 uniform vec4 touch,kick;
 ivec2 uv(int i){return ivec2(i%1024,i/1024);}
 ${[0,1,2,3,4].map(i=>'uniform sampler2D t'+i+';vec4 read'+i+'(int k){return texelFetch(t'+i+',uv(k),0);}').join('\n')}
 uniform sampler2D t5,t6;
 float readTag(int k){return texelFetch(t5,uv(k),0).x;}
 vec4 readQ(int k){return texelFetch(t6,uv(k),0);}
 ${Array.from({length:pass?(g.nodes.length?3:2):4},(_,i)=>'layout(location='+i+') out vec4 res'+i+';').join('\n')}
 void main(){
 int n=int(gl_FragCoord.x)+1024*int(gl_FragCoord.y);if(n>=${p.N})discard;
 int x=n%${p.W};int y=(n/${p.W})%${p.H};int z=n/${p.W*p.H};
 ${kernel(c,p,g,'gl',pass)}
 }`;
}
const triangle='#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}';
class Fragment{
 constructor(c,p,g,start){
  this.name='WebGL2 · f32';
  this.gl=document.createElement('canvas').getContext('webgl2',{depth:false,antialias:false});
  if(!this.gl||!this.gl.getExtension('EXT_color_buffer_float'))throw Error('No WebGL2 float color targets');
  try{this.build(c,p,g,start)}catch(e){this.destroy();throw e}
 }
 build(c,p,g,start){
  const gl=this.gl,H=Math.ceil(p.N/atlas),size=H*atlas;
  this.H=H;this.N=p.N;this.ping=0;this.hasForce=!!g.nodes.length;
  const shader=(type,code)=>{
   const sh=gl.createShader(type);gl.shaderSource(sh,code);gl.compileShader(sh);
   if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh;
  };
  this.programs=[0,1].map(i=>{
   const pr=gl.createProgram(),v=shader(gl.VERTEX_SHADER,triangle),f=shader(gl.FRAGMENT_SHADER,glSource(c,p,g,i));
   gl.attachShader(pr,v);gl.attachShader(pr,f);gl.linkProgram(pr);gl.deleteShader(v);gl.deleteShader(f);
   if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));
   gl.useProgram(pr);for(let k=0;k<7;k++)gl.uniform1i(gl.getUniformLocation(pr,'t'+k),k);
   return {pr,touch:gl.getUniformLocation(pr,'touch'),kick:gl.getUniformLocation(pr,'kick')};
  });
  function tex(data,channels=4,rows=H){
   const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
   if(data&&data.length!==rows*atlas*channels){let tmp=new Float32Array(rows*atlas*channels);tmp.set(data);data=tmp}
   gl.texImage2D(gl.TEXTURE_2D,0,channels===4?gl.RGBA32F:gl.R32F,atlas,rows,0,channels===4?gl.RGBA:gl.RED,gl.FLOAT,data);return t;
  }
  function fbo(list){
   const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
   gl.drawBuffers(list.map((t,i)=>{const slot=gl.COLOR_ATTACHMENT0+i;gl.framebufferTexture2D(gl.FRAMEBUFFER,slot,gl.TEXTURE_2D,t,0);return slot}));
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('WebGL2 framebuffer incomplete');return fb;
  }
  const field=tex(null),force=this.hasForce?tex(null):null;
  this.states=[0,1].map(j=>[0,1,2,3,4].map(i=>tex(j?null:start.a.subarray(4*p.N*i,4*p.N*(i+1)))));
  this.targets=this.states.map(s=>[fbo(s.slice(0,4)),fbo(force?[s[4],field,force]:[s[4],field])]);
  gl.activeTexture(gl.TEXTURE5);tex(g.tag,1);gl.activeTexture(gl.TEXTURE6);tex(g.cut,4,Math.ceil(g.cut.length/(4*atlas)));
  this.m=new Float32Array(4*size);this.m.set(start.m);this.f=new Float32Array(4*size);
  gl.viewport(0,0,atlas,H);gl.disable(gl.BLEND);gl.disable(gl.DITHER);
  if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL2 texture allocation error');
 }
 async step(count,t){
  const gl=this.gl;
  for(let k=0;k<count;k++){
   for(let j=0;j<5;j++){gl.activeTexture(gl.TEXTURE0+j);gl.bindTexture(gl.TEXTURE_2D,this.states[this.ping][j])}
   for(let j=0;j<2;j++){
    const {pr,touch,kick}=this.programs[j];gl.useProgram(pr);
    if(!k){gl.uniform4f(touch,...t.slice(0,4));gl.uniform4f(kick,...t.slice(4))}
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.targets[1-this.ping][j]);gl.drawArrays(gl.TRIANGLES,0,3);
   }
   this.ping^=1;
  }
  const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();
  let status;do{await wait(1);if(this.closed)return;status=gl.clientWaitSync(fence,0,0)}while(status===gl.TIMEOUT_EXPIRED);
  gl.deleteSync(fence);if(status===gl.WAIT_FAILED||gl.isContextLost())throw Error('WebGL2 context lost');
  gl.readBuffer(gl.COLOR_ATTACHMENT1);gl.readPixels(0,0,atlas,this.H,gl.RGBA,gl.FLOAT,this.m);
  if(this.hasForce){gl.readBuffer(gl.COLOR_ATTACHMENT2);gl.readPixels(0,0,atlas,this.H,gl.RGBA,gl.FLOAT,this.f)}
  if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL2 readback failed');
 }
 destroy(){this.closed=true;this.gl.getExtension('WEBGL_lose_context')?.loseContext()}
}

const dragRef=[[5,4.065],[20,2.035],[50,1.445],[100,1.350],[200,1.345],[500,1.379],[800,1.391]];
const stRef=[[50,.123],[100,.164],[200,.197]];
const move=(a,b,f)=>[a[0]+b[0]*f,a[1]+b[1]*f,a[2]+b[2]*f];
function insideSolid(r,x,y,z){
 const p=r.p;
 if(x<0||x>=p.W||y<0||y>=p.H||z<0||z>=p.D)return true;
 return r.g.tag[(x|0)+p.W*((y|0)+p.H*(z|0))]<0;
}
// Resolve the impulse and its lever arm for each phase in the SAME
// reference units (air density, wind speed and hull length). A node's
// wall force is collinear with each link, so r x F is independent of q.
function boatLoads(r,cd,cz){
 if(r.c.shape!=='sailboat')return {};
 const {p,g,c,engine}=r,[x0,designY,z0]=g.objects[0].base,[a,,b]=boatAxes(c).aft,f=engine.f;
 const y0=p.water?.level??designY,air=[0,0,0,0],wet=[0,0,0,0];
 if(cd!==null)for(const n of g.nodes){
  const i=n*4,x=n%p.W+.5-x0,y=(n/p.W|0)%p.H+.5-y0,z=(n/(p.W*p.H)|0)+.5-z0;
  const q=wetNode(p,n)?wet:air;
  q[0]+=f[i];q[1]+=f[i+1];q[2]+=f[i+2];
  q[3]+=a*(y*f[i+2]-z*f[i+1])+b*(x*f[i+1]-y*f[i]);
 }
 const factor=2/(p.U*p.U*p.area),R=p.water?.ratio??1;
 const out=cd===null?{cDrive:null,cPort:null,cHeel:null}:
  {cDrive:-a*cd-b*cz,cPort:-b*cd+a*cz,cHeel:factor*(air[3]+R*wet[3])/p.L};
 if(p.water)for(const [key,q,scale] of [['Air',air,factor],['Water',wet,R*factor]]){
  const [x,y,z,h]=q;
  for(const [name,v] of Object.entries({cd:x,cl:y,cz:z,cDrive:-a*x-b*z,cPort:-b*x+a*z,cHeel:h/p.L})){
   out[name+key]=cd===null?null:scale*v;
  }
 }
 return out;
}
