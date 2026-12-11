uniform float elapsed, phase, motion;
varying vec2 coord;
varying float strength;
flat varying int kind;
flat varying float side;

const vec3 ice = vec3(.072,.58,1.);
const vec3 pearl = vec3(.8,.965,1.);
const vec3 violet = vec3(.31,.092,1.);

float bell(float v) {
    return exp(-v*v);
}

void main() {
    vec3 rgb;
    float clock = motion*elapsed;
    if(kind == 0) {
        float d = abs(coord.x);
        float along = coord.y;
        float pulse = pow(.5+.5*cos(along*25.-clock*32.+phase),7.);
        float core = .064+.029*pulse;
        float aa = min(.13,fwidth(coord.x))*.5;
        float spine = bell(d/(core+aa))*core/(core+aa);
        rgb = pearl*spine*6.3 + ice*(2.5*exp(-d*10.)+.35*exp(-d*4.));
        float twist = along*29.-clock*15.+phase+side;
        float curl = (.22+.086*sin(twist*.57))*sin(twist);
        float ripple = .051*sin(twist*3.2)+.029*sin(twist*5.1);
        float outer = .32+.11*sin(along*12.+clock*4.)+ripple;
        rgb += ice*.71*bell((coord.x-curl)/(.014+aa));
        rgb += violet*.44*bell((d-outer)/(.011+aa));
        rgb *= (1.+pulse*.6)*(1.-smoothstep(.69,1.,d));
    } else if(kind == 3) {
        rgb = mix(ice,pearl,.34)*bell(coord.x*1.7)*(1.-coord.y*coord.y)*1.8;
    } else {
        float r = length(coord);
        float angle = atan(coord.y,coord.x+.00001);
        float arc = angle*5.+clock*6.*side+phase;
        float wave = .022*sin(arc)+.011*cos(arc*3.);
        float crown = bell((r-.263-wave)*83.)*pow(.5+.5*sin(arc*.6),2.);
        float spokes = pow(abs(sin(3.*angle+.32)),37.)*exp(-r*8.);
        float flare = exp(-abs(coord.y)*99.-abs(coord.x)*2.8);
        rgb = pearl*9.*bell(r*10.) + ice*(3.6*exp(-r*5.7)+1.24*spokes);
        rgb += ice*flare*1.87 + violet*(.27*exp(-r*3.5)+crown);
        if(kind == 2) {
            float t = max(0.,elapsed-.085);
            float shock = (1.-exp(-t*4.))*.88;
            float ring = bell((r-shock)/(.008+.033*shock))*exp(-t*4.);
            rgb *= .44+1.27*exp(-t*5.);
            rgb += ice*ring*2.6 + vec3(1.,.72,.46)*6.*bell(r*4.)*exp(-t*6.);
        }
        rgb *= 1.-smoothstep(.73,1.,length(coord/vec2(2.25,1.)));
    }
    gl_FragColor = vec4(rgb*strength*(.68+.32*motion),1.);
}
