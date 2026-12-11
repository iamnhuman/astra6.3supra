varying vec2 vUv;
uniform float t, power;
void main(){
    float y = vUv.y;
    float x = vUv.x*6.283185;
    float ripple = sin(26.*y-56.*t+sin(x*4.+t*4.)*.7);
    float heat = clamp(1.-y,0.,1.) * (.68+.23*ripple+.09*sin(x*9.+43.*t));
    vec3 c = mix(vec3(.035,.27,1.),vec3(.42,.83,1.),heat);
    c += vec3(1.,.41,.055)*pow(1.-y,9.);
    gl_FragColor=vec4(c*2.1,heat*power);
}
