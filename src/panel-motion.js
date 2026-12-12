// All entry effects use simulation seconds. Sampling a pose at an earlier
// time keeps the smoke and glowing droplets in place while a panel turns.
export const CHASSIS_END = 6.2
export const REDUCED_MOTION = .3

export function panelPose({start,speed,spin,release},time,motion,out) {
  const t=Math.max(0,time-release)*motion
  // Integrate lateral drag separately from the accelerating slipstream.
  const travel=Math.log1p(.63*t)/.63
  out.position.copy(start).addScaledVector(speed,travel)
  out.position.z-=.47*t*t
  out.position.y-=.16*t*t
  out.rotation.set(travel*spin[0],travel*spin[1],travel*spin[2])
}
