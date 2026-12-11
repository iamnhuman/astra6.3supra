// Body coordinates have the wake pointing down positive Z. Pressure gradually
// bends the initial radial flight into the wake, faster for lighter flakes.
attribute vec4 launch;
attribute vec4 impulse;
vec3 trajectory(float t) {
    float drag = 1.85-.65*impulse.w;
    return launch.xyz + impulse.xyz*t/(1.+.39*t)
         + vec3(0.,-.36,1.43*drag)*t*t;
}
