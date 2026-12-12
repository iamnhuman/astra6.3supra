attribute vec3 source;
attribute float crust, edge;
uniform mat3 skyBasis;
uniform vec2 extent;
uniform float heightKm;
varying vec3 vSource, vPoint, vSide;
varying float vCrust, vEdge;

void main() {
    vSource = source;
    vCrust = crust;
    vEdge = edge;
    vPoint = (modelMatrix*vec4(position,1.)).xyz;
    vSide = mat3(modelMatrix)*normal;
    // Project against the same virtual camera and FOV as the orbital shader.
    vec3 eye = (vPoint-vec3(0.,1.+heightKm/6371.,0.))*skyBasis;
    float w = -eye.z;
    gl_Position = vec4(eye.xy/extent,1.00005*w-.002,w);
}
