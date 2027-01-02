// How a player moves: takes what the match says about him (where he is, how fast, what he is doing) and works out where his
// hands and feet belong. The feet stand on the floor and step, the knees and elbows give, he leans into a turn, goes down
// before a jump and after it, and looks at the ball. Nothing ever jumps from one pose to another: when what he does
// changes, a hand keeps the speed it had and glides over to its new place.
import * as THREE from 'three';
import { animateResident } from './plush.js';
import { Limb, UP } from './limbs.js';
import { ROSTER, teamOf } from './roster.js';

const { clamp, lerp } = THREE.MathUtils, V = () => new THREE.Vector3(), near = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (dt, k) => 1 - Math.exp(-dt * k);
const FAST = 13; // metres per second: a hand that would have to go faster than this glides instead

// a value on a spring: it gets there softly, and a little too far if z is below 1
class Spring {
  constructor(x = 0) { this.x = x; this.v = 0; }
  to(x, w, z, dt) { for (let t = dt; t > 1e-5; t -= 1 / 120) { const h = Math.min(t, 1 / 120); this.v += (w * w * (x - this.x) - 2 * z * w * this.v) * h; this.x += this.v * h; } return this.x; }
}
// a point that follows its target exactly, except that a change of target is spread over a moment
class Glide {
  constructor() { this.at = V(); this.speed = V(); this.off = V(); this.offV = V(); this.last = V(); this.what = null; }
  to(target, what, dt, fresh, w = 13) {
    if (fresh || this.what === null) { this.off.set(0, 0, 0); this.offV.set(0, 0, 0); this.speed.set(0, 0, 0); this.last.copy(target); this.at.copy(target); this.what = what; return this.at; }
    if (what !== this.what || target.distanceTo(this.last) > FAST * dt + 0.02) { this.off.copy(this.at).sub(target); this.offV.copy(this.speed); this.what = what; }
    const fade = Math.exp(-w * dt); hold.copy(this.offV).addScaledVector(this.off, w); this.off.addScaledVector(hold, dt).multiplyScalar(fade); this.offV.addScaledVector(hold, -w * dt).multiplyScalar(fade); // critically damped, and exact at any frame rate
    const was = this.last.copy(target); if (dt > 1e-4) this.speed.copy(this.at); this.at.copy(was).add(this.off); if (dt > 1e-4) { this.speed.subVectors(this.at, this.speed).divideScalar(dt); if (this.speed.lengthSq() > 64) this.speed.setLength(8); } return this.at;
  }
}

const hold = V();

export class Body {
  constructor(o) {
    const u = o.userData, L = u.limbs, down = V().set(0, -1, 0), q = new THREE.Quaternion(); this.o = o; this.frog = !!L; o.rotation.order = 'YXZ'; o.position.set(0, 0, 0); o.rotation.set(0, 0, 0);
    if (!L) { u.model.position.y = (u.raise - u.base) * u.scale; u.model.rotation.set(0, 0, 0); } this.sit = L ? 0 : u.raise * u.scale;
    const joints = L ? { arms: [L.armR, L.armL], legs: [L.legR, L.legL] } : { arms: u.rig.arms.map((a) => a.outer), legs: u.rig.legs.map((l) => l.outer) };
    this.arms = joints.arms.map((g, i) => new Limb(g, L ? q.identity() : q.setFromUnitVectors(UP, u.rig.arms[i].rest), V().set(i ? 0.6 : -0.6, -0.7, -0.5)));
    this.legs = joints.legs.map((g, i) => {
      if (!L && u.rig.legs[i].from.y > 0) { // laid along +Y (rigStanding): the sole down and the toes ahead
        const y = u.rig.legs[i].rest, toes = V().set(0, 1, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(y, UP)).setY(0).normalize(), m = new THREE.Matrix4().makeBasis(V().crossVectors(UP, toes), UP, toes), to = new THREE.Matrix4().makeBasis(V().set(-1, 0, 0), down, V().set(0, 0, 1));
        q.setFromRotationMatrix(to.multiply(m.transpose()));
      } else q.identity();
      return new Limb(g, q, V().set(0, 0.15, 1));
    });
    o.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(o.matrixWorld).invert(), k = this.arms[0].outer.parent.getWorldScale(V()).x; this.scale = k;
    for (const l of [...this.arms, ...this.legs]) { l.joint = l.outer.getWorldPosition(V()).applyMatrix4(inv); l.long = l.len * k; l.glide = new Glide(); }
    this.legs.forEach((l, i) => { l.foot = l.tip.clone().multiplyScalar(k).add(l.joint); l.fallen = L ? l.foot.clone() : V().copy(u.rig.legs[i].rest).multiplyScalar(l.long).add(l.joint); });
    this.floor = Math.min(...this.legs.map((l) => l.foot.y)); this.pitch = new Spring(); this.roll = new Spring(); this.low = new Spring(); this.fell = new Spring(); this.lunge = new Spring(); this.nod = new Spring(); this.gaze = new Spring(); this.shift = new Spring(); this.hips = new Spring(); this.cut = { t: 0, rest: 0, i: 0, at: V(), u: 0, v: 0 }; this.land = 0; this.w = { u: 0, v: 0, au: 0, av: 0 };
    this.phase = 0; this.pos = null; this.off = { u: 0, v: 0, y: 0 }; this.vel = { f: 0, s: 0 }; this.acc = { f: 0, s: 0 }; this.follow = 0; this.t = 0; this.world = new THREE.Matrix4(); this.a = V(); this.b = V(); this.e = V(); for (const l of this.legs) l.at = V(); this.wide = this.frog ? 0.8 : 1; this.q = new THREE.Quaternion();
  }

  // g: hoops.js, m: the match, w: who he is, own: does somebody look through his eyes just now?
  pose(g, m, w, dt, t, own) {
    const { o, frog, a, b, e } = this, u = o.userData, P = m[w], at = (x) => g.at(x.u, x.y, x.v), ball = m.ball, mine = m.has === w, glad = m.phase === 'over' && m.winner === w[0], air = P.y > 0.05, sl = P.slam, bent = !!sl && sl.t < 0 /* he gathers himself for the leap */, mv = P.move, wind = mine ? m.charge || 0 : 0; this.t += dt;
    // where he is. A step that his speed does not explain (a correction from the other end of a connection, a shove) is made good softly
    const O = this.off, was = this.pos, fresh = !was || (m.phase === 'check' && this.phase0 !== 'check') || Math.hypot(P.u - was.u, P.v - was.v) > 2.2; this.pos = { u: P.u, v: P.v, y: P.y }; this.phase0 = m.phase;
    if (fresh || own) O.u = O.v = O.y = 0; else {
      const du = P.u - was.u - P.vu * dt, dv = P.v - was.v - P.vv * dt, dy = P.y - was.y; if (!sl && Math.hypot(du, dv) > 0.025) { O.u = clamp(O.u - du, -0.5, 0.5); O.v = clamp(O.v - dv, -0.5, 0.5); } if (Math.abs(dy) > 7 * dt + 0.04) O.y = clamp(O.y - dy, -0.6, 0.6); const k = Math.exp(-dt * 9); O.u *= k; O.v *= k; O.y *= k;
    }
    // the way he faces, at the pace of a body
    const yaw = Math.PI / 2 - P.face - (P.twist || 0), turn = near(yaw - (this.yaw ?? yaw)), whirl = P.twist || own; const go = fresh || whirl ? turn : clamp(turn * ease(dt, 18), -12 * dt, 12 * dt); this.yaw = near((this.yaw ?? yaw) + go); const spin = dt > 1e-4 && !whirl ? Math.abs(go) / dt : 0;
    const f = Math.PI / 2 - this.yaw, c = Math.cos(f), s = Math.sin(f), V1 = this.vel, A = this.acc, still = P.duty && !(P.vu || P.vv), vf = still ? 0 : P.vu * c + P.vv * s, vs = still ? 0 : P.vu * s - P.vv * c, k = fresh ? 1 : ease(dt, 12), pf = V1.f, ps = V1.s; V1.f += (vf - V1.f) * k; V1.s += (vs - V1.s) * k;
    if (dt > 1e-4) { const n = ease(dt, 9); A.f += (clamp((V1.f - pf) / dt, -16, 16) - A.f) * n; A.s += (clamp((V1.s - ps) / dt, -16, 16) - A.s) * n; }
    // He turns, or stops: the foot on the far side is set down and stays where it is while his body comes round over it
    const R = this.w, C = this.cut, qu = R.u, qv = R.v; C.t -= dt; C.rest -= dt; if (fresh) { R.u = P.vu; R.v = P.vv; R.au = R.av = 0; C.t = 0; } else { R.u += (P.vu - R.u) * k; R.v += (P.vv - R.v) * k; if (dt > 1e-4) { const n = ease(dt, 20); R.au += (clamp((R.u - qu) / dt, -30, 30) - R.au) * n; R.av += (clamp((R.v - qv) / dt, -30, 30) - R.av) * n; } }
    { const sp = Math.hypot(R.u, R.v), ac = Math.hypot(R.au, R.av); if (!own && !air && !sl && !still && !(P.down > 0) && C.t <= 0 && C.rest <= 0 && sp > 1 && ac > 6.5 && R.u * R.au + R.v * R.av < 0.45 * sp * ac) {
      const h = g.at(P.u - R.au / ac, 0, P.v - R.av / ac).sub(g.at(P.u, 0, P.v)), x = h.x * Math.cos(this.yaw) - h.z * Math.sin(this.yaw), z = h.x * Math.sin(this.yaw) + h.z * Math.cos(this.yaw); // where the foot goes, as his body is turned
      C.i = Math.abs(x) > 0.3 ? (x > 0 ? 1 : 0) : Math.cos(this.phase) > 0 ? 0 : 1; C.k = Math.min(1, (ac - 4) / 9); C.t = 0.2; C.rest = 0.42; C.x = x; C.z = z; C.new = true;
    } }
    const cut = C.t > 0 && !air && !sl ? C.k * Math.min(1, C.t / 0.08) : 0;
    const speed = Math.hypot(V1.f, V1.s), step = air ? 0 : Math.min(1, speed / 1.9 + spin * 0.07), fell = clamp(this.fell.to(P.down > 0.35 ? 1 : 0, P.down > 0.35 ? 11 : 6.5, 1, dt), 0, 1);
    const holder = m.has ? m[m.has] : null, foe = holder && m.has[0] !== w[0] ? holder : null, close = foe ? Math.hypot(foe.u - P.u, foe.v - P.v) : 99, box = !!P.box && !air, guard = ((!!foe && (close < 3 || P.stance || P.hands)) || box) && m.phase === 'play' && !air, sw = P.swipe, held = mine && (m.phase === 'check' || m.phase === 'inbound' || m.phase === 'free') && !wind;
    // Weight: the heavy ones lean and straighten up more slowly, and somebody who is run into gives way from the feet up
    const W = this.heft = g.five && ROSTER[w] ? 0.82 + ROSTER[w].skills.strength / 230 : frog ? 0.9 : 1.1; this.felt = Math.max(0, (this.felt || 0) - dt);
    if (!own && !air && this.felt <= 0 && !sl) for (const x of m.ids || ['F', 'D']) {
      const Q = m[x]; if (x === w || teamOf(x) === teamOf(w)) continue; const du = P.u - Q.u, dv = P.v - Q.v, d = Math.hypot(du, dv) || 1; if (d > 0.92) continue; const hit = ((Q.vu - P.vu) * du + (Q.vv - P.vv) * dv) / d; if (hit < 0.9) continue;
      const n = Math.min(1, hit / 5) / W, h = g.at(P.u + du / d, 0, P.v + dv / d).sub(g.at(P.u, 0, P.v)), a1 = Math.atan2(h.x, h.z) - this.yaw; this.pitch.v += Math.cos(a1) * 7 * n; this.roll.v -= Math.sin(a1) * 7 * n; this.hips.v += (Math.sin(a1) >= 0 ? 1 : -1) * 4.2 * n; this.low.v += 1.7 * n; this.felt = 0.5; this.hurt = n; break;
    }
    const brake = air || fresh ? 0 : clamp((-A.f - 4) / 9, 0, 1) * Math.min(1, speed / 1.5); // he stops hard: one foot goes out ahead, and his weight stays behind it
    // how low he goes: guarding, with the ball, before a jump, and after one
    const reel = this.felt > 0.12 && !own ? (this.hurt || 0) * Math.min(1, (this.felt - 0.12) / 0.12) : 0; // he has just been run into
    const heavy = clamp((W - 0.98) / 0.3, 0, 1);
    if (this.wasUp && !air) { const v = Math.abs(this.vy || 0); this.low.v += Math.min(3.6, 0.5 + v * (0.34 + 0.12 * heavy)); this.land = Math.min(1, 0.25 + v / 7); } else this.land = Math.max(0, this.land - dt / (0.38 * W)); if (!this.wasUp && air && !fresh && !own) { this.low.v += 1.6; this.rose = 0; } this.rose = (this.rose ?? 1) + dt; this.wasUp = air; const waits = !own && !air && !sl && !m.has && m.phase === 'play' && !!m.shot?.touched && ball.vy < 0 && ball.y > 1.2 && Math.hypot(ball.u - P.u, ball.v - P.v) < 1.5; /* under a rebound: down into his knees before he goes up */ if (dt > 1e-4) this.vy = was ? (P.y - was.y) / dt : 0; const leg = this.legs[0].long, light = frog || W < 1.06 ? 1 : 0, sag = P.stun > 0.05 && !(P.down > 0) && !air ? Math.min(1, Math.abs(V1.s) / 1.4) : 0, /* thrown off his balance */ k2 = mv ? (mv.secs ? Math.sin(Math.min(1, mv.t / mv.secs) * Math.PI) : 0.6) : 0;
    let low = air ? -0.05 : bent ? 0.48 : waits ? 0.34 : box ? 0.32 : P.stance ? 0.34 : P.hands ? 0.08 : wind ? 0.36 * (1 - clamp(wind * (m.versus || mine && !P.wind ? 2.8 : 4) - 0.25, 0, 1)) /* down into his knees, and up through them */ : mv ? (mv.name === 'hesi' ? 0.26 - 0.24 * k2 : 0.34 - 0.1 * k2) : P.post ? 0.22 : guard ? (foe?.wind > 0 || m.charge > 0 ? 0.27 : 0.19) : mine && m.phase === 'play' ? 0.13 : 0.05 + 0.05 * step; low += brake * 0.18 + sag * 0.12 + cut * 0.2 + reel * 0.16 + (air ? 0 : this.land * 0.3); if (sw && !air && !own) low = Math.max(low, 0.26); low = clamp(this.low.to(low * leg, 15 / W, 0.62, dt), -0.12 * leg, 0.54 * leg) + (1 - fell) * step * (0.045 + 0.035 * heavy) * leg * Math.cos(2 * this.phase);
    // how he leans: into where he is going, against it when he stops, and as each move asks for it
    const side = mv?.side || 1; let pitch = clamp(V1.f * 0.036 + A.f * 0.02, -0.28, 0.34) + (box ? -0.12 : P.hands ? 0.02 : guard ? 0.1 : 0) + (sl ? 0.08 : 0) + (bent || waits ? 0.1 : 0) + (air ? 0 : this.land * 0.2) + (P.stun > 0.05 && !(P.down > 0) ? 0.12 : 0) + (P.post && !wind ? -0.14 : 0), roll = clamp(-V1.s * 0.022 - A.s * 0.024, -0.3, 0.3);
    if (wind && m.style === 'fade' && air) pitch = -0.28; if (mv) { pitch += mv.name === 'back' ? -0.16 : mv.name === 'hesi' ? 0.12 - 0.3 * k2 : 0.12; roll += ({ cross: 0.42, behind: 0.34, spin: 0.14, legs: 0.08, inout: 0.24 }[mv.name] || 0) * side * (mv.secs && mv.name !== 'spin' ? (mv.t / mv.secs < 0.3 ? -0.7 /* his shoulder says one way */ : 1) : k2); } if (sag) { roll -= Math.sign(V1.s) * 0.3 * sag; pitch -= 0.12 * sag; } if (!frog) roll += Math.sin(this.phase) * 0.05 * heavy * step; // the heavy ones rock from foot to foot
    if (sw && !own) { const h = at(sw), to = Math.atan2(h.x - o.position.x, h.z - o.position.z) - this.yaw; this.lunge.to(air ? 0.12 : 0.3, 24, 0.9, dt); pitch += Math.cos(to) * (air ? 0.2 : 0.4); roll -= Math.sin(to) * 0.3; /* his whole body goes after it */ } else this.lunge.to(0, 12, 1, dt);
    pitch = this.pitch.to(own ? pitch * 0.2 : pitch, 12 / W, 0.72, dt); roll = this.roll.to(own ? 0 : roll, 11 / W, 0.7, dt) + Math.sin(this.t * 1.3 + this.legs[0].long * 40) * 0.012 * (1 - step); const back = frog ? -1.25 : -0.3;
    // the hips: over the one foot, then over the other in a dribble move; from step to step; and round with the ball in a layup
    { const q = mv && mv.secs ? mv.t / mv.secs : 0, go = mv && { cross: 1, behind: 0.85, legs: 0.6, inout: 0.8, hesi: 0.25 }[mv.name] || 0, lay = sl && !bent && sl.style === 'layup' ? Math.sin(Math.min(1, sl.t) * Math.PI) * (sl.how === 'reverse' ? -1 : 1) * (sl.aim ?? sl.side ?? 1) : 0;
      this.shift.to(own ? 0 : (go * (q < 0.35 ? -0.2 : 0.24) * side + (C.t > 0 && cut ? -Math.sign(C.x) * Math.min(1, Math.abs(C.x)) * 0.1 * cut : 0)) * leg - (air ? 0 : Math.sin(this.phase) * 0.045 * step * leg), 17 / W, 0.75, dt);
      this.hips.to(own ? 0 : go * (q < 0.35 ? 0.35 : -0.4) * side + lay * 0.62, 14 / W, 0.7, dt); if (lay && !own) roll -= lay * 0.16; }
    const drop = low * (1 - fell) + this.sit * fell; o.position.copy(g.at(P.u + O.u + c * this.lunge.x, Math.max(0, P.y + O.y), P.v + O.v + s * this.lunge.x)); if (glad) o.position.y += Math.abs(Math.sin(t * 7)) * 0.14; const ground = o.position.y;
    this.world.makeRotationY(this.yaw).setPosition(o.position); o.position.x += Math.cos(this.yaw) * this.shift.x * (1 - fell); o.position.z -= Math.sin(this.yaw) * this.shift.x * (1 - fell); o.position.y += (frog ? 0.16 * fell : 0) - drop; o.rotation.set(lerp(pitch, back, fell), this.yaw + Math.sin(this.phase) * 0.1 * step + clamp(this.hips.x, -0.8, 0.8) * (1 - fell), roll * (1 - fell));
    // the head: at the ball, or where he is going, and level while the body leans
    if (!frog) {
      const to = mine ? null : at(ball), look = to ? near(Math.atan2(to.x - o.position.x, to.z - o.position.z) - this.yaw) : clamp(-V1.s * 0.12, -0.3, 0.3) + Math.sin(this.t * 0.9) * 0.18 * (1 - step), lift = to ? clamp((to.y - ground - 1) * 0.16, -0.12, 0.4) : wind || sl ? 0.3 : 0.05; animateResident(o, t, dt, { joy: 0 }); u.model.position.y = (u.raise - u.base) * u.scale; u.neck.rotation.x += this.nod.to(-lift - pitch * 0.7 * (1 - fell) + 0.2 * fell, 10, 1, dt); u.neck.rotation.y += this.gaze.to(clamp(Math.abs(look) > 2.2 ? 0 : look, -0.75, 0.75), 9, 1, dt) - u.look; u.neck.rotation.z -= roll * 0.6;
    } else { const q = clamp(1 - this.low.v * 0.05 - low * 0.12 / leg, 0.9, 1.08); o.scale.set(2 - q > 0 ? 1 / Math.sqrt(q) : 1, q, 1 / Math.sqrt(q)); }
    o.updateMatrixWorld(true);

    // the feet
    const long = clamp(0.36 + speed * 0.045, 0.4, 0.6) * (light ? 0.86 : heavy ? 0.95 : 1.12); this.phase += dt * (speed + spin * 0.1) * 0.85 / long / leg; /* longer steps, not only quicker ones */ const dl = Math.max(speed, 0.6), df = V1.f / dl, ds = V1.s / dl, wide = box || P.stance ? 0.17 : sag || reel > 0.2 ? 0.14 : this.land > 0.15 && !air ? 0.12 : mv ? 0.13 : guard || mine || mv || P.post ? 0.045 : 0.012, stride = long * leg * step;
    this.legs.forEach((l, i) => {
      const x = i ? 1 : -1, ph = this.phase + i * Math.PI, fore = Math.cos(ph) * stride, up = Math.max(0, -Math.sin(ph)) * 0.3 * leg * step; let what = 'floor'; a.copy(l.foot); a.x += x * wide + ds * fore * 0.75; a.z += df * fore; a.y += up; if (brake && i === (this.plant ??= Math.cos(this.phase) > 0 ? 0 : 1)) { a.z += brake * 0.32 * leg * df; a.x += brake * 0.32 * leg * ds; a.y -= up * brake * 0.7; } if (!brake) this.plant = undefined;
      if (cut && i === C.i) { if (C.new) { C.new = false; b.copy(l.foot); b.x += C.x * 0.42 * leg; b.z += C.z * 0.42 * leg; C.at.copy(b.applyMatrix4(this.world)); } what = 'plant'; b.copy(C.at).applyMatrix4(e2.copy(this.world).invert()).sub(l.foot); b.y = 0; b.clampLength(0, 0.6 * leg); a.copy(l.foot).add(b); }
      if (sl && !bent) { what = 'slam'; const one = sl.style === 'frog' || i === (sl.side > 0 ? 1 : 0); a.copy(l.foot); a.y += (one ? 0.62 : 0.06) * leg; a.z += (one ? 0.35 : -0.4) * leg; if (sl.style === 'frog') a.x += x * 0.3 * leg; } else if (air) { what = 'air'; const rise = clamp((this.vy || 0) / 4, -1, 1); a.copy(l.foot); a.y += (0.2 + 0.14 * rise + (i ? 0.08 : 0)) * leg; a.z -= (0.16 + 0.2 * rise + (i ? 0.12 : 0)) * leg; if (this.rose < 0.12 && !own) { a.copy(l.foot); a.y -= Math.min(P.y, 0.3 * leg); } /* he pushes himself off: the feet leave the floor last */ }
      if (fell > 0.01) { what = 'down'; a.applyMatrix4(this.world); b.copy(l.fallen).applyMatrix4(o.matrixWorld); a.lerp(b, fell); b.copy(a); a.applyMatrix4(e2.copy(this.world).invert()); }
      const p = l.glide.to(a, what, dt, fresh); b.copy(p).applyMatrix4(this.world); if (!air && fell < 0.5) b.y = Math.max(b.y, ground + this.floor); l.at.copy(b); l.outer.parent.worldToLocal(b).sub(l.outer.position); e.set(x * 0.18, 0.1, 1); l.reach(b, e, 1.35);
    });

    // the hands. `to`: a place on the court; `way`: a direction from the shoulder, in lengths of his arm
    if (wind || (mine && sl)) this.follow = 0.7; else this.follow = Math.max(0, this.follow - dt); const hangs = m.phase === 'scored' && g.dunked === w && P.y > 0.7, hand = P.hand > 0 ? 1 : 0;
    if (sw && !this.sw) { a.copy(at(sw)); o.worldToLocal(a); this.with = Math.abs(a.x) < 0.04 ? 1 - hand : a.x > 0 ? 1 : 0; } this.sw = !!sw; const one = sl ? sl.style !== 'two' : m.style === 'floater' || m.style === 'hook', B = at(ball), dist = Math.hypot(ball.u - P.u, ball.v - P.v), swing = (i) => -Math.cos(this.phase + i * Math.PI) * step, coming = m.pass && m.pass.to === w && !m.has;
    this.arms.forEach((l, i) => {
      const x = i ? 1 : -1, main = i === hand; let what, most = 1.45, place = false; const way = (n, kx, ky, kz) => { what = n; a.set(x * kx, ky, kz).multiplyScalar(l.long); }, touch = (n, p, r = 0.1) => { what = n; place = true; most = 2.3; a.copy(p); if (r) { b.copy(l.joint).applyMatrix4(o.matrixWorld).sub(a); a.addScaledVector(b, r / Math.max(b.length(), r)); } };
      if (sw && i === this.with) { touch('swipe', at(sw), 0.02); most = 3.2; }
      else if (sw && !own && !air && !mine) way('away', 0.85, -0.2, -0.6); // the other arm goes back
      else if (hangs && (main || g.style === 'two')) { const far = w[0] === 'D' && m.five ? 25.5 : 0, h = P.face + Math.PI + x * 0.2; touch('rim', g.at(far + 0.2286 * Math.cos(h), 3.07, 0.2286 * Math.sin(h)), 0); }
      else if (glad) way('glad', 0.45 + Math.sin(t * 9 + i) * 0.2, 1.1, 0.15);
      else if (mine && (wind || sl || held)) { if (one && !main && !held) way('off', 0.75, 0.25, 0.55); else if (own && !frog && !main && !held) way('aside', 0.8, -0.15, 0.6); /* a thick arm across the picture would hide the basket from himself */ else { b.set(held || sl || !main ? x * 0.09 : 0, held ? 0 : main && !sl ? -0.08 : -0.03, held || sl ? 0 : main ? -0.06 : 0.02).applyAxisAngle(UP, this.yaw).add(B); touch(held ? 'hold' : 'lift', b.clone(), 0.05); } }
      else if (mine && main) { b.copy(B); b.y = Math.max(B.y + 0.1, ground + l.joint.y - drop - l.long * 1.15); touch('dribble', b.clone(), 0.02); }
      else if (mine) { if (mv) way('move', 0.85, -0.25, 0.45); else way('shield', 0.75, -0.3 + Math.abs(swing(i)) * 0.1, 0.45 + swing(i) * 0.3); }
      else if (this.follow > 0 && !m.has && !(this.land > 0.25)) way('follow', main ? 0.06 : 0.6, main ? 1.22 : 0.35, main ? 0.62 : 0.6); // the shooting arm stays up, straight, the other one drops
      else if (coming || (!m.has && !air && m.phase === 'play' && dist < 1.5)) { b.copy(l.joint).applyMatrix4(o.matrixWorld); e.copy(B).sub(b); const d = e.length(); e.multiplyScalar(Math.min(1, l.long * 1.15 / Math.max(d, 1e-3))); b.add(e); b.x += Math.cos(this.yaw) * x * 0.1; b.z -= Math.sin(this.yaw) * x * 0.1; touch('catch', b.clone(), 0); }
      else if (air && m.phase === 'play') { if (dist < 1.7 && (i === (foe ? this.with ?? hand : hand) || (!m.has && dist < 0.9))) { b.copy(l.joint).applyMatrix4(o.matrixWorld); e.copy(B).sub(b); e.y = Math.max(e.y, 0.25); e.setLength(Math.min(e.length(), l.long * 1.5)); touch('up', b.add(e).clone(), 0); } else way('jump', 0.4, 1.15, 0.35); }
      else if (P.down > 0.35) way('fall', 0.8, -0.35, -0.6);
      else if (box) way('box', 1.05, 0, -0.25);
      else if (P.hands) way('contest', 0.22 + 0.08 * Math.sin(this.t * 6 + i * 2), 1.2, 0.42);
      else if (reel > 0.25 && !mine) way('reel', 1, 0.35 + x * 0.15, 0.3); // thrown back, arms up
      else if (this.land > 0.3 && !mine && !m.pass) way('brace', 0.8, -0.45, 0.45);
      else if (sag > 0.2) way('sway', 1.05, i === (V1.s > 0 ? 1 : 0) ? 0.55 : -0.2, 0.1); // arms out, to stay on his feet
      else if (guard) { const high = foe.wind > 0 || m.charge > 0; if (high && close < 1.8 && main) way('contest', 0.25, 1.2, 0.45); else way('guard', 0.92, 0.05 + Math.sin(this.t * 3.1 + i * 2.2) * 0.1, 0.5 + Math.sin(this.t * 2.3 + i) * 0.08); }
      else way('run', 0.42 + 0.12 * (1 - step), -0.72 + 0.22 * step + Math.max(0, swing(i)) * 0.25, 0.22 + swing(i) * clamp(0.4 + speed * 0.12, 0.45, 1.05));
      // from the shoulder, as his body is turned: that is what glides
      b.copy(l.joint).applyMatrix4(o.matrixWorld); if (place) a.sub(b).applyAxisAngle(UP, -this.yaw); a.clampLength(0, most * l.long); /* no farther than he can stretch */ const p = l.glide.to(a, what, dt, fresh, what === 'swipe' ? 38 : place ? 16 : 11); l.most = most; l.outer.parent.getWorldQuaternion(this.q).invert(); b.copy(p).applyAxisAngle(UP, this.yaw).applyQuaternion(this.q).divideScalar(this.scale); e.set(x * 0.75, -0.65, -0.45); l.reach(b, e, most); if (sw && i === this.with) { (this.tip ??= new THREE.Vector3()).copy(p).clampLength(0, most * l.long).applyAxisAngle(UP, this.yaw).add(b.copy(l.joint).applyMatrix4(o.matrixWorld)); o.parent?.worldToLocal(this.tip); }
    });
  }
}
const e2 = new THREE.Matrix4();
