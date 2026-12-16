// INGY · Movimientos por código para un modelo sin esqueleto (p. ej. el robot de Meshy).
// Crea las mismas animaciones que usa ingy.js (Idle, Hover, Wave, Point_Left, Talk…) como
// movimientos de todo el cuerpo: posición, giro y escala. Así el chat, los recorridos y la guía
// del configurador funcionan igual que con el modelo animado.
import * as THREE from "three";

const PI = Math.PI, TAU = Math.PI * 2;
const sin = Math.sin, cos = Math.cos;
// Curva que sube y baja de 0 a 1 a 0 (suave en los extremos)
const bump = (u) => { const s = sin(PI * Math.min(1, Math.max(0, u))); return s * s; };
// Sube de 0 a 1 y se queda (suave)
const llega = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
// Oscilación que entra y sale suavemente (n ciclos completos dentro del clip)
const ola = (u, n, a) => a * sin(TAU * n * u) * bump(u);

/* Cada movimiento recibe u ∈ [0,1] y devuelve desplazamientos relativos a una altura de 1:
   { x, y, z } posición · { rx, ry, rz } giro (radianes) · { sx, sy, sz } escala (1 = normal) */
const M = {
  Idle: (u) => ({ y: 0.012 * sin(TAU * u), rz: 0.025 * sin(TAU * u + 1), ry: 0.06 * sin(TAU * u) }),
  Hover: (u) => ({ y: 0.035 * sin(TAU * u), rx: 0.035 * sin(TAU * u + PI / 2), rz: 0.022 * sin(TAU * u) }),
  Blink: (u) => ({ sy: 1 - 0.015 * bump(u) }),
  Look_Left: (u) => ({ ry: -0.6 * bump(u), rz: 0.05 * bump(u) }),
  Look_Right: (u) => ({ ry: 0.6 * bump(u), rz: -0.05 * bump(u) }),
  Look_Up: (u) => ({ rx: -0.32 * bump(u), y: 0.02 * bump(u) }),
  Look_Down: (u) => ({ rx: 0.34 * bump(u) }),
  Curious: (u) => ({ rz: 0.22 * bump(u), ry: 0.18 * bump(u), y: 0.02 * bump(u) }),
  Rotate_360: (u) => ({ ry: TAU * u, y: 0.02 * sin(TAU * u) }),
  Spin: (u) => ({ ry: TAU * u, y: 0.03 * sin(TAU * 2 * u) }),
  Wave: (u) => ({ rz: ola(u, 3, 0.16), y: 0.04 * bump(u), ry: 0.12 * bump(u) }),
  Welcome: (u) => ({ rz: ola(u, 2, 0.14), y: 0.06 * bump(u), sy: 1 + 0.04 * sin(TAU * 2 * u) * bump(u), rx: -0.08 * bump(u) }),
  Goodbye: (u) => ({ rz: ola(u, 3, 0.15), ry: -0.25 * bump(u), y: 0.03 * bump(u) }),
  Point_Left: (u) => ({ rz: 0.22 * bump(u), ry: -0.45 * bump(u), x: -0.05 * bump(u) }),
  Point_Right: (u) => ({ rz: -0.22 * bump(u), ry: 0.45 * bump(u), x: 0.05 * bump(u) }),
  Point_Up: (u) => ({ rx: -0.28 * bump(u), y: 0.08 * bump(u), sy: 1 + 0.03 * bump(u) }),
  Point_Down: (u) => ({ rx: 0.32 * bump(u), y: -0.02 * bump(u) }),
  Present: (u) => ({ ry: 0.4 * bump(u), rz: -0.08 * bump(u), rx: 0.1 * bump(u), y: 0.03 * bump(u) }),
  Talk: (u) => ({ y: 0.012 * Math.abs(sin(TAU * 8 * u)), sy: 1 + 0.018 * sin(TAU * 8 * u), rz: 0.03 * sin(TAU * 2 * u), ry: 0.05 * sin(TAU * u) }),
  Thumbs_Up: (u) => ({ y: 0.07 * bump(u), rz: ola(u, 2, 0.12), sy: 1 + 0.05 * bump(u * 2) }),
  Happy: (u) => ({ y: 0.08 * Math.abs(sin(TAU * u)), sy: 1 - 0.05 * Math.abs(cos(TAU * u)) * bump(u), rz: ola(u, 2, 0.1) }),
  Thinking: (u) => ({ rz: 0.14 * bump(u), rx: -0.1 * bump(u), ry: ola(u, 1, 0.2) }),
  Analyze: (u) => ({ ry: ola(u, 2, 0.45), rx: 0.08 * bump(u) }),
  Scan: (u) => ({ ry: 0.45 * sin(TAU * u), rx: 0.06 * sin(TAU * 2 * u), y: 0.015 * sin(TAU * 2 * u) }),
  Alert: (u) => ({ y: 0.08 * bump(u * 1.6), sy: 1 + 0.08 * bump(u * 1.6) - 0.05 * bump(u * 1.6 - 0.6), rx: -0.12 * bump(u) }),
  Confused: (u) => ({ rz: ola(u, 1.5, 0.18), ry: ola(u, 1, -0.25), y: -0.01 * bump(u) }),
  Sleep: (u) => ({ y: -0.06 * llega(u), rx: 0.28 * llega(u), sy: 1 - 0.03 * llega(u), rz: 0.08 * llega(u) }),
  Power_Off: (u) => ({ y: -0.08 * llega(u), rx: 0.32 * llega(u), sy: 1 - 0.05 * llega(u) }),
  Wake_Up: (u) => ({ y: -0.06 * (1 - llega(u)) + 0.05 * bump(u), rx: 0.28 * (1 - llega(u)), sy: 1 - 0.03 * (1 - llega(u)) + 0.05 * bump(u), rz: 0.08 * (1 - llega(u)) }),
  Power_On: (u) => ({ y: -0.08 * (1 - llega(u)) + 0.06 * bump(u), rx: 0.32 * (1 - llega(u)), sy: 1 - 0.05 * (1 - llega(u)) + 0.06 * bump(u), ry: TAU * llega(u) }),
  Takeoff: (u) => ({ y: -0.04 * bump(u * 2.5) + 0.12 * bump(u), sy: 1 - 0.07 * bump(u * 2.5) + 0.05 * bump(u), rx: 0.2 * bump(u) }),
  Fly: (u) => ({ rx: 0.22, y: 0.03 * sin(TAU * u), rz: 0.04 * sin(TAU * u) }),
  Fly_Fast: (u) => ({ rx: 0.38, y: 0.02 * sin(TAU * 2 * u), sy: 1.02 }),
  Fly_Left: (u) => ({ rx: 0.2, rz: 0.3, ry: -0.45, y: 0.02 * sin(TAU * u) }),
  Fly_Right: (u) => ({ rx: 0.2, rz: -0.3, ry: 0.45, y: 0.02 * sin(TAU * u) }),
  Landing: (u) => ({ y: 0.12 * (1 - llega(u * 1.3)) - 0.03 * bump((u - 0.7) * 3.3), sy: 1 - 0.07 * bump((u - 0.7) * 3.3), rx: -0.15 * (1 - llega(u)) }),
  Brake: (u) => ({ rx: -0.3 * bump(u * 1.4) + 0.08 * bump(u * 1.4 - 0.5), y: 0.02 * bump(u) }),
  Disassemble: (u) => ({ ry: PI * llega(u), sx: 1 - 0.3 * llega(u), sy: 1 - 0.3 * llega(u), sz: 1 - 0.3 * llega(u), rz: ola(u, 4, 0.08) }),
  Assemble: (u) => ({ ry: PI + PI * llega(u), sx: 0.7 + 0.3 * llega(u) + 0.05 * bump(u), sy: 0.7 + 0.3 * llega(u) + 0.05 * bump(u), sz: 0.7 + 0.3 * llega(u) }),
  Magnetic_Orbit: (u) => ({ x: 0.05 * sin(TAU * u), z: 0.05 * cos(TAU * u), ry: TAU * u, y: 0.03 * sin(TAU * 2 * u) }),
  Energy_Charge: (u) => ({ rz: 0.04 * sin(TAU * 18 * u) * llega(u * 1.4) * (1 - llega((u - 0.75) * 4)), sy: 1 - 0.05 * llega(u * 1.4) * (1 - llega((u - 0.75) * 4)) + 0.07 * bump((u - 0.75) * 4), y: 0.06 * bump((u - 0.72) * 3.6) }),
  Transform: (u) => ({ ry: TAU * llega(u), sy: 1 + 0.12 * sin(TAU * 2 * u) * bump(u), sx: 1 - 0.06 * sin(TAU * 2 * u) * bump(u), y: 0.05 * bump(u) }),
  Celebrate: (u) => ({ y: 0.09 * Math.abs(sin(TAU * 2.5 * u)) * bump(u * 1.05), ry: TAU * llega(u), rz: ola(u, 3, 0.1), sy: 1 + 0.04 * bump(u) }),
};
// Expresiones: el robot nuevo no tiene cara animable; se dejan como un reposo suave
const EXPRESION = (u) => ({ y: 0.006 * sin(TAU * u) });

function curva(nombre) {
  if (M[nombre]) return M[nombre];
  if (nombre.startsWith("Expression_")) return EXPRESION;
  return M.Idle;
}

/** Crea los clips para el objeto `cuerpo` (por nombre) a partir de animations.json */
export function crearClips(anim, cuerpo, altura) {
  const clips = [];
  const nombres = Object.keys(anim).length ? Object.keys(anim) : Object.keys(M);
  const e = new THREE.Euler(), q = new THREE.Quaternion();
  for (const nombre of nombres) {
    const dur = anim[nombre]?.duration || 2, fn = curva(nombre);
    const n = Math.max(2, Math.round(dur * 30)) + 1;
    const tiempos = [], pos = [], rot = [], esc = [];
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), m = fn(u) || {};
      tiempos.push(u * dur);
      pos.push((m.x || 0) * altura, (m.y || 0) * altura, (m.z || 0) * altura);
      q.setFromEuler(e.set(m.rx || 0, m.ry || 0, m.rz || 0, "YXZ"));
      rot.push(q.x, q.y, q.z, q.w);
      esc.push(m.sx ?? 1, m.sy ?? 1, m.sz ?? 1);
    }
    clips.push(new THREE.AnimationClip(nombre, dur, [
      new THREE.VectorKeyframeTrack(cuerpo.name + ".position", tiempos, pos),
      new THREE.QuaternionKeyframeTrack(cuerpo.name + ".quaternion", tiempos, rot),
      new THREE.VectorKeyframeTrack(cuerpo.name + ".scale", tiempos, esc),
    ]));
  }
  return clips;
}

/** Envuelve un modelo estático: Raíz → Cuerpo (lo mueven los clips) → Head (mirada) → modelo centrado */
export function prepararModeloEstatico(escenaModelo) {
  const caja = new THREE.Box3().setFromObject(escenaModelo);
  const tam = caja.getSize(new THREE.Vector3()), centro = caja.getCenter(new THREE.Vector3());
  escenaModelo.position.sub(centro); // centro del modelo en el origen: gira sobre sí mismo
  const head = new THREE.Group(); head.name = "Head"; head.add(escenaModelo);
  const cuerpo = new THREE.Group(); cuerpo.name = "INGY_Cuerpo"; cuerpo.add(head);
  const raiz = new THREE.Group(); raiz.name = "INGY_Raiz"; raiz.add(cuerpo);
  escenaModelo.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false; // los giros y saltos no deben recortar el modelo
    for (const m of [o.material].flat()) if (m.map) m.map.anisotropy = 4;
  });
  return { raiz, cuerpo, head, altura: tam.y || 1 };
}
