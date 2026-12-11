varying vec3 vView;
varying vec3 vOut;
varying vec3 vStream;
uniform float heat, elapsed, breakup, motion;

float hash3(vec3 p) {
    p = fract(p*.1031);
    p += dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
}
float flowNoise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    vec4 a = vec4(hash3(i),hash3(i+vec3(1,0,0)),hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)));
    vec4 b = vec4(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)));
    vec4 s = mix(a,b,f.z);
    vec2 q = mix(s.xz,s.yw,f.x);
    return mix(q.x,q.y,f.y);
}
void main() {
    float z = vStream.z;
    float rim = pow(1.-min(1.,abs(dot(normalize(vView),normalize(vOut)))),2.25);
    vec3 p = vec3(vStream.xy*5.3,z*.57-elapsed*motion*5.1);
    float field = flowNoise(p);
    p.xy += vec2(.4,.79)*field;
    float n = .5*field + .32*flowNoise(p*2.77) + .18*flowNoise(p*6.3);
    float filaments = pow(smoothstep(.29,.85,n),1.65);
    float hot = exp(-z*1.3);
    float tail = 1.-smoothstep(1.35,5.8+7.*heat,z+(n-.5)*2.9);
    // Concentrate the glow at the silhouette, keeping detail in the paint.
    float plasma = (.17*hot+.046+filaments)*(.023+1.02*rim+hot*.19);
    plasma *= tail*heat*(1.-smoothstep(.0,.75,breakup));
    vec3 fire = mix(vec3(1.5,.041,.003),vec3(3.8,.86,.035),smoothstep(.29,.82,n));
    fire = mix(fire,vec3(5.5,3.42,1.55),clamp(hot*.84+rim*.28,0.,1.)*heat);
    gl_FragColor = vec4(fire*plasma,1.);
}
