// =====================================================================================================================
//  BUILD-YOUR-OWN VEHICLE  -  a complete example: a little pick-up truck built from boxes and cylinders.
//  Copy it, change it, then in  custom/vehicles.js:   import { buildPickup } from './_vehicle_template.js';   and set   car: { ...BASE, build: buildPickup }
//  (files starting with _ are never loaded by themselves)
//
//  The rules:  +x is forward, +y is up, +z is right.  The origin is on the ground in the middle of the wheels.
//  Wheels: groups named wheel_fl wheel_fr wheel_rl wheel_rr, with their origin at the centre of the wheel. The game turns the front ones, spins all of them
//  and moves them with the suspension.   Wheel radius of the car's physics is 0.41 m, wheelbase 2.4 m, track 1.7 m.
// =====================================================================================================================
export function buildPickup({ THREE, mat, box, cyl, wheel }) {
  const g = new THREE.Group();
  const paint = mat(0xc4472b, { metalness: 0.35, roughness: 0.4 }), dark = mat(0x22262b), glass = mat(0x9fc0c8, { roughness: 0.05, transparent: true, opacity: 0.45 }), rim = mat(0xb9bec4, { metalness: 0.8, roughness: 0.3 });
  g.add(box(4.0, 0.55, 1.75, 0, 0.78, 0, paint));                   // lower body
  g.add(box(1.7, 0.6, 1.6, 0.55, 1.32, 0, paint));                  // cab
  g.add(box(1.5, 0.45, 1.64, 0.62, 1.34, 0, glass));                // windows
  g.add(box(1.45, 0.1, 1.5, -1.25, 1.12, 0, dark));                 // load bed floor
  for (const s of [-1, 1]) g.add(box(1.5, 0.35, 0.08, -1.25, 1.3, s * 0.82, paint));
  g.add(box(0.1, 0.35, 1.6, -2.0, 1.3, 0, paint));
  g.add(box(0.12, 0.18, 1.7, 2.05, 0.6, 0, dark), box(0.12, 0.18, 1.7, -2.05, 0.6, 0, dark));   // bumpers
  for (const [n, x, z] of [['wheel_fl', 1.22, -0.86], ['wheel_fr', 1.22, 0.86], ['wheel_rl', -1.2, -0.86], ['wheel_rr', -1.2, 0.86]]) g.add(wheel(n, 0.41, 0.3, x, 0.41, z, dark, rim));
  return g;
}
