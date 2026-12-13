// 25 m pool in the west wing. Deck, basin and stairs have separate colliders.
import * as THREE from 'three';
import { BoxBatch, CylBatch } from '../helpers.js';
import { mulberry32 } from '../util.js';
import { bay,shared,lightingGLSL } from '../daylight.js';
import { poolLighting } from '../poolLight.js';

export function buildPool(world,building) {
  const { T,phys }=world;
  const light=world.pool=poolLighting(world);
  const {surface, reflected:room}=light;
  const pool=world.poolGroup=new THREE.Group();
  pool.name='pool';
  building.add(pool);
  pool.add(room);
  const rand=mulberry32(528);
  const boxes=new Map(), pipes=new Map();
  const plaster=surface(0xc7bfaa), chalk=surface(0xe0d2b1),blue=surface(0x658785,'TILE'),
    deck=surface(0xb8ac95,'DECK'),rim=surface(0xcfc4a9,'TILE'),glass=surface(0xffffff,'WINDOW'),
    steel=surface(0x424139,'METAL'), brass=surface(0xc0b190,'METAL'),oxide=surface(0xa34732,'METAL'),
    paint=surface(0x336568),red=surface(0xbb4024,'METAL'),roof=surface(0xa19b8c),
    oak=surface(0x98663a),black=surface(0x1e2626,'METAL');
  function box(m,...args) {
    if(!boxes.has(m))boxes.set(m,new BoxBatch());
    boxes.get(m).add(...args);
  }
  function pipe(m,...args){
    if(!pipes.has(m))pipes.set(m,new CylBatch(1,1,m===inox?22:10));
    pipes.get(m).add(...args);
  }
  function mesh(geo,mat,x,y,z,ry=0,rx=0,parent=room){
    const o=new THREE.Mesh(geo,mat);
    o.position.set(x,y,z);o.rotation.set(rx,ry,0);parent.add(o);return o;
  }
  function series(geo,m,items){
    const inst=new THREE.InstancedMesh(geo,m,items.length),o=new THREE.Object3D();
    items.forEach(([x,y,z,ry=0,rx=0,rz=0],i)=>{
      o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.updateMatrix();inst.setMatrixAt(i,o.matrix);
    });
    room.add(inst);
  }
  function plate(x0,x1,z0,z1) {
    mesh(new THREE.PlaneGeometry(x1-x0,z1-z0),deck,(x0+x1)*.5,.15,(z0+z1)*.5,0,-Math.PI/2,pool);
    phys.addBox(x0,x1,0,.15,z0,z1,{solid:false});
  }
  plate(-160,-150,-10,10);plate(-125,-114,-10,10);
  plate(-150,-125,-10,-5.25);plate(-150,-125,5.25,10);
  phys.addBox(-150,-125,-1.5,-1.26,-5.25,5.25,{solid:false});
  // Shallow shelves make it possible to leave the water from either side.
  for(const dir of [-1,1]){
    const z=dir*5.25,x=-137.5+dir*12.5;
    box(rim,-137.5,.18,z+dir*.17,25.66,.14,.34);
    box(blue,-137.5,.134,z+dir*.389,25.68,.065,.105);
    box(rim,x+dir*.17,.18,0,.34,.14,10.5);
    box(blue,x+dir*.389,.134,0,.105,.065,10.5);
    for(let k=1;k<=3;k++){
      phys.addBoxC(-137.5,-1,z-dir*.32*k,25,2*(1.14-.36*k),.37,{solid:false});
      phys.addBoxC(x-dir*.32*k,-1,0,.37,2*(1.14-.36*k),10.5,{solid:false});
    }
  }
  mesh(new THREE.PlaneGeometry(25.02,10.52),surface(0x0e686b,'WATER'),-137.5,.1,0,0,-Math.PI/2,pool);

  // Paired bent handrails, collars and ladder treads.
  const inox=surface(0xbabdb8,'INOX');
  const bends=[];
  for(const [x,dir] of [[-127.8,-1],[-146.6,-1],[-145,1],[-131,1]]){
    for(const k of [-1,1]){
      const a=x+k*.33;
      pipe(inox,a,.676,dir*5.83,.035,1.04);
      pipe(inox,a,.635,dir*4.98,.035,1.115);
      // Collar, rubber gasket, countersunk studs and short welded sleeve.
      pipe(black,a,.163,dir*5.83,.109,.019);
      pipe(inox,a,.182,dir*5.83,.101,.026);
      pipe(inox,a,.212,dir*5.83,.053,.057);
      pipe(steel,a,.245,dir*5.83,.039,.013);
      for(let j=0;j<4;j++){
        const t=j*Math.PI/2+.42;
        pipe(steel,a+.074*Math.cos(t),.199,dir*5.83+.074*Math.sin(t),.01,.013);
      }
      pipe(inox,a,.259,dir*4.98,.043,.085);
      bends.push([a,1.19,dir*5.405,Math.PI/2]);
    }
    box(inox,x,.26,dir*4.98,.64,.044,.136);
    for(let j=-2;j<=2;j++)box(black,x,.284,dir*4.98+j*.021,.581,.006,.01);
  }
  series(new THREE.TorusGeometry(.425,.035,20,48,Math.PI),inox,bends);

  // Three strings of ivory, amber and terracotta lane floats.
  const ivory=surface(0xe7ddba,'METAL'), amber=surface(0xe2a23b,'METAL');
  for(let k=-1;k<=1;k++){
    box(steel,-137.5,.118,k*2.6,25.17,.018,.018);
    for(let j=0;j<94;j++){
      const x=-149.84+j*.265;
      pipe(j%13===0?amber:(j<13||j>80||j%6<2?red:ivory),x,.136,k*2.6+Math.sin(j*.16)*.026,.048,.207,0,0,Math.PI/2);
    }
  }
  // Starting plinths, lane numbers and grated overflow channel.
  for(let i=0;i<4;i++){
    const z=(i-1.5)*2.6;
    box(plaster,-150.77,.426,z,.46,.57,.56);
    box(paint,-150.72,.747,z,.8,.12,.73,0,0,-.072);
    box(rim,-150.50,.42,z,.04,.37,.43);
    for(let j=0;j<=i;j++)box(black,-150.476,.42,z+(j-i/2)*.072,.014,.22,.032);
    pipe(steel,-150.13,.48,z,.025,.52,0,Math.PI/2);
  }
  for(const dir of [-1,1]){
    box(steel,-137.5,.156,dir*6.42,25.8,.01,.16);
    for(let i=0;i<360;i++)box(brass,-150.36+i*.0715,.164,dir*6.42,.019,.015,.163);
  }

  // South bays, with deep reveals, sills and a second, dark glass-block
  // arcade on the gallery side. Trim is extruded in section, not a decal.
  function windowRow(side,r,b,s,z,material){
    const fill=new THREE.Shape();
    fill.moveTo(-r,b);fill.lineTo(-r,s);
    fill.absarc(0,s,r,Math.PI,0,true);fill.lineTo(r,b);fill.closePath();
    const surround=new THREE.Shape();
    surround.moveTo(-2.51,.1);surround.lineTo(2.51,.1);
    surround.lineTo(2.51,7.67);surround.lineTo(-2.51,7.67);surround.closePath();
    surround.holes.push(fill);
    const loc=[],back=[],trim=[];
    for(let i=0;i<bay.count;i++){
      const x=bay.first+bay.step*i;
      loc.push([x,0,z-side*.29]);back.push([x,0,z]);
      trim.push([x,s,z-side*.47]);
      box(chalk,x,b-.072,z-side*.36,2*r+.42,.144,.56);
      for(const d of [-1,1]){
        box(chalk,x+d*(r+.065),(b+s)/2,z-side*.467,.13,s-b,.115);
        box(steel,x+d*(r-.023),(b+s)/2,z-side*.318,.045,s-b,.064);
        box(chalk,x+d*(r+.074),s,z-side*.48,.246,.12,.22);
      }
      if(side===1){
        for(let j=1;j<6;j++){
          const offset=r*(j/3-1),h=s+Math.sqrt(r*r-offset*offset)-b;
          box(steel,x+offset,b+h/2,z-.045,j===3?.085:.042,h,.07);
        }
        for(let j=1;j<=8;j++){
          const y=b+j*.59,width=2*Math.sqrt(r*r-Math.max(0,y-s)**2);
          box(steel,x,y,z-.044,width,j===6?.085:.043,.072);
        }
      }
    }
    series(new THREE.ExtrudeGeometry(surround,{depth:.30,bevelEnabled:false,curveSegments:15}),plaster,loc);
    series(new THREE.ShapeGeometry(fill,24),material,back);
    series(new THREE.TorusGeometry(r+.066,.079,6,36,Math.PI),chalk,trim);
  }
  windowRow(1,bay.r,bay.bottom,bay.spring,bay.z,glass);
  windowRow(-1,1.41,4.04,5.32,-9.74,surface(0xffffff,'BLOCK'));
  for(const dir of [-1,1]){
    box(blue,-137,.835,dir*9.18,45.27,1.37,.16);
    box(paint,-137,1.46,dir*9.08,45.3,.09,.11);
    box(black,-137,.224,dir*9.075,45.31,.145,.114);
    for(const x of [-159.62,-114.38]){
      box(blue,x,.83,dir*(x===-159.62?4.86:5.56),.16,1.38,x===-159.62?9.72:7.85);
    }
  }
  // Keep the east lobby doorway clear below the red sun.
  mesh(new THREE.PlaneGeometry(19,5.97),surface(0xf5e4d5,'IMAGE',T.mural),-159.54,4.51,0,Math.PI/2);
  const mural=surface(0xe5d7bc,'IMAGE',T.muralSun);
  // Split geometry along the lintel while preserving continuous UVs.
  for(const [left,right,low] of [[-9.5,-1.5,1.525],[-1.5,1.5,3.01],[1.5,9.5,1.525]]){
    const geo=new THREE.PlaneGeometry(right-left,7.495-low);
    const uv=geo.attributes.uv;
    for(let j=0;j<uv.count;j++)uv.setXY(j,(left+9.5+(right-left)*uv.getX(j))/19,(low-1.525+(7.495-low)*uv.getY(j))/5.97);
    mesh(geo,mural,-114.45,(7.495+low)/2,(left+right)/2,-Math.PI/2);
  }
  for(const d of [-1,1]){
    box(paint,-114.48,1.59,1.56*d,.35,2.92,.135);
    box(steel,-114.54,1.42,1.63*d,.35,.2,.15);
  }
  box(paint,-114.48,3.08,0,.35,.164,3.26);

  // Ribbed concrete soffit, exposed heating mains and suspended fluorescent troughs.
  box(roof,-137,7.75,0,46,.3,20);
  for(let i=0;i<10;i++){
    const x=-159.5+i*5;
    box(roof,x,7.4,0,.375,.54,19.15);
    box(chalk,x,7.135,0,.41,.083,19.25);
    for(const dir of [-1,1]){
      box(steel,x,6.86,dir*4.45,.09,.52,.07);
      box(roof,x,6.9,dir*8.68,.38,.38,1.84,0,-dir*.48);
    }
    if(i===9)continue;
    for(const dir of [-1,1]){
      box(steel,x+2.5,6.84,dir*4.45,3.23,.173,.42);
      for(const k of [-1,1]){
        box(black,x+2.5,6.765,dir*4.45+k*.18,3.35,.13,.04);
        pipe(ivory,x+2.5,6.748,dir*4.45+k*.09,.042,3.11,0,0,Math.PI/2);
        box(steel,x+2.5+k*1.13,7.22,dir*4.45,.021,.71,.021);
      }
    }
  }
  for(const z of [7.87,8.13,-7.18,-7.46]){
    pipe(steel,-137,6.86,z,.072,45.1,0,0,Math.PI/2);
    for(let j=0;j<28;j++)pipe(oxide,-159+j*1.62,6.86,z,.086,.08,0,0,Math.PI/2);
  }
  box(plaster,-137,3.48,-8.34,45,.31,2.38);
  box(paint,-137,3.5,-7.135,45,.13,.14);
  for(let j=0;j<10;j++){
    const x=-159.5+5*j;
    box(plaster,x,1.81,-7.75,.37,3.35,.47);
    box(blue,x,1.03,-7.75,.43,1.77,.54);
    box(roof,x,3.16,-8.03,.48,.36,1.86);
    box(roof,x,3.01,-7.74,.48,.39,.63);
    box(plaster,x,5.35,-7.64,.26,3.79,.36);
    box(chalk,x,6.97,-7.64,.47,.36,.55);
    phys.addBoxC(x,1.81,-7.75,.37,3.35,.47,{walk:false});
  }
  for(const y of [3.79,4.19,4.64])pipe(oxide,-137,y,-7.21,.031,45,0,0,Math.PI/2);
  for(let j=0;j<=150;j++)pipe(oxide,-159.5+j*.3,4.105,-7.21,j%5?.014:.035,1.07);
  // Finned radiators and their copper supply pipes below each window.
  for(const y of [.39,.98])pipe(oxide,-137,y,8.96,.035,44,0,0,Math.PI/2);
  for(let i=0;i<9;i++){
    const x=bay.first+5*i;
    for(let j=-10;j<=10;j++)box(brass,x+j*.089,.766,8.85,.059,.745,.209);
    for(const y of [.48,1.07])pipe(brass,x,y,8.85,.044,2.12,0,0,Math.PI/2);
    for(const dir of [-1,1]){
      pipe(steel,x+dir*.74,.325,8.85,.036,.36);
      box(oak,x, .526,-8.51+dir*.12,3.52,.086,.205);
      box(steel,x+dir*1.38,.342,-8.51,.082,.41,.49);
    }
  }

  // Suspended backstroke flags, slightly cupped on their threads.
  const pennants=new THREE.BufferGeometry(),v=[],colors=[];
  for(const x of [-145.1,-129.9]){
    const height=z=>4.155+.013*z*z;
    for(let j=0;j<35;j++){
      const z=-7.175+j*.44,y=height(z);
      box(black,x,y,z,.013,.013,.45,0,-.026*z);
      const color=new THREE.Color([0xb63e26,0xeddfbc,0x376477,0xe1af62,0xeee2ce][j%5]);
      v.push(x,y,z-.188,x,y,z+.188,x+rand()*.14,y-.4-rand()*.095,z+.04);
      for(let k=0;k<3;k++)colors.push(color.r,color.g,color.b);
    }
  }
  pennants.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
  pennants.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));pennants.computeVertexNormals();
  const cloth=surface(0xffffff,'CLOTH');
  cloth.vertexColors=true;
  cloth.vertexShader=cloth.vertexShader.replace('vCol=vec3(1.);','vCol=color;').replace('vPos=p.xyz;',`
    p.x+=.058*sin(uClock*1.58+p.z)*step(p.y,4.12);
    vPos=p.xyz;`).replace('varying vec3 vPos','uniform float uClock; varying vec3 vPos');
  room.add(new THREE.Mesh(pennants,cloth));

  // Disused lifeguard chair, spare lane reels, a wall clock and loose tiles.
  for(const [x,z] of [[-153,7.3],[-121.6,-6.8]]){
    for(const s of [-1,1]){
      pipe(brass,x+.44*s,1.18,z,.029,2.15,0,0,.074*s);
      pipe(steel,x+.44*s,1.18,z+.56,.029,2.28,0,.37,.08*s);
      pipe(oxide,x+.41*s,2.43,z+.07,.04,.68);
      pipe(oxide,x+.4*s,2.66,z+.47,.037,.81,0,Math.PI/2);
    }
    for(let j=0;j<6;j++)box(oak,x,.39+j*.313,z,.84,.051,.18);
    box(oak,x,2.18,z+.41,.88,.073,.76);box(oak,x,2.56,z+.762,.88,.32,.093);
  }
  for(const x of [-157,-155.8,-117.2]){
    for(const d of [-1,1])pipe(steel,x+d*.435,.76,-6.15,.6,.062,0,0,Math.PI/2);
    for(let j=0;j<9;j++)pipe(j%3?oxide:ivory,x+(j-4)*.087,.76,-6.15,.43,.079,0,0,Math.PI/2);
  }
  for(let i=0;i<310;i++){
    const x=-158+rand()*42,z=(rand()>.5?1:-1)*(6.9+rand()*2.1);
    box(i%3?oak:rim,x,.16+rand()*.009,z,.038+rand()*.137,.013,.033+rand()*.074,rand()*6);
  }
  const clock=[-137,5.48,-7.29];
  pipe(black,...clock,.61,.14,0,Math.PI/2);
  pipe(ivory,clock[0],clock[1],clock[2]+.087,.547,.036,0,Math.PI/2);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    box(black,clock[0]+Math.sin(a)*.456,clock[1]+Math.cos(a)*.456,-7.174,.023,.093,.017,0,0,-a);
  }
  box(black,-137,5.7,-7.15,.033,.44,.021);
  box(black,-136.91,5.33,-7.15,.041,.33,.017,0,0,.54);
  // Only particles in a shaft or in the flashlight catch the light.
  const motes=new THREE.BufferGeometry();
  const positions=new Float32Array((world.quality.lowPower?560:1650)*3);
  for(let i=0;i<positions.length;i+=3){
    positions[i]=-158+rand()*42;positions[i+1]=.85+rand()*5.75;positions[i+2]=-8+rand()*16;
  }
  motes.setAttribute('position',new THREE.BufferAttribute(positions,3));
  const dust=new THREE.ShaderMaterial({
    uniforms:shared,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
    vertexShader:`
      ${lightingGLSL}
      varying float alpha;
      void main(){
        float phase=dot(position,vec3(2.37,.91,.57));
        vec3 p=position+vec3(sin(phase+uClock*.24)*.34,cos(phase+uClock*.31)*.36,.27*sin(phase+uClock*.36));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        alpha=transmittance(p,2.)*(.28+.22*sin(phase*3.+uClock*.55))*smoothstep(.1,1.45,-mv.z);
        alpha+=uTorch*.41*smoothstep(.81,.99,dot(normalize(p-uEye),uAim))*exp(mv.z*.39);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(15./(-mv.z),1.,4.4);
      }`,
    fragmentShader:`
      varying float alpha;
      void main(){
        float a=1.-smoothstep(.02,.5,length(gl_PointCoord-.5));
        gl_FragColor=vec4(1.,.83,.51,a*alpha);
      }`
  });
  pool.add(new THREE.Points(motes,dust));
  for(const [m,b] of [...boxes,...pipes])room.add(b.build(m,{shadow:false,bevel:m===rim||m===blue||m===inox?.007:0}));
}
