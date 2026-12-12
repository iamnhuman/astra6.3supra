varying vec2 vUv;
uniform sampler2D current, history;
uniform mat3 skyBasis, oldView;
uniform vec3 oldEye;
uniform vec2 extent, oldExtent, jitter;
uniform float heightKm;
uniform bool reuse;

// Reproject only atmospheric transport. Neither the vehicle nor the ground
// ever enters this history. The offset of the trace is in screen UVs.
void main() {
    vec2 texel = 1./vec2(textureSize(current,0));
    vec2 uv = vUv-jitter;
    vec4 c = texture2D(current,uv);
    gl_FragColor = c;
    if (!reuse) return;
    vec3 ray = skyBasis*normalize(vec3((vUv*2.-1.)*extent,-1.));
    float h = 1.+heightKm/6371.;
    const float shell = 1.+3.3/6371.;
    float root = shell*shell-h*h*(1.-ray.y*ray.y);
    if (root<.008 || ray.y>=0.) return;
    vec3 point = vec3(0.,h,0.)+ray*(-h*ray.y-sqrt(root));
    vec3 prev = oldView*point-oldEye;
    if (prev.z>=-.001) return;
    vec2 reproj = .5-.5*prev.xy/(prev.z*oldExtent);
    if (any(greaterThan(abs(reproj-.5),.5-texel))) return;

    vec4 n = texture2D(current,uv+vec2(0.,texel.y));
    vec4 s = texture2D(current,uv-vec2(0.,texel.y));
    vec4 e = texture2D(current,uv+vec2(texel.x,0.));
    vec4 w = texture2D(current,uv-vec2(texel.x,0.));
    vec4 lo = min(c,min(min(n,s),min(e,w)));
    vec4 hi = max(c,max(max(n,s),max(e,w)));
    vec4 old = texture2D(history,reproj);
    // Counteract the small loss of contrast when a reprojected sample
    // lands between texels. Bound it by the new frame's neighbourhood.
    vec2 hStep = 1./vec2(textureSize(history,0));
    vec2 fraction = fract(reproj/hStep-.5);
    vec2 sharpen = .47*fraction*(1.-fraction);
    old += sharpen.x*(2.*old-texture2D(history,reproj+vec2(hStep.x,0.))
                             -texture2D(history,reproj-vec2(hStep.x,0.)))
         + sharpen.y*(2.*old-texture2D(history,reproj+vec2(0.,hStep.y))
                             -texture2D(history,reproj-vec2(0.,hStep.y)));
    // Keep fresh edges crisp without amplifying noise in flat cloud decks.
    vec4 fresh = clamp(c+.27*(c-.25*(n+s+e+w)),lo,hi);
    float delta = max(abs(old.b-c.b),abs(old.r-c.r));
    // Prefer the frames whose offset ray actually crossed this output pixel.
    vec2 d = fract(uv/texel)-.5;
    float weight = mix(.59,.87,smoothstep(.0,.27,dot(d,d)))*(1.-smoothstep(.06,.33,delta));
    weight *= 1.-smoothstep(.035,.17,length(reproj-vUv));
    gl_FragColor = mix(fresh,clamp(old,lo-.012,hi+.012),weight);
}
