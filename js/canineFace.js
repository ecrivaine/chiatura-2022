// A closed muzzle and a defensive snarl share one mesh. All coordinates
// are relative to the skull except the lower arcade and pinnae.
import * as THREE from 'three';
import { smoothstep as ease } from './util.js';

const color=hex=>new THREE.Color(hex);
const {sin,cos,abs,PI}=Math,TAU=2*PI;
const black=color(0x0a080b),lid=color(0x131014),lip=color(0x211a1d);
const nose=color(0x201d20),gum=color(0x492426);
const enamel=color(0xd8c7a7),root=color(0x806750);
const wet=-1,tooth=-2,eye=-3;

function surface(cols,rows,point,flip=false){
  const vertices=[],tri=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    vertices.push(...point(i/cols,j/rows));
    if(i===cols||j===rows)continue;
    const a=j*(cols+1)+i,b=a+cols+1;
    if(flip)tri.push(a,b,a+1,a+1,b,b+1);
    else tri.push(a,a+1,b,a+1,b+1,b);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setIndex(tri);g.computeVertexNormals();return g;
}

// Cubic section curves pass through the measurements at every station.
function profile(rows,t){
  const f=t*(rows.length-1),i=Math.min(rows.length-2,Math.floor(f)),u=f-i;
  const a=rows[Math.max(i-1,0)],b=rows[i],c=rows[i+1],d=rows[Math.min(i+2,rows.length-1)];
  return b.map((x,k)=>x+(c[k]-x)*u*u*(3-2*u)+u*(1-u)*.4*((1-u)*(c[k]-a[k])-u*(d[k]-b[k])));
}

export function buildFace({which,append,oval,loft,deep,top,sides,tan,small}){
  function patch(b,cols,rows,point,col,len,flip=false,flex=false){
    const mesh=q=>surface(cols,rows,(u,v)=>point(u,v,q),flip);
    append(b,mesh(0),col,len,-.61,flex?mesh(1):null);
  }
  // Elliptical sweeps down the length of the snout.
  function sweep(b,rows,col,len=0,flex=false,detail=16){
    patch(b,detail,(rows.length-1)*2,(u,v,q)=>{
      const [x,y,z,w,h,dy=0,dx=0,dz=0]=profile(rows,v);
      return [x+w*cos(TAU*u)+q*dx,y+h*sin(TAU*u)+q*dy,z+q*dz];
    },col,len,false,flex);
  }
  // Long, narrow frontal bone, dark socket and a pale, broken cheek line.
  function mask(p){
    const x=abs(p.x),y=p.y,z=p.z;
    const streak=.009*sin(206*x+48*z)+.005*sin(293*y+24*z);
    const line=abs(y-.041-.36*(x-.08)+streak);
    const cheek=ease(.085,.131,x+streak)*ease(.045,-.029,y+streak);
    return top.clone().lerp(sides,.76*ease(-.01,.115,z+.42*x))
      .lerp(tan,cheek*(which?.74:.46))
      .lerp(tan,(which?.38:.215)*ease(.054,.008,abs(y-.085)+abs(x-.082)*.74+streak)*ease(.04,.125,z))
      .lerp(deep,.8*ease(.079,.015,x+streak)*ease(.013,.142,z+y*.42)).lerp(deep,.96*ease(.156,.309,z))
      .lerp(lid,.95*ease(.063,.012,line)*ease(.021,.058,x)*ease(.026,.106,z));
  }
  loft(2,[[-.226,.018,.002,.004],[-.14,.024,.116,.103],[-.043,.023,.149,.13],
    [.044,.023,.146,.123],[.099,.008,.13,.124],[.145,.003,.097,.092],
    [.173,-.015,.061,.058],[.19,-.016,.001,.001]],mask,.013,-.51,32);
  for(const k of [-1,1]){
    sweep(2,[[k*.107,-.013,-.14,.011,.011],[k*.108,-.013,-.044,.063,.094],
      [k*.102,-.026,.045,.056,.095],[k*.098,-.032,.108,.039,.064],
      [k*.089,-.037,.165,.008,.018]],mask,.032,false,20);
    // Pointed, backward-combed cheek tufts soften the transition to
    // the broader neck. Vary the length and slope along the cheek.
    for(let j=0;j<3;j++){
      const y=.021-j*.037;
      sweep(2,[[k*(.176-j*.008),y-.058,-.089,.002,.003],
        [k*.145,y-.026,-.015,.018,.027],[k*.138,y-.01,.045,.025,.035],
        [k*.113,y,.106,.011,.014]],p=>mask(p).lerp(sides,.28),.031,false,10);
    }
    // Recess the eye under a hard sloping brow. Trim both edges of the
    // iris to the actual eyelid aperture, with no spherical white sclera.
    const iris=color(which?0x80502c:0x966034);
    const eyePoint=(u,v,q,rim)=>{
      const t=2*u-1,a=Math.max(.001,1-t*t);
      const h=(rim?.018:.0104)*Math.pow(a,.74);
      const x=.078+t*(rim?.035:.0255);
      const y=.046+.0126*t+(v*2-1)*h+(1-q)*a*.002*v;
      const z=.16-.46*(x-.078)-.005*t*t+(rim?-.005:.0025)+.004*(1-(v*2-1)**2)*a;
      return [x*k,y,z];
    };
    patch(2,16,7,(u,v,q)=>eyePoint(u,v,q,true),lid,eye,k<0);
    patch(2,small?24:36,12,(u,v,q)=>eyePoint(u,v,q,false),p=>{
      const x=abs(p.x)-.078,y=p.y-.044;
      const r=Math.hypot(x*.8,y);
      const ray=.84+.18*sin(41*Math.atan2(y,x));
      return black.clone().lerp(iris,ease(.0071,.0092,r)*ease(.016,.0122,r)*ray*ease(.014,.002,y));
    },eye,k<0,true);
    oval(2,[k*.077-.004,.047,.1675+.002*k],[.0022,.00185,.0016],color(0xe6d8b7),eye,0,8);
    // Supraorbital ridge tapers out above the outer corner of the eye.
    patch(2,16,16,(u,v,q)=>{
      const [x,y,z,r,h]=profile([[.011,.059,.129,.008,.016],[.042,.072,.128,.025,.025],
        [.074,.074,.112,.038,.025],[.103,.08,.071,.034,.024],[.13,.075,.018,.014,.02]],v);
      return [k*x,y+h*cos(TAU*u)-q*(1-v)*.007,z+r*sin(TAU*u)+q*.004];
    },p=>mask(p).lerp(top,.19).lerp(tan,.06*ease(.081,.102,p.y)*ease(.13,.075,abs(p.x))),.018,k<0,true);
    // Concave ear, swept back from its own moving cartilage joint.
    patch(k<0?4:5,24,14,(u,v)=>{
      const [y,w,depth]=profile([[0,.073,.052],[.048,.071,.043],[.115,.045,.033],
        [.182,.02,.014],[.22,.001,.001]],v);
      const a=TAU*u,f=sin(a);
      // One cartilage tip softens on the brown animal.
      const soft=which&&k<0?ease(.111,.222,y):0;
      const notch=k>0&&cos(a)>.45?.006*ease(.014,0,abs(y-.136)):0;
      return [(w-notch)*cos(a)+k*(y*.087+.032*soft),y-.056*soft,
        depth*(f-Math.max(0,f)**3*1.23)-.09*y+.066*soft];
    },(p,n)=>deep.clone().lerp(lid,.95*ease(.013,-.018,p.z)*Math.max(0,n.z))
      .lerp(sides,.89*ease(.0,.021,p.z)),.014,true);
  }

  // Each station gives depth, half width, bridge height, resting lip and
  // its lifted position. The snarl peaks directly over each canine.
  const muzzle=[
    [.102,.109,.07,-.077,-.084],[.152,.1,.067,-.085,-.081],
    [.21,.088,.054,-.09,-.059],[.251,.087,.041,-.091,-.038],
    [.298,.079,.026,-.092,-.019],[.331,.073,.019,-.088,-.023],
    [.36,.061,.007,-.084,-.023],[.38,.042,-.006,-.081,-.029],
    [.391,.017,-.021,-.076,-.031],[.393,.001,-.032,-.073,-.032]
  ];
  function fold(u,v,q){
    const [z,w,high,lo,lift]=profile(muzzle,v);
    const a=u*TAU,r=cos(a),t=.5+.5*sin(a);
    const y=lo+(lift-lo+.007*r)*q;
    const bridge=high+q*(.014*ease(.16,.31,z)+.005*sin(165*z-3*r*r+1.4*r)*ease(.18,.24,z)*ease(.346,.316,z));
    const x=w*r*(1.04-.12*sin(a))*(1+.029*q);
    const wrinkles=.0037*q*Math.cos(151*z+3.6*t+1.7*r)*ease(.162,.232,z)*ease(.354,.295,z);
    return [x+wrinkles*r,y+(bridge-y)*Math.pow(t,1.32),z];
  }
  patch(2,32,44,fold,(p,n)=>mask(p).lerp(deep,.64).lerp(lip,.86*ease(-.36,-.82,n.y)),.005,false,true);
  for(const k of [-1,1]){
    const line=muzzle.map(([z,w,h,lo,raised])=>[k*w*.897,lo+.007,z,.01,.011,raised-lo+k*w*.08,k*w*.062]);
    sweep(2,line,lip,wet,true,12);
    // Short whisker follicles and raised flews.
    for(let j=0;j<3;j++){
      const z=.305+j*.018,x=.082-j*.0053;
      for(let r=0;r<2;r++){
        const dot=q=>new THREE.SphereGeometry(.00234,6,4)
          .translate(k*(x+.004*q-r*.001),-.041-r*.012+q*(.045-j*.002),z-r*.009);
        append(2,dot(0),lid,wet,0,dot(1));
      }
    }
  }

  // Nose leather has a broad flat roof, tapering lobes and two inset slits.
  patch(2,32,15,(u,v,q)=>{
    const [z,w,h,y]=profile([[.339,.042,.032,-.009],[.371,.047,.029,-.008],
      [.397,.049,.028,-.008],[.414,.037,.024,-.01],[.42,.001,.002,-.022]],v);
    const a=TAU*u;
    return [w*cos(a)*(1+.31*sin(a)),y+sin(a)*h+q*.021,z-q*.003];
  },nose,wet,false,true);
  for(const k of [-1,1]){
    const nostril=q=>{
      const g=new THREE.SphereGeometry(1,16,10);
      g.scale(.013,.0083,.0039);g.rotateZ(k*.5);g.rotateY(k*.46);
      g.translate(k*.027,-.004+q*.021,.415-q*.003);return g;
    };
    append(2,nostril(0),black,eye,0,nostril(1));
  }
  sweep(2,[[0,-.049,.39,.003,.023,.029],[0,-.028,.409,.002,.012,.022],
    [0,-.019,.421,.001,.007,.021]],black,wet,true,8);

  // Dark interior leaves the gap between the two rows of teeth readable
  // even in direct sun. The corners recede as the jaw opens.
  sweep(2,[[0,-.071,.1,.086,.033],[0,-.072,.17,.084,.029],
    [0,-.067,.229,.068,.034],[0,-.061,.288,.047,.04],
    [0,-.067,.329,.033,.028],[0,-.057,.342,.003,.004]],black,eye);
  sweep(2,[[0,-.064,.175,.068,.011],[0,-.051,.248,.07,.02],
    [0,-.04,.299,.068,.02],[0,-.04,.336,.058,.016],
    [0,-.044,.36,.039,.012],[0,-.046,.37,.001,.007]],gum,wet);
  // The lower jaw rotates about the hinge at skull (0,-.084,.088).
  loft(3,[[-.048,.003,.032,.022],[-.007,-.003,.094,.046],[.075,-.02,.091,.039],
    [.156,-.027,.076,.036],[.22,-.025,.06,.027],[.27,-.019,.048,.022],
    [.284,-.017,.04,.019],[.292,-.014,.003,.002]],mask,.009,-.32);
  sweep(3,[[0,.006,.027,.085,.012],[0,.01,.142,.077,.013],
    [0,.005,.225,.063,.011],[0,.008,.263,.052,.01],[0,.009,.281,.031,.011],
    [0,.009,.285,.001,.004]],lip,wet);
  sweep(3,[[0,.015,.065,.067,.01],[0,.014,.156,.064,.011],[0,.009,.229,.059,.009],
    [0,.006,.269,.043,.007],[0,.008,.28,.009,.006]],color(0x391c20),wet);

  // Slight backward arc and an off-axis tip. Bury the crowns behind the
  // closed lip at rest and expose them as the lip rides up the gum line.
  function fang(b,k,x,y,z,w,h,curve){
    const upper=b===2,d=upper?-1:1;
    patch(b,small?8:12,7,(u,v,q)=>{
      const taper=Math.pow(1-v,curve>.008?.61:.39)+.065;
      const r=w*taper*(1+.14*sin(v*PI));
      return [k*(x-.003*v*v)+r*cos(TAU*u),
        y+d*(v*h*(.46+.54*q)-.009*(1-q)),
        z+sin(TAU*u)*r*1.24-curve*v*v];
    },p=>root.clone().lerp(enamel,ease(.002,h*.42,(p.y-y)*d+.01)),tooth,!upper,true);
  }
  for(const k of [-1,1]){
    fang(2,k,.054,-.045,.314,.0116,.056+(k>0?.0034:0),.011);
    fang(3,k,.041,.007,.253,.0076,.028,.005);
    for(let j=0;j<3;j++){
      fang(2,k,.0067+j*.0135,-.052,.365-.0029*j*j,.0068,.014+.0023*j+.0012*k,.0011);
      fang(3,k,.0056+j*.011,.007,.267-.002*j*j,.0057,.009+.001*j-.001*k,.0016);
    }
    for(let j=0;j<4;j++){
      fang(2,k,.057+j*.002,-.054-j*.0041,.28-.026*j,.008,.016+(j===2?.009:0),.006);
      fang(3,k,.049+j*.003,.01,.213-.021*j,.0076,.018,.003);
    }
  }
}
