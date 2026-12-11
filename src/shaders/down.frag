varying vec2 vUv;
uniform sampler2D src;
uniform vec2 pixel;
uniform bool threshold;
void main() {
    vec2 d = pixel*.76;
    vec3 c = texture2D(src,vUv).rgb * 4.;
    c += texture2D(src,vUv+d).rgb;
    c += texture2D(src,vUv-d).rgb;
    c += texture2D(src,vUv+vec2(-d.x,d.y)).rgb;
    c += texture2D(src,vUv+vec2(d.x,-d.y)).rgb;
    c *= .125;
    if(threshold) {
        float peak = max(max(c.r,c.g),c.b);
        c *= smoothstep(.76,1.7,peak);
    }
    gl_FragColor = vec4(min(c,vec3(9.)),1.);
}
