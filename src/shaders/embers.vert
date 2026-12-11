attribute vec4 seed;
uniform float elapsed, heat, breakup;
varying vec3 vEmission;
varying vec2 vCorner;

void main(){
    // Short-lived sparks peel off the shock front. A second group of larger,
    // incandescent fragments leaves the body only when it breaks up.
    bool fragment = seed.w > .76;
    float age = fragment ? (elapsed - 4.5 - seed.x*.95) / (.7 + seed.z*.98)
                         : fract(elapsed * (1.15+seed.z*1.38) + seed.x);
    float t = clamp(age,0.,1.);
    float angle = seed.y * 6.2831853;
    vec2 dir = vec2(cos(angle),sin(angle));
    float r = fragment ? .25 + t*(1.4+seed.w*2.9) : .89 + .22*seed.z + t*(.5+seed.w*2.);
    float z = fragment ? (seed.x-.5)*4.2 + t*(2.+6.*seed.z) : -2.2 + t*(4.2+seed.w*12.);
    vec3 p = vec3(dir*vec2(1.,.7)*r,z);
    p.y += sin(t*7.+angle)*.1*t - .16;
    vec3 velocity = vec3(dir*(fragment ? 2.8 : .6),fragment ? 4.7 : 9.);
    vec4 v = modelViewMatrix*vec4(p,1.);
    vec2 tangent = (modelViewMatrix*vec4(velocity,0.)).xy;
    tangent = normalize(tangent+vec2(.0001));
    float h = fragment ? .045+seed.z*.14 : .038+seed.z*.19;
    float w = fragment ? h*.4 : .004+seed.w*.01;
    if (fragment) {
        float spin = t*(seed.y*15.+5.);
        tangent = mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*tangent;
    }
    v.xy += (h*position.y*tangent + w*position.x*vec2(-tangent.y,tangent.x))*(1.-.7*t);
    float intensity = smoothstep(0.,.1,t)*(1.-smoothstep(.45,1.,t));
    intensity *= fragment ? 1. : heat*(1.-breakup);
    vEmission = mix(vec3(4.,1.8,.24),vec3(1.8,.045,.003),t)*intensity;
    vCorner = position.xy;
    gl_Position = projectionMatrix*v;
}
