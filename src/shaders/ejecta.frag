varying float vHeat;
#ifdef TRAIL
varying vec2 vTrail;
#else
varying vec3 vLocal, vPoint;
uniform vec3 sun;
#endif

void main() {
#ifdef TRAIL
    float r = abs(vTrail.x);
    float t = vTrail.y;
    float core = exp(-34.*r*r);
    float haze = (1.-r*r)*(1.-r*r);
    float tail = (1.-t)*(1.-t);
    vec3 fire = mix(vec3(1.74,.103,.008),vec3(4.9,2.32,.52),tail*core);
    gl_FragColor = vec4(fire*(.24*haze+.76*core)*tail*vHeat,1.);
#else
    vec3 n = normalize(cross(dFdx(vPoint),dFdy(vPoint)));
    float light = max(0.,dot(n,sun));
    vec3 q = vLocal*vec3(5.,9.,6.);
    float fault = abs(sin(q.x+sin(q.y))+cos(q.z+.5*q.y));
    float crust = smoothstep(.03,.41,fault);
    vec3 basalt = vec3(.056,.044,.039)*(.31+light)*(.54+.46*crust);
    vec3 melt = mix(vec3(4.6,1.55,.26),vec3(.92,.124,.014),crust);
    gl_FragColor = vec4(basalt+melt*vHeat*(.26+1.57*vHeat),1.);
#endif
}
