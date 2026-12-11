uniform float elapsed, motion;
varying vec3 vView;
varying vec3 vMetal;
varying float vEdge, vHeat;

void main() {
    float age = elapsed-launch.w;
    float life = age/impulse.w;
    if (life < 0. || life >= 1.) {
        gl_Position = vec4(2.,2.,2.,1.);
        return;
    }
    float t = age*motion;
    vec3 seed = fract(vec3(.75488,.56984,.38197)*(float(gl_InstanceID)+.5));
    float size = .034+.192*seed.x*seed.x*seed.x;
    size *= smoothstep(0.,.045,age)*(1.-smoothstep(.63,1.,life));

    // Curl the torn metal about a ridge, retaining thickness at the cut.
    vec3 p = position;
    p.xy *= .97+.24*sin(dot(p.xy,vec2(37.,17.))+seed.y*63.);
    p.y *= .27+.56*seed.z;
    p.z = p.z*(.045+.052*seed.y) + (seed.y-.5)*.86*p.x*p.x + .34*p.x*p.y;
    vMetal = p;
    vEdge = min(1.,dot(position.xy,position.xy)*3.);
    vHeat = (.74+.26*seed.z)*(1.-smoothstep(.22,1.,life));

    // Align a fresh piece with the hull, then tumble about its own axis.
    vec3 outward = normalize(vec3(launch.xy,launch.z*.21));
    vec3 across = normalize(cross(outward,vec3(.02,1.,.06)));
    p = across*p.x + cross(outward,across)*p.y + outward*p.z;
    vec3 axis = normalize(seed-.5);
    float angle = (4.2+12.*seed.y)*t/(1.+.31*t);
    p = p*cos(angle) + cross(axis,p)*sin(angle) + axis*dot(axis,p)*(1.-cos(angle));
    vec4 view = modelViewMatrix*vec4(trajectory(t)+size*p,1.);
    vView = -view.xyz;
    gl_Position = projectionMatrix*view;
}
