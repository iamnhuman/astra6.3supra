varying vec2 vUv;
uniform sampler2D current, history;
uniform mat3 skyBasis, oldView;
uniform vec3 oldEye;
uniform vec2 extent, oldExtent, jitter;
uniform float heightKm;
uniform bool reuse;

// Catmull-Rom in texel space. Combine the two positive weights on each
// axis into one interpolated location, then sample the four outer lobes.
// The four omitted corner weights are at most 1/64 of the whole kernel.
struct Kernel {
    vec2 base;
    vec2 blend;
    vec2 left;
    vec2 right;
};

Kernel kernel(vec2 uv, vec2 size) {
    vec2 p = uv*size-.5;
    vec2 f = fract(p);
    vec2 w = .5*f*(1.-f);
    vec2 scale = w*(1.+w.yx)/(1.-w.x*w.y);
    Kernel k;
    k.base = floor(p)+.5;
    k.blend = f*(.5+f*(2.-1.5*f))/(1.+w);
    k.left = scale*(1.-f);
    k.right = scale*f;
    return k;
}

vec4 reconstruct(sampler2D image, Kernel k, vec2 texel, vec4 centre) {
    vec2 mid = k.base+k.blend;
    vec4 west = textureLod(image,vec2(k.base.x-1.,mid.y)*texel,0.);
    vec4 east = textureLod(image,vec2(k.base.x+2.,mid.y)*texel,0.);
    vec4 south = textureLod(image,vec2(mid.x,k.base.y-1.)*texel,0.);
    vec4 north = textureLod(image,vec2(mid.x,k.base.y+2.)*texel,0.);
    return centre + k.left.x*(centre-west) + k.right.x*(centre-east)
                  + k.left.y*(centre-south) + k.right.y*(centre-north);
}

void main() {
    vec2 size = vec2(textureSize(current,0));
    vec2 uv = vUv-jitter;
    Kernel k = kernel(uv,size);
    // Keep the actual four ray samples for anti-ringing and history
    // rejection. Filtering these bounds first would erase narrow openings.
    ivec2 limit = ivec2(size)-1;
    ivec2 p = ivec2(floor(k.base));
    ivec2 lo = clamp(p,ivec2(0),limit);
    ivec2 hi = clamp(p+1,ivec2(0),limit);
    vec4 a = texelFetch(current,lo,0);
    vec4 b = texelFetch(current,ivec2(hi.x,lo.y),0);
    vec4 c = texelFetch(current,ivec2(lo.x,hi.y),0);
    vec4 d = texelFetch(current,hi,0);
    vec4 lower = min(min(a,b),min(c,d));
    vec4 upper = max(max(a,b),max(c,d));
    gl_FragColor = vec4(0.);
    if (max(upper.b,upper.a)<.0005) return;
    vec4 centre = mix(mix(a,b,k.blend.x),mix(c,d,k.blend.x),k.blend.y);
    vec4 fresh = clamp(reconstruct(current,k,1./size,centre),lower,upper);
    fresh.rg = min(fresh.rg,fresh.bb);
    gl_FragColor = fresh;
    if (!reuse) return;

    vec3 ray = skyBasis*normalize(vec3((vUv*2.-1.)*extent,-1.));
    float h = 1.+heightKm/6371.;
    const float shell = 1.+3.3/6371.;
    float ground = 1.-h*h*(1.-ray.y*ray.y);
    if (ground<.008 || ray.y>=0.) return;
    float root = sqrt(ground+(shell-1.)*(shell+1.));
    vec3 point = vec3(0.,h,0.)+ray*(-h*ray.y-root);
    vec3 prev = oldView*point-oldEye;
    if (prev.z>=-.001) return;
    vec2 reproj = .5-.5*prev.xy/(prev.z*oldExtent);
    vec2 historySize = vec2(textureSize(history,0));
    vec2 texel = 1./historySize;
    if (any(greaterThan(abs(reproj-.5),.5-2.*texel))) return;

    Kernel prior = kernel(reproj,historySize);
    vec4 mid = textureLod(history,(prior.base+prior.blend)*texel,0.);
    vec4 old = reconstruct(history,prior,texel,mid);
    // The shadow travels on Earth's surface. The difference between its
    // reprojection and the cloud shell estimates parallax through the deck.
    vec3 surface = prev+(oldView*ray)*(root-sqrt(ground));
    if (surface.z>=-.001) return;
    vec2 shadowUV = .5-.5*surface.xy/(surface.z*oldExtent);
    float parallax = length((shadowUV-reproj)*historySize);
    if (parallax>.18) old.a = textureLod(history,shadowUV,0.).a;

    // Near-centred rays are better estimates of this pixel than distant
    // ones. Reuse less from the previous frame near disocclusions, fast
    // pans, or when the upper and lower decks slide past one another.
    vec2 offset = fract(uv*size)-.5;
    float trust = .91-.39*exp2(-11.*dot(offset,offset));
    trust *= 1.-smoothstep(.024,.117,length(reproj-vUv));
    vec4 delta = abs(old-fresh);
    float change = max(max(delta.r,delta.g),delta.b);
    vec3 spread = upper.rgb-lower.rgb;
    float range = max(max(spread.r,spread.g),spread.b);
    float accept = 1.-smoothstep(.045+.17*range,.185+.32*range,change);
    accept *= 1.-.83*smoothstep(.2,1.6,parallax);
    float shade = 1.-smoothstep(.085,.35,delta.a);
    // A narrow tolerance keeps a radiance peak from pulsing as the nearby
    // rays change sides. Clear sky stays empty and coverage cannot exceed 1.
    vec4 clipped = clamp(old,max(vec4(0.),lower-.01),min(vec4(1.),upper+.01));
    clipped.rg = min(clipped.rg,clipped.bb);
    gl_FragColor = mix(fresh,clipped,trust*vec4(vec3(accept),shade));
}
