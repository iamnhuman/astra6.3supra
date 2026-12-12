// Body coordinates have the wake pointing down positive Z. Pressure gradually
// bends the initial radial flight into the wake, faster for lighter flakes.
attribute vec4 launch;
attribute vec3 slowLaunch;
attribute vec4 impulse;
uniform float motion;
vec3 trajectory(float t) {
    float drag = 1.85-.65*impulse.w;
    vec3 origin = motion < .5 ? slowLaunch : launch.xyz;
    return origin + impulse.xyz*t/(1.+.39*t)
         + vec3(0.,-.36,1.43*drag)*t*t;
}
