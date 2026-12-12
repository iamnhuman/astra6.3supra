attribute vec4 launch, impulse;
uniform mat3 skyBasis, impactBasis;
uniform vec2 extent;
uniform float heightKm, splitTime, splitSeed;
// Temperature, rock size class, material phase and seconds since ejection.
flat varying vec4 thermal;
#ifdef TRAIL
varying vec2 vTrail;
varying float vFade;
#else
varying vec3 vLocal, vPoint;
#endif

vec3 eyeSpace(vec3 p) {
    return (impactBasis*p-vec3(0.,1.+heightKm/6371.,0.))*skyBasis;
}

// A short vent impulse decays after release. Both ends of the wake follow
// the same curve as the stone. The derivative at launch is the face velocity.
vec3 path(float t, vec3 gravity, vec3 kick) {
    return launch.xyz + (impulse.xyz + t*gravity + kick*(t/(t+.21)))*t;
}

void main() {
    float age = splitTime-launch.w;
    float id = float(gl_InstanceID)+.37*splitSeed;
    vec3 seed = fract((id+.5)*vec3(.75487767,.5698403,.438117));
    // Needle sparks along the advancing fault, chunks of crust during
    // separation, then slower, more massive knots of the exposed mantle.
    float mass = smoothstep(.0011,.014,impulse.w);
    float vent = smoothstep(2.2,2.87,launch.w);
    float life = .69+1.42*seed.x+1.78*mass+.29*vent;
    float end = (1.-smoothstep(.73*life,life,age))*(1.-smoothstep(5.68,6.35,splitTime));
    if (age<=0. || end<=0.) {
        gl_Position = vec4(2.,2.,2.,1.);
        return;
    }
    float appear = smoothstep(0.,.026+.077*mass,age);
    float rate = mix(1.64,.49,mass)*mix(.79,1.19,seed.y);
    float heat = (.89+.21*seed.z+.13*vent)*exp(-age*rate);
    thermal = vec4(heat*end*appear,mass,seed.z,age);
    vec3 normalDir = normalize(launch.xyz);
    vec3 gravity = -.029*normalDir;
    vec3 kick = (.022+.078*vent)*(1.-.6*mass)*(normalDir+seed-.5);
    vec3 head = path(age,gravity,kick);
    vec3 eye = eyeSpace(head);
    if (eye.z>=-.008) {
        gl_Position = vec4(2.,2.,2.,1.);
        return;
    }
    // Individual sizes vary at each split while preserving the distinction
    // between specks and boulders. Cap projected size during close passes.
    float bulk = mix(1.47,3.09,mass)*(.78+.48*seed.y+.23*vent);
    float radius = min(impulse.w*bulk,-eye.z*(.021+.031*mass))*end*appear*smoothstep(.008,.024,-eye.z);
#ifdef TRAIL
    float lag = min(age,.058+.178*seed.z+.088*mass)*uv.y;
    vec3 old = eyeSpace(path(age-lag,gravity,kick));
    float visibility = smoothstep(.008,.035,min(-old.z,-eye.z));
    if (old.z>-.008) old = mix(eye,old,clamp((-.008-eye.z)/(old.z-eye.z),0.,1.));
    // At the head old and eye coincide. Use the tangent there, too, to
    // keep the strip winding stable over an entire pass across the lens.
    vec3 velocity = impulse.xyz+2.*age*gravity+kick*(1.-.0441/((age+.21)*(age+.21)));
    vec3 tangent = (impactBasis*velocity)*skyBasis;
    vec2 axis = tangent.xy*(-eye.z)+tangent.z*eye.xy;
    vec2 across = normalize(vec2(-axis.y,axis.x)+vec2(.000001,0.));
    float width = max(radius*(1.85+.66*mass),-eye.z*.0015);
    float side = position.x*width*(1.-.63*uv.y);
    float drift = sin(uv.y*6.+seed.y*15.-3.*age)*width*.29*uv.y;
    vFade = visibility;
    eye = old;
    eye.xy += across*(side+drift);
    vTrail = vec2(position.x,uv.y);
#else
    // Work in rest coordinates. Warping shared vertices keeps the shell
    // closed and lets the hot fissures rotate with the newly exposed sides.
    float spin = age*(2.6+6.9*seed.y)*(1.4-.89*mass);
    vec3 axis = normalize(seed-.5+vec3(.027,0.,.032));
    vec3 p = position;
    float crease = sin(dot(p,vec3(5.1,8.4,4.5))+seed.z*17.);
    float facet = dot(p,axis);
    p *= 1.+.22*crease+.14*abs(facet)-.23*smoothstep(.37,.85,facet);
    p *= mix(vec3(.62,.9,.54),vec3(1.13,1.55,1.02),seed);
    vLocal = p;
    p = p*cos(spin)+cross(axis,p)*sin(spin)+axis*dot(axis,p)*(1.-cos(spin));
    vPoint = impactBasis*(head+radius*p);
    eye = (vPoint-vec3(0.,1.+heightKm/6371.,0.))*skyBasis;
#endif
    float w = -eye.z;
    gl_Position = vec4(eye.xy/extent,1.00005*w-.002,w);
}
