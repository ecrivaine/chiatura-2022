// Ridge-side landmarks and the rail-end ropeway.
import * as THREE from 'three';
import { MAT } from '../helpers.js';
import { buildHaulage } from './haulage.js';

export function buildRopeway(world) {
  const { scene, terrain, T } = world;
  const g = new THREE.Group();
  g.name = 'ropeway';
  const haulage=new THREE.Group();
  haulage.name='ore ropeway';
  g.add(haulage);
  buildHaulage(world,haulage);
  world.updaters.push(()=>{haulage.visible=world.camera.position.x< -55;});

  // ---- clifftop structures on both rims (photos 170928 / 173348) ----
  {
    // north rim ruin (seen through the south stand vomitory)
    const nx = 60, nz = -262;
    const ny = terrain.heightAt(nx, nz);
    const ruinN = new THREE.Mesh(new THREE.BoxGeometry(16, 6, 8),
      new THREE.MeshStandardMaterial({ map: T.emptyFacade, roughness: 1 }));
    ruinN.position.set(nx, ny + 3, nz);
    ruinN.castShadow = true;
    g.add(ruinN);
    // NE clifftop town blocks (photo 171016 top right)
    const aptMat = new THREE.MeshStandardMaterial({ map: T.apartment, roughness: 0.95 });
    for (const [ax, az, len] of [[188, -240, 22], [222, -252, 18], [255, -238, 20]]) {
      const ay = terrain.heightAt(ax, az);
      const apt = new THREE.Mesh(new THREE.BoxGeometry(len, 13, 10), aptMat);
      apt.position.set(ax, ay + 6.5, az);
      apt.rotation.y = (ax % 7) * 0.1;
      apt.castShadow = true;
      g.add(apt);
    }
    // south rim: long ruin + blue-roofed hut (photo 173348 ridge line)
    const sx = -300, sz = 292;
    const sy = terrain.heightAt(sx, sz);
    const ruinS = new THREE.Mesh(new THREE.BoxGeometry(30, 5.5, 8),
      new THREE.MeshStandardMaterial({ map: T.emptyFacade, roughness: 1, color: 0xa8a294 }));
    ruinS.position.set(sx, sy + 2.75, sz);
    ruinS.rotation.y = 0.2;
    g.add(ruinS);
    const hutS = new THREE.Mesh(new THREE.BoxGeometry(6, 3, 5), MAT.plaster);
    hutS.position.set(-262, terrain.heightAt(-262, 286) + 1.5, 286);
    g.add(hutS);
    const hutRoof = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.25, 5.8),
      new THREE.MeshStandardMaterial({ color: 0x3a6da8, roughness: 0.7 }));
    hutRoof.position.set(-262, terrain.heightAt(-262, 286) + 3.1, 286);
    g.add(hutRoof);
  }

  scene.add(g);
  return g;
}
