varying vec2 vCorner;
varying vec3 vEmission;
void main() {
#ifdef TRAIL
    // A small incandescent droplet leads a red, tapered streak.
    float y = .5+.5*vCorner.y;
    float x = vCorner.x;
    float head = exp(-6.*x*x-78.*(y-.78)*(y-.78));
    float streak = exp(-12.*x*x/(.32+y))*y*(1.-smoothstep(.72,1.,y));
    vec3 light = vec3(1.1,.48,.18)*streak+vec3(1.6,1.55,1.1)*head;
    gl_FragColor = vec4(vEmission*light,1.);
#else
    float width = .68-.28*vCorner.y;
    float fade = max(0.,1.-vCorner.y*vCorner.y);
    float core = max(0.,1.-abs(vCorner.x)/width);
    gl_FragColor = vec4(vEmission*fade*core*(1.-.55*vCorner.y),1.);
#endif
}
