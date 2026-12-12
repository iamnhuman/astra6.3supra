varying vec2 vUv;
uniform sampler2D picture, halo1, halo2, halo3, halo4;
uniform float boost, blackout, heat;
uniform bool hdr;

vec3 flare(sampler2D src) {
    vec2 p = .63/vec2(textureSize(src,0));
    return .25*(texture2D(src,vUv+p).rgb + texture2D(src,vUv-p).rgb +
        texture2D(src,vUv+vec2(-p.x,p.y)).rgb + texture2D(src,vUv+vec2(p.x,-p.y)).rgb);
}

// Gentle highlight shoulder. Preserve pure hues in the rear light rings.
vec3 film(vec3 color) {
    vec3 x = max(color * 1.08,vec3(0.));
    float peak = max(max(x.r,x.g),x.b);
    float k = .585;
    float y = peak < k ? peak : 1. - (1.-k)*(1.-k)/(peak-2.*k+1.);
    vec3 mapped = x*y/max(.00001,peak);
    float redLed = smoothstep(.93,.988,(x.r-max(x.g,x.b))/max(.00001,peak));
    float saturation = 1.-min(min(x.r,x.g),x.b)/max(.00001,peak);
    float bleach = mix(.45,.15,smoothstep(.29,.93,saturation));
    return mix(mapped,vec3(y),mix(bleach,.095,redLed)*(1.-exp(-.195*(peak-y))));
}

void main(){
    vec2 axis = (vUv-.5)*2.;
    float r2 = dot(axis,axis);
    vec2 shift = axis*r2*(.00013+.00064*boost);
    vec3 color = texture2D(picture,vUv).rgb;
    color.r = texture2D(picture,vUv+shift).r;
    color.b = texture2D(picture,vUv-shift).b;
    if (boost > .01) {
        // Limit the manual boost trail in render pixels. Long, separated
        // copies of the surface used to look like bands during descent.
        vec2 pixels = vec2(textureSize(picture,0));
        vec2 span = axis*min(.026,7./max(1.,length(axis*pixels)))*boost;
        vec3 streak = vec3(0.);
        for(int i=1;i<=6;i++) {
            float t = float(i)/6.;
            streak += texture2D(picture,vUv-span*t).rgb;
        }
        color = mix(color,streak/6.,.32*boost*smoothstep(.19,1.2,r2));
    }
    if(hdr) color += .078*flare(halo1) + .084*flare(halo2) + .107*flare(halo3) + .142*flare(halo4);
    color += vec3(.35,.039,.002)*heat*heat*smoothstep(.48,1.77,r2);
    color *= 1. - .32*smoothstep(.14,1.87,r2);
    color = film(color);
    color = sRGBTransferOETF(vec4(color,1.)).rgb;
    float noise = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
    gl_FragColor = vec4((color + noise*.011)*(1.-blackout),1.);
}
