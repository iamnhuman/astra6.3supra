flat varying vec4 thermal;
uniform highp sampler3D vapor;
#ifdef TRAIL
varying vec2 vTrail;
varying float vFade;
#else
varying vec3 vLocal, vPoint;
uniform vec3 sun;
uniform float heightKm;
#endif

void main() {
    float heat = thermal.x;
    float mass = thermal.y;
    float seed = thermal.z;
#ifdef TRAIL
    float t = vTrail.y;
    float x = vTrail.x;
    float r = abs(x);
    float taper = (1.-t)*(1.-t);
    // Local turbulence travels away from the stone, not in screen space.
    vec3 st = vec3(.29*x,.72*t-thermal.w*.88,seed*4.7);
    vec4 swirl = texture(vapor,st);
    float wake = abs(x+(swirl.r-.5)*(.19+.44*t));
    float core = exp(-wake*wake*mix(27.,10.,mass));
    float haze = (1.-r*r)*(1.-r*r)*(.42+.92*swirl.g);
    float filament = smoothstep(.42,.8,swirl.a+.24*swirl.b);
    vec3 smoke = vec3(.85,.047,.012)*haze*(.22+.49*filament);
    vec3 fire = mix(vec3(2.04,.18,.018),vec3(5.8,2.83,.72),core*min(1.,taper*heat));
    float glow = heat*vFade*taper*(1.-.74*mass);
    gl_FragColor = vec4((smoke+fire*core*(.54+.72*filament))*glow,1.);
#else
    vec3 n = normalize(cross(dFdx(vPoint),dFdy(vPoint)));
    vec3 eye = normalize(vec3(0.,1.+heightKm/6371.,0.)-vPoint);
    float rim = pow(1.-clamp(dot(eye,n),0.,1.),3.);
    float light = max(0.,dot(n,sun));
    vec3 st = .26*vLocal+vec3(2.7,.72,1.53)*seed;
    vec4 fold = texture(vapor,st);
    vec4 grain = texture(vapor,st*3.3+.18*fold.bgr);
    // Ropy molten seams beneath a colder skin. Two independent fracture
    // networks stay on the rotating rock. Widen subpixel cracks smoothly.
    float fissure = abs(fold.r-.51+.18*(grain.g-.5));
    float branch = abs(fold.b-.46+.13*(grain.a-.5));
    float edge = min(fissure,branch+.026);
    float aa = min(.16,fwidth(edge));
    float hot = clamp(heat,0.,1.);
    float seam = 1.-smoothstep(.008,.025+.062*hot+.44*aa,edge);
    float melt = smoothstep(.44,.81,.58*fold.a+.27*grain.r+.37*hot+.12*seed);
    float pores = .21+.46*grain.b+.33*fold.g;
    vec3 stone = vec3(.103,.079,.073)*pores*(.26+light);
    stone += vec3(.09,.122,.17)*rim*(.26+light);
    // Cool from white-gold through red to basalt. Keep incandescent veins
    // after the surrounding glass has gone dark, especially on large slabs.
    float temperature = clamp(heat*(.49+.44*melt+.66*seam),0.,1.25);
    vec3 magma = vec3(1.74,.059,.003)+vec3(1.2,.57,.033)*temperature;
    magma += vec3(2.6,2.3,.86)*smoothstep(.85,1.25,temperature);
    float core = mix(.61,.042,mass)+.77*melt+1.18*seam+.2*rim;
    float facet = .58+.41*light+.22*pores;
    gl_FragColor = vec4(stone+magma*temperature*core*facet,1.);
#endif
}
