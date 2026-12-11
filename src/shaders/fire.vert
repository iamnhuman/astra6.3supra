attribute vec4 originHeat;
attribute vec3 form;
uniform float time;
varying vec4 vPlume;

void main() {
    float heat = originHeat.w;
    if (heat<.001) {
        gl_Position = vec4(2.,2.,2.,1.);
        return;
    }
    float along = uv.y;
    float seed = form.z;
    float clock = time*13. + seed*91. - along*7.;
    float lengthM = form.y * (.39+.61*heat) * (1.+.11*sin(clock+along*7.));
    vec3 centre = originHeat.xyz;
    // The flow wraps around the nose, then leaves a widening turbulent trail.
    vec2 outward = normalize(centre.xy + vec2(.02,.13));
    centre.xy += outward*(1.-exp(-along*6.))*(.16+.34*heat);
    centre.xy += along*vec2(sin(clock),cos(clock*1.34))*.103;
    centre.z += lengthM*along;
    vec4 view = modelViewMatrix*vec4(centre,1.);
    vec3 wind = mat3(modelViewMatrix)*vec3(0.,0.,1.);
    vec3 across = cross(wind,normalize(-view.xyz));
    across = normalize(across+vec3(.0001,0.,0.));
    float width = form.x*(.59+1.36*along+.49*sin(3.14159*along))*(.52+.48*heat);
    view.xyz += across*position.x*width;
    vPlume = vec4(position.x,along,seed,heat);
    gl_Position = projectionMatrix*view;
}
