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
        // Keep saturated pigment out of bloom while preserving the LEDs.
        float luminance = dot(c,vec3(.2126,.7152,.0722));
        c *= smoothstep(.86,1.84,max(luminance,peak*.56));
    }
    gl_FragColor = vec4(min(c,vec3(9.)),1.);
}
