import * as THREE from 'three';

export interface RoboBuddyRig {
  root: THREE.Group;
  update: (time: number, dt: number, excited: boolean) => void;
  dispose: () => void;
}

/**
 * Cute floating white-and-blue bunny-ear Robo-Buddy companion matching the
 * middle-left Lobby panel of the attached Chaos Planet key art.
 */
export function createRoboBuddy(): RoboBuddyRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const whiteMat = new THREE.MeshStandardMaterial({
    color: '#F8FAFC',
    roughness: 0.25,
    metalness: 0.12,
  });
  const blueMat = new THREE.MeshStandardMaterial({
    color: '#1677FF',
    roughness: 0.3,
    metalness: 0.25,
  });
  const darkVisorMat = new THREE.MeshPhysicalMaterial({
    color: '#0F172A',
    roughness: 0.08,
    metalness: 0.35,
    clearcoat: 1.0,
  });
  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: '#38F9FF',
    emissive: '#06B6D4',
    emissiveIntensity: 1.35,
    roughness: 0.15,
  });

  // Rounded glossy head/body capsule
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 22, 18), whiteMat);
  head.scale.set(1.18, 0.96, 0.98);
  head.position.y = 0.22;
  head.castShadow = true;
  body.add(head);

  // Dark rounded screen visor
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.265, 20, 14), darkVisorMat);
  visor.scale.set(1.06, 0.72, 0.45);
  visor.position.set(0, 0.23, 0.24);
  body.add(visor);

  // Glowing cyan cute eyes + happy smile
  const eyeGeo = new THREE.SphereGeometry(0.055, 12, 10);
  eyeGeo.scale(0.85, 1.15, 0.4);
  const leftEye = new THREE.Mesh(eyeGeo, cyanGlowMat);
  leftEye.position.set(-0.1, 0.255, 0.35);
  const rightEye = new THREE.Mesh(eyeGeo, cyanGlowMat);
  rightEye.position.set(0.1, 0.255, 0.35);
  body.add(leftEye, rightEye);

  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.052, 0.014, 8, 16, Math.PI),
    cyanGlowMat
  );
  smile.rotation.z = Math.PI;
  smile.position.set(0, 0.19, 0.348);
  body.add(smile);

  // Cute bunny-antenna ears
  for (const side of [-1, 1] as const) {
    const earPod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.28, 12), whiteMat);
    earPod.position.set(side * 0.2, 0.56, -0.02);
    earPod.rotation.z = -side * 0.32;
    earPod.castShadow = true;
    body.add(earPod);

    const earTip = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), blueMat);
    earTip.position.set(side * 0.25, 0.69, -0.02);
    body.add(earTip);

    // Side floating blue ear-wing pods
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), blueMat);
    wing.scale.set(0.55, 1.1, 0.95);
    wing.position.set(side * 0.4, 0.22, -0.02);
    body.add(wing);
  }

  // Tiny floating belly body & hover glow ring
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 14), blueMat);
  torso.scale.set(1.0, 0.85, 0.9);
  torso.position.set(0, -0.16, 0);
  torso.castShadow = true;
  body.add(torso);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.032, 8, 20), whiteMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.set(0, -0.16, 0);
  body.add(belt);

  const hoverRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.028, 8, 22), cyanGlowMat);
  hoverRing.rotation.x = Math.PI / 2;
  hoverRing.position.set(0, -0.36, 0);
  body.add(hoverRing);

  const update = (time: number, dt: number, excited: boolean) => {
    const bobSpeed = excited ? 7.5 : 3.2;
    const bobAmp = excited ? 0.16 : 0.09;
    body.position.y = Math.sin(time * bobSpeed) * bobAmp;
    body.rotation.z = Math.sin(time * 2.1) * 0.07;
    if (excited) {
      body.rotation.y += dt * 4.2;
    } else {
      body.rotation.y = THREE.MathUtils.damp(body.rotation.y, Math.sin(time * 1.3) * 0.22, 6, dt);
    }
    const pulse = 0.9 + Math.sin(time * 6) * 0.14;
    hoverRing.scale.set(pulse, pulse, 1);
  };

  const dispose = () => {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m.dispose());
      }
    });
  };

  return { root, update, dispose };
}
