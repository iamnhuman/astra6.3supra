attribute vec4 originHeat;
attribute vec3 pastOrigin;
attribute vec4 form;
uniform float time, elapsed;
varying vec4 vPlume;

void main() {
    float along = uv.y;
    // The base goes out first. Advect the final tongue of fire and smoke
    // past the spent metal instead of hiding the entire strip at once.
    float off = form.w;
    float heat = originHeat.w*(1.-smoothstep(off-.56,off,elapsed-.32*along));
    if (originHeat.w<.001 || elapsed>=off+.32) {
        gl_Position = vec4(2.,2.,2.,1.);
        return;
    }
    float seed = form.z;
    float clock = time*13. + seed*91. - along*7.;
    float lengthM = form.y * (.58+.42*heat) * (1.+.11*sin(clock+along*7.));
    vec3 centre = mix(originHeat.xyz,pastOrigin,along);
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
