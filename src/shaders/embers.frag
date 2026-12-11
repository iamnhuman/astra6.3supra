varying vec2 vCorner;
varying vec3 vEmission;
void main() {
    float width = .68-.28*vCorner.y;
    float fade = max(0.,1.-vCorner.y*vCorner.y);
    float core = max(0.,1.-abs(vCorner.x)/width);
    gl_FragColor = vec4(vEmission*fade*core*(1.-.55*vCorner.y),1.);
}
