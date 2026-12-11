uniform float heat;
uniform float elapsed;
uniform float motion;
varying vec3 vView;
varying vec3 vOut;
varying vec3 vStream;

void main() {
    // Successive elliptical cross sections form a bow shock around the nose,
    // then expand into a turbulent wake. Forward is the car's negative Z.
    float phi = uv.x * 6.2831853;
    float z = uv.y * (6.1 + 6.9 * heat);
    vec2 lateral = vec2(cos(phi),sin(phi));
    float wake = smoothstep(.7,8.,z);
    float t = elapsed*motion;
    float wave = .06*sin(5.*phi+z*3.-t*9.) + .09*sin(7.*phi-z*2.+t*5.);
    float r = sqrt(1. - exp(-z*2.45)) * (1.22 + .048*z + wake*(wave+.1));
    vec3 p = vec3(lateral * vec2(1.,.68) * r, z-2.63);
    p.y -= .23*exp(-z*.78);
    vStream = vec3(lateral,z);
    vec4 view = modelViewMatrix * vec4(p,1.);
    vView = -view.xyz;
    vOut = normalMatrix * vec3(lateral * vec2(1.,1.48),-.05-1.7*exp(-z*2.2));
    gl_Position = projectionMatrix * view;
}
