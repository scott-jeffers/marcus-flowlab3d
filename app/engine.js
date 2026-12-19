// FlowLab 3D solver core, taken unchanged from Marcus Quigley's FlowLab-3D_advanced5_sail.html:
// dinghy geometry, air-water interface, D3Q19 kernel generator, WebGPU / WebGL2 / CPU engines.
'use strict';
// LASER.dxf (R14, drawing units assumed metres). X from the transom,
// moulded half-beam and 21 keel-to-sheer heights at equal beam fractions.
// Stations x = 0.1488 + 0.25 j, j = 0..15, from the two Stations body
// plans. Added end and forefoot rows from plan/profile edges. The 0.02
// gunwale overhang is restored separately. Heights above the DXF baseline.
const laserSections=[
 [0.0,0.436984,0.084294,0.084231,0.084207,0.084263,0.084443,0.084799,0.085393,0.086301,0.087625,0.089505,0.092147,0.095897,0.101225,0.108742,0.119315,0.134076,0.15409,0.179496,0.20958,0.243187,0.278696],
 [0.1488,0.467178,0.075283,0.075216,0.075191,0.07525,0.07544,0.075817,0.076444,0.077405,0.078804,0.080791,0.083584,0.087548,0.09318,0.101126,0.112302,0.127905,0.149061,0.175918,0.207718,0.243243,0.280777],
 [0.3988,0.516088,0.06053,0.060576,0.060666,0.060848,0.061172,0.061696,0.06249,0.06364,0.06526,0.067507,0.070612,0.074951,0.081029,0.089504,0.101311,0.1177,0.139978,0.168679,0.203265,0.242442,0.284168],
 [0.6488,0.560133,0.046818,0.047002,0.047232,0.047559,0.048034,0.04872,0.049689,0.05103,0.052862,0.055346,0.058721,0.06337,0.069807,0.078706,0.09103,0.108093,0.131379,0.161772,0.198946,0.241563,0.287267],
 [0.8988,0.595932,0.034877,0.035239,0.035649,0.036157,0.036815,0.037687,0.038845,0.040381,0.042412,0.045102,0.048689,0.053555,0.060221,0.069381,0.082034,0.099577,0.123673,0.155517,0.194965,0.240632,0.289875],
 [1.1488,0.621592,0.025039,0.025627,0.026261,0.026991,0.02787,0.028958,0.030328,0.032068,0.034294,0.037166,0.040916,0.045918,0.052694,0.061955,0.074742,0.092541,0.117202,0.150198,0.191532,0.239753,0.29197],
 [1.3988,0.63646,0.017124,0.017981,0.018884,0.01988,0.021019,0.022362,0.023977,0.025952,0.028396,0.031466,0.035385,0.040511,0.047363,0.056659,0.069468,0.087347,0.112308,0.146096,0.188871,0.239143,0.293802],
 [1.6488,0.640052,0.010865,0.012038,0.013255,0.014564,0.016013,0.017659,0.019573,0.021836,0.024558,0.027885,0.032039,0.037363,0.044364,0.053757,0.066612,0.084511,0.109556,0.143737,0.187431,0.23918,0.295686],
 [1.8988,0.632938,0.005867,0.007401,0.008979,0.010649,0.012458,0.014465,0.016737,0.019358,0.022433,0.026109,0.030603,0.036248,0.043533,0.053157,0.066163,0.084092,0.109044,0.143222,0.187312,0.240003,0.297876],
 [2.1488,0.615231,0.0022,0.004105,0.006057,0.008101,0.010291,0.012684,0.01535,0.018371,0.02186,0.025964,0.030899,0.036996,0.044728,0.054776,0.068139,0.086276,0.111206,0.145223,0.189221,0.242074,0.300358],
 [2.3988,0.58636,0.000237,0.00246,0.004731,0.007104,0.009634,0.012382,0.015426,0.018855,0.022786,0.027374,0.03285,0.03955,0.04795,0.058716,0.072804,0.091578,0.116912,0.150942,0.194386,0.246144,0.302978],
 [2.6488,0.545818,0.000444,0.002854,0.005309,0.007881,0.010641,0.013661,0.017022,0.020832,0.025226,0.030391,0.036585,0.044176,0.053655,0.065687,0.081187,0.10139,0.127915,0.16224,0.204383,0.253071,0.30557],
 [2.8988,0.493057,0.002949,0.005355,0.007823,0.010445,0.01331,0.016509,0.020152,0.024378,0.029367,0.035357,0.042675,0.05172,0.063001,0.07716,0.095002,0.117488,0.145667,0.179777,0.219159,0.262551,0.30811],
 [3.1488,0.426977,0.0074,0.00969,0.01208,0.014696,0.017662,0.021112,0.02521,0.030157,0.036209,0.043698,0.052986,0.064468,0.078581,0.095785,0.116548,0.141274,0.169937,0.201979,0.236702,0.273329,0.310906],
 [3.3988,0.347465,0.013216,0.015617,0.018182,0.021122,0.024653,0.029004,0.034427,0.041231,0.049786,0.060377,0.073234,0.088524,0.106316,0.126581,0.149187,0.173798,0.200011,0.227477,0.255883,0.284905,0.31437],
 [3.6488,0.253362,0.020606,0.027151,0.031957,0.0373,0.043943,0.052144,0.06234,0.074438,0.088321,0.103793,0.120522,0.138149,0.156587,0.175736,0.19538,0.215387,0.235684,0.256194,0.276887,0.297801,0.318983],
 [3.76,0.207584,0.028991,0.034457,0.040003,0.047249,0.05678,0.068015,0.080556,0.094244,0.108953,0.124545,0.140834,0.157626,0.17488,0.192532,0.210446,0.228556,0.24686,0.265328,0.283913,0.302604,0.321394],
 [3.82,0.181986,0.056255,0.06077,0.066237,0.073831,0.084005,0.095818,0.108503,0.121881,0.135833,0.150256,0.165052,0.180121,0.195447,0.210991,0.226661,0.242434,0.258338,0.274369,0.290477,0.306627,0.322786],
 [3.86,0.164459,0.083484,0.087274,0.09245,0.099889,0.109955,0.12155,0.133739,0.146341,0.159246,0.172376,0.185683,0.199126,0.212702,0.226386,0.240118,0.253895,0.267763,0.281733,0.295755,0.309782,0.323767],
 [3.8988,0.147331,0.113566,0.116657,0.121417,0.128462,0.138069,0.149065,0.16042,0.171957,0.183576,0.195224,0.206892,0.218584,0.23031,0.242055,0.253787,0.265518,0.277306,0.289172,0.301068,0.312941,0.324736],
 [3.97,0.115178,0.173462,0.175704,0.179156,0.184265,0.191234,0.199209,0.207445,0.215813,0.22424,0.232688,0.241151,0.249632,0.258137,0.266655,0.275164,0.283672,0.292223,0.300829,0.309457,0.318069,0.326624],
 [4.04,0.082853,0.235066,0.236436,0.238546,0.241667,0.245925,0.250798,0.25583,0.260942,0.266091,0.271253,0.276424,0.281605,0.286801,0.292006,0.297205,0.302403,0.307627,0.312886,0.318158,0.323419,0.328646],
 [4.09,0.058858,0.278695,0.279451,0.280615,0.282337,0.284687,0.287376,0.290152,0.292973,0.295815,0.298663,0.301516,0.304375,0.307243,0.310115,0.312983,0.315852,0.318734,0.321636,0.324545,0.327448,0.330332],
 [4.123,0.040824,0.279335,0.280062,0.281182,0.282838,0.285098,0.287684,0.290355,0.293068,0.295801,0.29854,0.301284,0.304034,0.306792,0.309554,0.312314,0.315072,0.317845,0.320636,0.323434,0.326226,0.329],
 [4.144,0.017122,0.282643,0.283322,0.284367,0.285913,0.288023,0.290436,0.292929,0.295462,0.298012,0.300569,0.303131,0.305697,0.308271,0.31085,0.313425,0.316,0.318588,0.321193,0.323804,0.326411,0.329],
 [4.15133,0.0,0.296,0.29795,0.2999,0.30185,0.3038,0.30575,0.3077,0.30965,0.3116,0.31355,0.3155,0.31745,0.3194,0.32135,0.3233,0.32525,0.3272,0.32915,0.3311,0.33305,0.335],
];

// Laser-like dinghy. Axes in the model are aft from bow, up from keel
// baseline and across the boat. h = 0.100 m is the DXF design waterline.
// All dimensions except angles and ratios are given in units of hull length.
const hullLOA=4.15133;
const boatDefaults={
 heading:40,heel:0,autoTack:true,rake:3,mastStep:.33,mastHeight:1.36,
 beamScale:1,depthScale:1,bowScale:1,sternScale:1,rocker:1,
 mainOn:true,mainTrim:18,mainDraft:.11,mainPeak:.41,mainTwist:11,mainFoot:.625,mainRoach:.08,
 jibOn:true,jibTrim:12,jibDraft:.095,jibPeak:.36,jibTwist:9,jibFoot:.30,jibHoist:.74
};
const boatLimits={
 heading:[-180,180],heel:[-35,35],rake:[-4,12],mastStep:[.22,.45],mastHeight:[.9,1.65],
 beamScale:[.65,1.45],depthScale:[.65,1.45],bowScale:[.65,1.4],sternScale:[.55,1.35],rocker:[.5,1.55],
 mainTrim:[-90,90],mainDraft:[0,.24],mainPeak:[.2,.7],mainTwist:[-30,45],mainFoot:[.34,.78],mainRoach:[-.08,.2],
 jibTrim:[-90,90],jibDraft:[0,.24],jibPeak:[.2,.7],jibTwist:[-30,45],jibFoot:[.15,.46],jibHoist:[.45,.94]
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
 const a=laserSections[i],b=laserSections[i+1],dx=b[0]-a[0],d=(b[j]-a[j])/dx;
 function slope(k){
  const p=laserSections[k-1],q=laserSections[k],r=laserSections[k+1];
  if(!p||!r)return d;
  const l=(q[j]-p[j])/(q[0]-p[0]),m=(r[j]-q[j])/(r[0]-q[0]);
  return l*m<=0?0:2*l*m/(l+m);
 }
 const f=1-t;
 return (1+2*t)*f*f*a[j]+(1+2*f)*t*t*b[j]+dx*t*f*(f*slope(i)-t*slope(i+1));
}
const boatColors={
 hull:[211,230,241],rail:[37,190,182],lip:[28,72,100],deck:[222,236,242],
 metal:[143,165,182],boom:[76,100,123],
 main:[248,244,220],jib:[188,229,242],amber:[255,151,61],jade:[34,193,187],
 luff:[82,113,132],stripe:[41,77,105]
};
function makeDinghy(c,p){
 const {L,W,H,D}=p,{aft,up,beam,side}=boatAxes(c),base=[c.cx*W,p.water?p.water.level-c.sink*L:c.cy*H,c.cz*D];
 // Break exact lattice coincidences with a deterministic sub-cell
 // shift in lattice coordinates, shared by the renderer and intersection test.
 const projectLocal=(u,h,b)=>[0,1,2].map(j=>base[j]+L*((u-.5)*aft[j]+(h-.1/hullLOA)*up[j]+b*beam[j])+[.0000031,.0000057,.0000093][j]);
 const surfaces=[],box=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity],areas=[0,0,0,0,0];
 const surface=(part,rows,color,flip=false,tone=null)=>{
  for(const row of rows)for(const q of row)for(let j=0;j<3;j++){
   box[j]=Math.min(q[j],box[j]);box[j+3]=Math.max(q[j],box[j+3]);
  }
  surfaces.push({part,rows,color,flip,tone});
 };
 // Sample transverse sections from the lines plan. The deck crown and
 // inset cockpit are simple design choices, not measured DXF offsets.
 const bottom=[],deck=[],left=[],right=[],aftEnd=[],bowEnd=[];
 const deckX=[],deckTone=[],lines=[];
 let widest=0;
 const last=laserSections.length-1;
 for(let i=0;i<last;i++){
  const count=i<16?5:3;
  for(let k=0;k<count+(i===last-1?1:0);k++){
   const t=k/count,x=laserSections[i][0]*(1-t)+laserSections[i+1][0]*t,u=1-x/hullLOA;
   const offset=j=>stationOffset(i,t,j);
   const scale=c.beamScale*(1+(c.bowScale-1)*sq(Math.max(0,1-u/.48))+(c.sternScale-1)*sq(Math.max(0,(u-.58)/.42)));
   const half=Math.max(0,offset(1))*scale,rail=half+Math.min(.02*scale,half*.46),keel=offset(2),lip=offset(22);
   widest=Math.max(widest,rail);
   const shape=j=>offset(2+j)+(c.rocker-1)*Math.min(keel,.85*(lip-keel))*sq(1-j/20);
   const lower=[],upper=[],tone=[],d=1/hullLOA,depth=c.depthScale*d;
   const point=(h,b)=>projectLocal(u,h*depth,b*d);
   const wellU=Math.pow(Math.abs((u-.628)/.185),8);
   for(let j=-20;j<=20;j++){
    const v=j/20;
    lower.push(point(shape(Math.abs(j)),v*half));
    const zone=wellU+Math.pow(Math.abs(v/.49),8);
    const recess=.128*clamp((1.7-zone)/1.45,0,1);
    tone.push(1-.55*recess/.128);
    const crown=.022*(1-v*v)*Math.min(1,half/.055);
    upper.push(point(lip+.020+crown-recess,v*rail));
   }
   bottom.push(lower);deck.push(upper);deckX.push(u);deckTone.push(tone);
   for(const sign of [-1,1]){
    const col=sign<0?0:40;
    (sign<0?left:right).push([lower[col],point(lip+.004,sign*rail),point(lip+.014,sign*rail),upper[col]]);
   }
   if(i===0&&k===0||i===last-1&&k===count){
    const row=i===0?aftEnd:bowEnd;
    for(let j=0;j<41;j++){
     const v=j/20-1;
     row.push([lower[j],point(lip+.004,v*rail),point(lip+.014,v*rail),upper[j]]);
    }
   }
  }
 }
 surface(0,bottom,(i,j)=>j===0||j===39?'lip':'hull',true);
 surface(0,deck,()=>'deck',false,deckTone);
 for(const panel of [left,right,aftEnd,bowEnd])surface(0,panel,(i,j)=>['lip','rail','deck'][j],panel===right||panel===aftEnd);
 function fitting(u,j){
  const k=deckX.reduce((m,x,i)=>Math.abs(x-u)<Math.abs(deckX[m]-u)?i:m,0);
  return deck[k][j];
 }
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
 const footY=.078*c.depthScale,mainTack=footY+.125,top=footY+c.mastHeight;
 const mast=h=>c.mastStep+Math.tan(radBoat(c.rake))*(h-footY);
 spar(1,projectLocal(mast(footY-.024),footY-.024,0),projectLocal(mast(top+.017),top+.017,0),.0075*L,'metal');
 // At each height, generate the in-plane chord and rotate its two
 // parabolic camber segments around the luff. Draft is a chord fraction.
 function cloth(main){
  const key=main?'main':'jib',part=main?3:4,h0=main?mainTack:footY+.034;
  const h1=main?top:footY+c.jibHoist*c.mastHeight,peak=c[key+'Peak'],rows=[];
  const Hs=36,Ns=28;
  for(let j=0;j<=Hs;j++){
   const v=j/Hs,h=h0+(h1-h0)*v;
   const start=main?mast(h)+.006:.047*(1-v)+(mast(h1)-.006)*v;
   const chord=c[key+'Foot']*((1-v)+(main ? .042*v+4*c.mainRoach*v*(1-v) : 0));
   const a=radBoat(c[key+'Trim']+v*c[key+'Twist']),cs=Math.cos(a),sn=Math.sin(a);
   const row=[];
   for(let i=0;i<=Ns;i++){
    const u=i/Ns,draft=c[key+'Draft']*(1-.35*v)*(1-sq((u-peak)/(u<peak?peak:1-peak)));
    row.push(projectLocal(start+chord*(u*cs-draft*sn),h,side*chord*(u*sn+draft*cs)));
   }
   rows.push(row);
  }
  surface(part,rows,(j,i)=>{
   if(i===0)return 'luff';
   if(i===Ns-1||j===0||j===25)return 'stripe';
   if(j===26||j===27||j===28||i===1)return main?'amber':'jade';
   return main?'main':'jib';
  });
  if(main){
   const end=rows[0][Ns],start=projectLocal(mast(mainTack),mainTack,0);
   spar(2,start,end,.0062*L,'boom');
   lines.push([start.map((x,i)=>.71*x+.29*end[i]),fitting(c.mastStep,20)],[end,fitting(.925,20)]);
  }else{
   lines.push([rows[0][0],fitting(.047,20)],[rows[0][Ns],fitting(.47,20+side*15)]);
  }
 }
 if(c.mainOn)cloth(true);
 if(c.jibOn)cloth(false);
 const hullBottom=bottom.reduce((low,row)=>row.reduce((y,q)=>Math.min(y,q[1]),low),Infinity);
 const outside=box.some((v,i)=>i<3?v<1:v>[W,H,D][i-3]-1);
 const o={type:'dinghy',surfaces,box,areas,base,lines,outside,hullBottom,beam:2*widest/hullLOA};
 forEachFacet(o,(A,B,C,k)=>{
  if(k>=3)areas[k]+=.5*Math.hypot(...boatCross(boatSub(B,A),boatSub(C,A)))/(L*L);
 });
 return o;
}
// Mesh diagonal is shared by rasterization and the kinetic boundary.
function forEachFacet(boat,visit){
 for(const {part,rows,flip} of boat.surfaces){
  for(let i=0;i<rows.length-1;i++)for(let j=0;j<rows[0].length-1;j++){
   const a=rows[i][j],b=rows[i][j+1],c=rows[i+1][j],d=rows[i+1][j+1];
   visit(a,c,b,part,flip);visit(b,c,d,part,flip);
  }
 }
}

// Intersect each facet with the 9 families of parallel D3Q19 links.
// Project along e onto the integer lattice of rays perpendicular to axis k.
// A ray crossing between two FLUID nodes is stored twice, once per pull.
// This keeps both faces of a sail impermeable without borrowing a cell of
// thickness. Multiple crossings on one link use the nearest from each end.
function embedDinghy(c,p,o,g){
 const {W,H,D}=p,{tag}=g,hits=new Map(),closed=[new Map(),new Map(),new Map()];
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
 forEachFacet(o,(P,Q,S,part)=>{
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
    // Only watertight pieces have an interior. Union the three solids
    // independently to handle the mast foot and gooseneck overlaps.
    if(i===1&&part<3&&a>=0&&a<H&&b>=0&&b<D){
     const base=W*(a+H*b),m=closed[part];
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
const shapes={sphere:'Sphere',cylinder:'Circular cylinder',wing:'NACA wing',wingtip:'Rounded wingtip',winglet:'Blended winglet',elliptic:'Elliptical wing',pod:'Teardrop pod',sailboat:'Sailboat · Laser-style',plate:'Flat plate',polygon:'Polygonal prism',box:'Cube',array:'Cylinder array',none:'Empty tunnel'};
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
