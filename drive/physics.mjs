import R from "@dimforge/rapier3d-compat";
import { remapClamp } from "./maths.mjs";
const vec = (x = 0, y = 0, z = 0) => ({ x, y, z });
const yaw = (a) => ({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) });
export const init = () => R.init();
export const step = 1 / 90;
export function islandPhysics(obstacles, cones, wheels, pierEnd = 148) {
  const world = new R.World(vec(0, -18));
  world.timestep = step;
  function block(x, y, z, w, h, d) {
    return world.createCollider(
      R.ColliderDesc.cuboid(w, h, d).setTranslation(x, y, z).setFriction(0.35),
    );
  }
  block((36 + pierEnd) / 2, -0.49, 0, (pierEnd - 36) / 2, 0.5, 7);
  block(0, -0.49, 11, 36, 0.5, 24);
  for (let o of obstacles) {
    const height = o.d < 0.2 ? 1.1 : o.d === 0.6 ? 0.74 : 3;
    block(o.x, height / 2, o.z, o.w, height / 2, o.d);
  }
  for (let s of [-1, 1]) {
    let a = -s * 0.25;
    block(s * 6, 0.52, 23, 2.45, 0.1, 2.5).setRotation({
      x: 0,
      y: 0,
      z: Math.sin(a / 2),
      w: Math.cos(a / 2),
    });
  }
  const chassis = world.createRigidBody(
    R.RigidBodyDesc.dynamic()
      .setCanSleep(false)
      .setCcdEnabled(true)
      .setAngularDamping(2.6)
      .setLinearDamping(0.24),
  );
  world.createCollider(
    R.ColliderDesc.cuboid(1.85, 0.36, 0.96)
      .setMass(120)
      .setFriction(0.1)
      .setRestitution(0.08),
    chassis,
  );
  world.createCollider(
    R.ColliderDesc.cuboid(0.95, 0.34, 0.82)
      .setTranslation(-0.25, 0.68, 0)
      .setMass(6),
    chassis,
  );
  // Four suspension rays, local X forward, Y up. Wheel order follows the island mesh.
  const drive = world.createVehicleController(chassis);
  drive.indexUpAxis = 1;
  drive.setIndexForwardAxis = 0;
  wheels.forEach(({ position: p }, i) => {
    drive.addWheel(vec(p.x, 0.12, p.z), vec(0, -1), vec(0, 0, 1), 0.54, 0.48);
    drive.setWheelSuspensionStiffness(i, 55);
    drive.setWheelSuspensionCompression(i, 6);
    drive.setWheelSuspensionRelaxation(i, 4.6);
    drive.setWheelMaxSuspensionTravel(i, 0.34);
    drive.setWheelFrictionSlip(i, 2.2);
    drive.setWheelSideFrictionStiffness(i, 1.25);
  });
  for (let c of cones) {
    c.rb = world.createRigidBody(
      R.RigidBodyDesc.dynamic().setAngularDamping(0.6).setLinearDamping(0.35),
    );
    world.createCollider(
      R.ColliderDesc.cuboid(0.39, 0.06, 0.39)
        .setTranslation(0, 0.06, 0)
        .setMass(1.8),
      c.rb,
    );
    world.createCollider(
      R.ColliderDesc.cone(0.4, 0.32).setTranslation(0, 0.45, 0).setMass(0.7),
      c.rb,
    );
  }
  let steering = 0,
    airtime = 0,
    cool = 0;
  function park(b, p, a = 0) {
    b.setTranslation(p, true);
    b.setRotation(yaw(a), true);
    b.setLinvel(vec(), true);
    b.setAngvel(vec(), true);
  }
  function reset(x = 0, z = 0) {
    park(chassis, vec(x, 0.85, z), 0);
    cones.forEach((c) => park(c.rb, c.origin));
    steering = airtime = cool = 0;
    world.step();
  }
  reset();
  function tick(throttle, turn, boost, brake, jump, lift) {
    const q = chassis.rotation(),
      v = chassis.linvel();
    const forward =
      (1 - 2 * (q.y * q.y + q.z * q.z)) * v.x +
      2 * (q.x * q.z - q.w * q.y) * v.z;
    const max = throttle < 0 ? 9 : boost ? 24 : 14;
    const force =
      brake || !throttle
        ? 0
        : throttle *
          remapClamp(forward * throttle, max - 4, max, boost ? 810 : 540, 0);
    steering +=
      (turn * remapClamp(Math.abs(forward), 3, 21, 0.57, 0.17) - steering) *
      0.13;
    let grounded = false;
    wheels.forEach(({ position: p }, i) => {
      drive.setWheelSteering(i, p.x > 0 ? steering : 0);
      drive.setWheelEngineForce(i, force);
      drive.setWheelBrake(i, brake ? 16 : throttle ? 0 : 7.5);
      drive.setWheelSuspensionRestLength(i, lift ? 0.82 : 0.54);
      grounded ||= drive.wheelIsInContact(i);
    });
    drive.updateVehicle(step);
    cool -= step;
    if (jump && grounded && cool <= 0) {
      chassis.setLinvel(vec(v.x, 8, v.z), true);
      cool = 0.55;
    }
    world.step();
    airtime = grounded ? 0 : airtime + step;
    const p = chassis.translation();
    if (
      airtime > 2 ||
      p.y < -2 ||
      (!(p.x > 24 && p.x < pierEnd && Math.abs(p.z) < 7) &&
        Math.hypot(
          Math.max(0, Math.abs(p.x) - 24),
          Math.max(0, Math.abs(p.z - 11.5) - 13),
        ) > 8.4)
    )
      reset();
    return { speed: forward, grounded, steering };
  }
  return { tick, reset, chassis, drive };
}
