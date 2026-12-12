attribute vec4 seed;
uniform float elapsed, heat, breakup;
#ifndef TRAIL
uniform float motion;
#endif
varying vec3 vEmission;
varying vec2 vCorner;

void main() {
    float phase = elapsed*motion;
    float angle = seed.y*6.2831853;
    vec2 dir = vec2(cos(angle),sin(angle));
    vec3 p, velocity;
    float power, t;
#ifdef TRAIL
    // Sample the shard a short time ago. Fine droplets lose speed to the
    // airstream sooner, leaving an accelerating tail along its curved track.
    float age = elapsed-launch.w;
    float span = .16+.21*seed.w;
    t = fract(age/span+seed.x);
    float lag = t*span;
    float birth = age-lag;
    velocity = impulse.xyz*.68 + vec3(dir*(.13+.63*seed.z),3.4+4.7*seed.w);
    p = trajectory(max(0.,birth)*motion) + velocity*lag*motion;
    power = smoothstep(0.,.04,birth)*(1.-smoothstep(.41,1.,birth/impulse.w));
    power *= 1.-smoothstep(6.7,6.94,elapsed);
#else
    // Ramp up from the bow shock, then thin out as the vehicle separates.
    t = fract(phase*(1.15+seed.z*1.38)+seed.x);
    vec2 normalXY = dir*vec2(1.,.7);
    float drift = .43+1.7*seed.w;
    velocity = vec3(normalXY*drift,5.+seed.w*11.);
    p = vec3(normalXY*(.85+.25*seed.z),-2.22) + velocity*t;
    p.y += sin(t*7.+angle)*.084*t-.16;
    power = heat*(1.-breakup);
#endif
    vec4 view = modelViewMatrix*vec4(p,1.);
    vec2 tangent = normalize((modelViewMatrix*vec4(velocity,0.)).xy+vec2(.0001));
    float h = (.038+.19*seed.z)*motion;
    float w = .004+.008*seed.w;
    view.xy += (h*position.y*tangent+w*position.x*vec2(-tangent.y,tangent.x))*(1.-.64*t);
    power *= smoothstep(0.,.09,t)*(1.-smoothstep(.36,1.,t))*(.44+.56*motion);
    vEmission = mix(vec3(4.3,1.84,.32),vec3(1.41,.042,.003),t)*power;
    vCorner = position.xy;
    gl_Position = projectionMatrix*view;
}
