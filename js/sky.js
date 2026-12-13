import * as THREE from 'three';
import { shared, sun } from './daylight.js';

// The distant gorge gets a cooler aerial perspective. Clouds live on the
// dome, so there are no camera-facing sprites or visible billboard seams.
export class Sky {
  constructor(scene, quality) {
    const dome=new THREE.ShaderMaterial({
      side:THREE.BackSide,depthWrite:false,uniforms:shared,
      vertexShader:`
        varying vec3 vDir;
        void main(){
          vDir=position;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec3 vDir;
        uniform sampler2D uNoise;
        uniform vec3 uSun;
        uniform float uClock;
        void main(){
          vec3 d=normalize(vDir);
          float h=max(.0,d.y);
          float cosA=max(0.,dot(d,uSun));
          vec3 horizon=mix(vec3(.58,.65,.67),vec3(1.21,.72,.38),pow(cosA,3.5));
          vec3 c=mix(horizon,vec3(.105,.265,.49),smoothstep(.0,.44,h));
          vec2 q=d.xz/(h+.08)*.062+uClock*vec2(.00053,.00021);
          vec4 a=texture2D(uNoise,q);
          float layer=a.r*.35+.55*a.a+.1*texture2D(uNoise,q*2.96).r;
          float mass=smoothstep(.47,.78,layer)*smoothstep(.018,.25,h);
          vec3 lit=mix(vec3(.37,.44,.51),vec3(1.3,1.1,.87),smoothstep(.5,.72,layer));
          c=mix(c,lit,mass*.91);
          c+=vec3(1.,.61,.26)*(.23*pow(cosA,9.)+.87*pow(cosA,100.)+18.*pow(cosA,13200.));
          gl_FragColor=vec4(c,1.);
        }`
    });
    this.dome=new THREE.Mesh(new THREE.SphereGeometry(1900,32,20),dome);
    this.dome.renderOrder=10;
    this.dome.name='sky';
    scene.add(this.dome);
    this.sun=new THREE.DirectionalLight(0xffd399,5.05);
    this.sun.castShadow=true;
    const shadow=this.sun.shadow;
    shadow.mapSize.setScalar(quality.shadowSize);
    Object.assign(shadow.camera,{near:10,far:900,left:-98,right:98,top:98,bottom:-98});
    shadow.camera.updateProjectionMatrix();
    shadow.bias=-.00012;
    shadow.normalBias=.092;
    shadow.autoUpdate=false;
    shadow.needsUpdate=true;
    scene.add(this.sun,this.sun.target);
    scene.add(new THREE.HemisphereLight(0xc0d1f6,0x998567,1.37),new THREE.AmbientLight(0xb4c6d6,.18));
    scene.fog=new THREE.FogExp2(0x9cb0c1,.00139);
    scene.background=new THREE.Color(0x93b5d0);
    this.from=new THREE.Vector3(Infinity,Infinity,Infinity);
  }

  update(dt, pos){
    this.dome.position.copy(pos);
    // The light is fixed. Refresh the shadow atlas after leaving the central
    // high-resolution region instead of rerendering all static casters per frame.
    if(this.from.distanceToSquared(pos)>19*19){
      this.from.copy(pos);
      this.sun.target.position.copy(pos);
      this.sun.position.copy(pos).addScaledVector(sun,435);
      this.sun.shadow.needsUpdate=true;
    }
  }
}
