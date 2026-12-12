import {
  BoxGeometry,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  type Material,
  type Scene,
} from 'three';
import {
  burstParticles,
  particlePosition,
  SHAKE_MS,
  shakeOffset,
  type BurstParticle,
  type Vec3,
} from './motion';

const DUST_MS = 380;
const BURST_LIFETIME_MS = 1600;
const BURST_COUNT = 40;
const CONFETTI_COLORS = ['#FF4D6D', '#FFC93C', '#3DDC97', '#4CC9F0', '#B388FF', '#FF8C42'];

type Particle = {
  readonly mesh: Mesh;
  origin: Vec3;
  readonly particle: BurstParticle;
  readonly start: number;
};

type Fader = {
  readonly mesh: Mesh;
  readonly start: number;
  readonly duration: number;
  readonly grow: number;
  readonly opacity: number;
};

export type SceneEffects = {
  /** Six dust puffs around a landing point, in world space. */
  readonly dustPuff: (at: Vec3, now: number) => void;
  /** Confetti, a flash ring and a camera shake at a world point. */
  readonly burst: (origin: Vec3, now: number) => void;
  /** Advances the effects to `now`; returns the camera shake offset in points. */
  readonly update: (now: number) => { readonly x: number; readonly y: number };
  /** True when no effect is in the air or fading. */
  readonly isIdle: () => boolean;
  /** Moves effects in the air by a table shift, when the region's centre moves. */
  readonly shift: (dx: number, dz: number) => void;
  readonly dispose: () => void;
};

/** Dust, confetti and the flash ring of one scene; they are added to and removed from `scene`. */
export function createSceneEffects(scene: Scene): SceneEffects {
  const particles: Particle[] = [];
  const faders: Fader[] = [];
  const confettiGeometry = new BoxGeometry(7, 1.2, 4.5);
  const confettiMaterials = CONFETTI_COLORS.map((color) => new MeshBasicMaterial({ color }));
  const dustGeometry = new IcosahedronGeometry(6, 0);
  const ringGeometry = new RingGeometry(10, 16, 32);
  let shake: { start: number; seed: number } | null = null;
  let burstSeed = 1;

  function dustPuff(at: Vec3, now: number): void {
    for (let index = 0; index < 6; index += 1) {
      const angle = (index / 6) * Math.PI * 2;
      const mesh = new Mesh(
        dustGeometry,
        new MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.85 }),
      );
      mesh.name = 'dust';
      mesh.position.set(at.x + Math.cos(angle) * 30, 3, at.z + Math.sin(angle) * 36);
      scene.add(mesh);
      faders.push({ mesh, start: now, duration: DUST_MS, grow: 1.6, opacity: 0.85 });
    }
  }

  function burst(origin: Vec3, now: number): void {
    burstSeed += 1;
    for (const particle of burstParticles(BURST_COUNT, burstSeed)) {
      const mesh = new Mesh(confettiGeometry, confettiMaterials[particle.colorIndex]);
      mesh.name = 'burst-confetti';
      mesh.position.set(origin.x, origin.y, origin.z);
      scene.add(mesh);
      particles.push({ mesh, origin, particle, start: now });
    }
    const flash = new Mesh(
      ringGeometry,
      new MeshBasicMaterial({ color: '#FFF3A0', transparent: true, opacity: 1, depthWrite: false }),
    );
    flash.name = 'burst-ring';
    flash.rotation.x = -Math.PI / 2;
    flash.position.set(origin.x, origin.y, origin.z);
    scene.add(flash);
    faders.push({ mesh: flash, start: now, duration: 450, grow: 9, opacity: 1 });
    shake = { start: now, seed: burstSeed };
  }

  function update(now: number) {
    for (let index = particles.length - 1; index >= 0; index -= 1) {
      const { mesh, origin, particle, start } = particles[index];
      const elapsed = now - start;
      if (elapsed >= BURST_LIFETIME_MS) {
        scene.remove(mesh);
        particles.splice(index, 1);
        continue;
      }
      const seconds = Math.max(0, elapsed) / 1000;
      const at = particlePosition(origin, particle, seconds);
      mesh.position.set(at.x, Math.max(1, at.y), at.z);
      mesh.rotation.set(seconds * particle.spin * 6, seconds * particle.spin * 4, 0);
    }

    for (let index = faders.length - 1; index >= 0; index -= 1) {
      const fader = faders[index];
      const t = (now - fader.start) / fader.duration;
      if (t >= 1) {
        scene.remove(fader.mesh);
        (fader.mesh.material as Material).dispose();
        faders.splice(index, 1);
        continue;
      }
      const scale = 1 + (fader.grow - 1) * Math.max(0, t);
      fader.mesh.scale.set(scale, scale, scale);
      (fader.mesh.material as MeshBasicMaterial).opacity = fader.opacity * (1 - Math.max(0, t));
    }

    let cameraOffset = { x: 0, y: 0 };
    if (shake !== null) {
      cameraOffset = shakeOffset((now - shake.start) / SHAKE_MS, shake.seed);
      if (now - shake.start >= SHAKE_MS) shake = null;
    }
    return cameraOffset;
  }

  return {
    dustPuff,
    burst,
    update,
    isIdle: () => shake === null && particles.length === 0 && faders.length === 0,
    shift: (dx, dz) => {
      for (const item of particles) {
        item.origin = { x: item.origin.x + dx, y: item.origin.y, z: item.origin.z + dz };
      }
      for (const fader of faders) {
        fader.mesh.position.x += dx;
        fader.mesh.position.z += dz;
      }
    },
    dispose: () => {
      confettiGeometry.dispose();
      confettiMaterials.forEach((material) => material.dispose());
      dustGeometry.dispose();
      ringGeometry.dispose();
      for (const fader of faders) (fader.mesh.material as Material).dispose();
    },
  };
}
