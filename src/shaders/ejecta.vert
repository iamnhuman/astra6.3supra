uniform mat3 skyBasis, impactBasis;
uniform vec2 extent;
uniform float heightKm, splitTime, splitSeed;
varying vec3 vLight;

float random(float p) {
    vec3 q = fract((p+splitSeed)*vec3(.1031,.1030,.0973));
    q += dot(q,q.yxz+33.33);
    return fract((q.x+q.y)*q.z);
}

void main() {
    float id = float(gl_InstanceID);
    float a = random(id)*6.283185;
    float b = random(id+15.)*2.-1.;
    vec3 dir = vec3(cos(a)*sqrt(1.-b*b),b,sin(a)*sqrt(1.-b*b));
    float start = 1.66+.79*random(id+311.);
    float age = max(0.,splitTime-start);
    float r = random(id+490.);
    float size = (.0015+.025*r*r*r*r)*(1.-smoothstep(4.8,6.35,splitTime))*smoothstep(0.,.16,age);
    float speed = (.14+1.36*random(id+98.))*(1.22-.65*r);
    float heat = random(id+19.);
    vec3 p = dir*(.91+speed*age);
    p.y *= .38;
    p.xz += vec2(-dir.z,dir.x)*sin(age*.72)*.39;
    float spin = age*(2.+7.*heat);
    vec3 chip = position*vec3(.7,1.4,.86);
    chip.xy = mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*chip.xy;
    p = impactBasis*(p+chip*size)*(1.+smoothstep(4.6,6.35,splitTime)*.5);
    vec3 eye = (p-vec3(0.,1.+heightKm/6371.,0.))*skyBasis;
    float w = -eye.z;
    gl_Position = vec4(eye.xy/extent,1.00005*w-.002,w);
    float side = .62+.38*dot(normal,vec3(.48,.8,-.36));
    vLight = vec3(.16,.078,.06)*side +
        vec3(1.,.22,.028)*(1.+8.*heat)*side*exp(-age*(1.7-heat))*(1.1-.76*r);
}
