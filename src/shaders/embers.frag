varying vec2 vCorner;
varying vec3 vEmission;
void main() {
    float profile = max(0.,1.-dot(vCorner,vCorner));
    gl_FragColor = vec4(vEmission*profile,1.);
}
