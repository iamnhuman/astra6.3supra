uniform vec3 emitters[2];
uniform vec2 aim;
uniform float elapsed, charge, phase, motion;
varying vec2 coord;
varying float strength;
flat varying int kind;
flat varying float side;

float rand(float x) {
    return fract(sin(x*41.733+phase)*17573.33);
}

void main() {
    int id = gl_InstanceID;
    side = (id%2)==0 ? -1. : 1.;
    vec3 start = emitters[id%2];
    vec2 lens = vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
    vec2 a = start.xy/max(.1,-start.z);
    vec2 b = aim/lens;
    float progress = clamp((elapsed-.85)/.35,0.,1.);
    float power = smoothstep(.85,.92,elapsed)*(1.-smoothstep(2.35,2.65,elapsed));
    float depth = max(.1,-start.z);
    vec2 center = a;
    coord = position.xy;
    strength = charge;
    // Interpolate inverse depth along each projected segment, maintaining
    // a fine visible core all the way to its precise point on the globe.
    if (id < 2) {
        kind = 0;
        float p = uv.y*progress;
        vec2 delta = b-a;
        vec2 across = vec2(-delta.y,delta.x)/max(length(delta),1.e-5);
        center = mix(a,b,p);
        depth = 1./mix(1./depth,1./90.,p);
        center += across*position.x*(.008+.12/depth);
        coord.y = p;
        strength = power;
    } else if (id < 7) {
        kind = 1;
        float radius = (.32+.285*charge)/depth;
        if (id==4) {
            kind = 2;
            center = b;
            depth = 90.;
            float since = max(0.,elapsed-1.2);
            strength = smoothstep(1.18,1.235,elapsed)*(1.-smoothstep(2.28,2.65,elapsed));
            radius = .071+.048*(1.-exp(-since*8.));
        } else if (id>4) {
            center = mix(a,b,progress);
            depth = 1./mix(1./depth,1./90.,progress);
            strength = power*(1.-smoothstep(1.16,1.21,elapsed));
            radius = .033;
        }
        coord.x *= 2.25;
        center += coord*radius;
    } else {
        // A three-dimensional spiral collapses on the emitter during charge.
        kind = 3;
        float k = float(id);
        float t = fract(rand(k)+elapsed*(.73+.69*rand(k+33.)));
        float angle = rand(k+5.)*6.2831853 + side*t*t*2.76;
        float radius = (1.16-.97*t)*(.36+rand(k+21.)*.61);
        vec2 dir = vec2(cos(angle),sin(angle));
        vec2 normal = vec2(-dir.y,dir.x);
        depth += radius*sin(3.*angle);
        vec2 v = normalize(dir-normal*(side*t*radius*5.52));
        vec2 streak = v*position.y*(.018+.097*t*t) + vec2(-v.y,v.x)*position.x*.006;
        center += (dir*radius+streak)/depth;
        strength = sin(t*3.14159265)*(.4+rand(k+11.)*.85)*smoothstep(0.,.19,elapsed)
            *(1.-smoothstep(.81,1.19,elapsed));
    }
    vec4 clip = projectionMatrix*vec4(center*depth,-depth,1.);
    gl_Position = strength < .0001 ? vec4(2.,2.,2.,1.) : clip/clip.w;
}
