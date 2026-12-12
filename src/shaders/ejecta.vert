attribute vec4 launch, impulse;
uniform mat3 skyBasis, impactBasis;
uniform vec2 extent;
uniform float heightKm, splitTime, splitSeed;
varying float vHeat;
#ifdef TRAIL
varying vec2 vTrail;
#else
varying vec3 vLocal, vPoint;
#endif

vec3 eyeSpace(vec3 p) {
    return (impactBasis*p-vec3(0.,1.+heightKm/6371.,0.))*skyBasis;
}

void main() {
    float age = splitTime-launch.w;
    // The launch positions already carry the rotation of the plate at birth.
    // Each stone and its hot wake share exactly the same ballistic path.
    float id = float(gl_InstanceID)+.37*splitSeed;
    vec3 seed = fract((id+.5)*vec3(.75487767,.5698403,.438117));
    float mass = sqrt(min(1.,impulse.w*40.));
    float life = .58+1.29*seed.x+1.54*mass;
    float end = (1.-smoothstep(.67*life,life,age))*(1.-smoothstep(5.68,6.35,splitTime));
    if (age<=0. || end<=0.) {
        gl_Position = vec4(2.,2.,2.,1.);
        return;
    }
    float appear = smoothstep(0.,.026+.052*mass,age);
    float heat = (.72+.5*seed.y)*exp(-age*(2.21-1.4*mass));
    vHeat = heat*end*appear;
    vec3 gravity = -.029*normalize(launch.xyz);
    vec3 head = launch.xyz + (impulse.xyz+gravity*age)*age;
    vec3 eye = eyeSpace(head);
    // Bound the angular size at close passage. A large fragment passing
    // behind the virtual lens must never turn into a screen-filling streak.
    float radius = min(impulse.w,.027*max(0.,-eye.z));
#ifdef TRAIL
    float lag = min(age,.035+.132*seed.z)*uv.y;
    vec3 velocity = impulse.xyz+2.*age*gravity;
    vec3 tangent = (impactBasis*velocity)*skyBasis;
    vec2 projected = tangent.xy*(-eye.z)+tangent.z*eye.xy;
    vec2 across = normalize(vec2(-projected.y,projected.x)+vec2(.000001,0.));
    float width = max(radius*1.62,-eye.z*.00135);
    float side = position.x*width*(1.-.72*uv.y);
    float drift = sin(uv.y*7.+seed.y*15.-3.*age)*width*.29*uv.y;
    eye = eyeSpace(head-lag*(velocity-gravity*lag));
    eye.xy += across*(side+drift);
    vHeat *= smoothstep(.008,.035,-eye.z);
    vTrail = vec2(position.x,uv.y);
#else
    float spin = age*(2.3+6.6*seed.y)*(1.4-.78*mass);
    vec3 axis = normalize(seed-.5);
    // Warp the shared icosahedron consistently on both sides of each edge.
    vec3 p = position*mix(vec3(.59,.83,.54),vec3(1.,1.49,.96),seed);
    p *= 1.+.19*sin(dot(p,vec3(6.1,11.4,8.5))+seed.z*17.);
    vLocal = p;
    p = p*cos(spin)+cross(axis,p)*sin(spin)+axis*dot(axis,p)*(1.-cos(spin));
    vPoint = impactBasis*(head+radius*end*appear*p);
    eye = (vPoint-vec3(0.,1.+heightKm/6371.,0.))*skyBasis;
#endif
    float w = -eye.z;
    gl_Position = vec4(eye.xy/extent,1.00005*w-.002,w);
}
