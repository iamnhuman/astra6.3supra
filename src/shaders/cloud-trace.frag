varying vec2 vUv;
uniform sampler2D weatherRegion, clouds, cloudRelief;
uniform highp sampler3D vapor;
uniform mat3 skyBasis, earthBasis, weatherFrame;
uniform vec2 extent, jitter;
uniform vec3 surfaceSun;
uniform float heightKm, clockTime, cloudPhase, weatherMix, reliefMix, pixelScale, phase;
uniform int sampleCount;

const float R = 6371.;
const float PI2 = 6.28318530718;
const float BASE = .54;
const float CEILING = 7.45;

// Work in the local weather frame, in kilometres. Carry the footprint of
// the final pixel, not the lower-resolution interleaved ray grid.
struct Air {
    vec3 up;
    vec3 shift;
    vec3 wind;
    float localMap;
    float mapLod;
    float atlasLod;
    float width;
    float plume;
    float lift;
};

vec3 bands(vec3 p, Air a, float bias) {
    vec3 result = vec3(0.);
    if (a.localMap<1.) {
        vec3 n = normalize(p*weatherFrame);
        vec2 uv = vec2(atan(n.x,n.z),2.*asin(clamp(n.y,-1.,1.)))/PI2+.5;
        uv.x += cloudPhase;
        float v = textureLod(clouds,uv,a.atlasLod+bias).r;
        result = vec3(v*(1.42-.47*v));
    }
    if (a.localMap>0.) {
        vec3 region = textureLod(weatherRegion,p.xy/4000.+.5,a.mapLod+bias).rgb;
        result = mix(result,region,a.localMap);
    }
    return result;
}

float waterContent(vec3 b) {
    return dot(b,vec3(.28,.46,.26));
}

vec4 eddies(vec3 p, float period, float width) {
    return textureLod(vapor,p/period,log2(max(1.,64.*width/period)))-.5;
}

// Extinction per km. A shallow broken marine deck, rising towers and a
// wind-sheared cap have different vertical profiles. Fine scales erode the
// density itself, so their gaps also appear in the transmitted sunlight.
float extinction(vec3 p, float km, Air a, bool fine) {
    if (km>CEILING || km<BASE) return 0.;
    vec3 b = bands(p,a,fine ? 0. : .52);
    float water = waterContent(b);
    if (water<.045) return 0.;
    vec3 q = p+a.shift + a.up*(km*1.55) + vec3(.57,-.24,.0)*km;
    const vec3 normal = normalize(vec3(.36,.79,.49));
    q -= normal*(2.*dot(normal,q));
    vec4 cell = eddies(q,118.,a.width);
    // In the measured region let the spectral bands drive the cloud type.
    // The coarser global atlas still needs more procedural structure.
    float ice = a.localMap*smoothstep(.075,.35,.5*(b.g+b.b)-b.r);
    float detail = 1.-a.localMap*(.42+.31*ice);
    float profile = water+detail*(.29*cell.a+.14*cell.b+.065*cell.r);
    float convection = smoothstep(.39,.87,profile+.17*a.plume+.15*a.lift-.19*ice);
    float cloudTop = 1.42+.88*profile+(.68+3.36*a.plume)*convection
                   + .78*cell.r+1.46*cell.a+.42*a.lift;
    if (km>cloudTop+1.45 && km>3.48) return 0.;

    vec3 warped = q.zxy + 6.4*cell.rgb;
    vec4 folds = eddies(warped,32.3,a.width);
    float ridges = .41*folds.a+.16*folds.r-.11*folds.b;
    float small = 1.-smoothstep(.56,3.3,a.width);
    if (small>0.) {
        // Use the measured sub-km residual for silhouettes and shadow rays.
        vec2 st = mat2(.83,-.56,.56,.83)*(p.xy+.9*cell.gb+km*vec2(.22,-.11))/368.;
        float lod = log2(max(1.,a.width*(1024./368.)));
        float relief = textureLod(cloudRelief,st,lod).r-.5;
        ridges += small*.61*relief*reliefMix;
        if (fine) {
            vec4 curls = eddies(warped.yzx+2.35*folds.gba,10.7,a.width);
            ridges += small*(.19*curls.a-.08*curls.g);
        }
    }
    ridges *= detail;
    float wet = profile+ridges;
    float strataTop = 1.02+1.19*profile+.33*a.lift+.74*cell.b+1.37*ridges;
    float deck = smoothstep(.56,.95,km+.17*cell.g)
               * (1.-smoothstep(strataTop-.24,strataTop+.46,km))
               * smoothstep(.16,.695,wet);
    float top = cloudTop+2.35*ridges;
    float edge = .24+.38*small+.11*a.width;
    float column = smoothstep(.89,1.86,km+.37*cell.r)
                 * (1.-smoothstep(top-edge,top+edge,km))
                 * smoothstep(.335,.86,wet+.1*cell.b);
    // Deep, moist cells have a thin outflow shelf below their summit.
    float cap = smoothstep(3.7,5.4,km)*(1.-smoothstep(5.4,6.95,km))
              * smoothstep(.65,.95,wet)*a.plume;
    return (1.-.65*ice)*((.62-.21*a.plume)*deck + (.24+.48*a.plume)*column)+.17*cap;
}

// Progressively longer segments toward the sun. Integrate to the ceiling
// or the neighbouring bank, whichever is closer, widening the sample cone.
float sunDepth(vec3 p, float km, vec3 sunDir, float rise, Air a, float seed, int count) {
    float len = min(15.,(CEILING-km)/rise);
    float depth = 0.;
    float last = 0.;
    for (int i=0;i<9;i++) {
        if (i>=count || depth>6.) break;
        float t = float(i+1)/float(count);
        float end = len*t*(.23+.77*t);
        float d = mix(last,end,seed);
        Air cone = a;
        cone.width = max(a.width,.15*d);
        depth += extinction(p+d*sunDir,km+d*rise,cone,false)*(end-last);
        last = end;
    }
    return depth;
}

// Optical channels are stored separately so the full-resolution pass can
// apply the true solar colour, horizon haze and ground shadow independently.
vec4 integrate(vec3 ground, vec3 bottom, vec3 top, vec3 light, Air a,
               float noon, float seed, float footprint) {
    vec3 span = top-bottom;
    vec3 middle = bottom+.33*span+a.wind;
    vec4 weather = eddies(middle.zxy,485.,footprint);
    vec4 system = eddies(middle.yzx,1220.,footprint);
    a.shift = 19.*weather.rgb+36.*system.rgb;
    a.plume = smoothstep(-.4,.46,.7*weather.r-.42*weather.g+.68*system.b);
    a.lift = weather.b+.43*system.g;
    float rise = max(.08,noon);
    float mu = (CEILING-BASE)/max(CEILING-BASE,length(span));
    float stepFactor = mix(.7,1.,max(1.-mu,1.-smoothstep(.48,1.6,footprint)));
    int steps = int(ceil(float(sampleCount)*stepFactor));
    float segment = length(span)/float(steps);
    a.width = max(footprint,.37*segment);
    float visibility = smoothstep(-.07,.19,noon);

    // Ice crystals far above the liquid layers stretch downwind. Different
    // coordinates, optical thickness and scale keep the layers independent.
    vec3 high = top+.45*span+2.7*a.wind;
    vec3 upper = bands(high,a,1.12);
    float frozen = smoothstep(.042,.34,dot(upper.gb,vec2(.45,.55))-upper.r);
    vec3 drift = (high+.54*a.shift).yxz*vec3(.245,1.13,.95);
    vec4 stream = eddies(drift,137.,footprint);
    vec4 wisps = eddies(drift+stream.rgb*9.,35.,footprint);
    float cirrus = frozen*smoothstep(.09,.66,waterContent(upper))
                 * smoothstep(-.45,.44,stream.r+.58*stream.b+.28*wisps.g);
    float veil = 1.-exp(-cirrus*.73/max(.32,mu));
    float transmission = 1.-veil;
    float direct = .76*veil;
    float diffuse = .56*veil;
    float shadow = 0.;
    int rays = sampleCount>=64 ? 8 : sampleCount>=48 ? 6 : sampleCount>=32 ? 5 : 3;
    if (visibility>0.) {
        float offset = .31+.38*fract(seed*2.372);
        float groundTau = sunDepth(ground+a.wind+BASE*light/rise,BASE,light,rise,a,offset,rays+1);
        shadow = visibility*(1.-exp(-.83*groundTau-.18*cirrus));
    }
    // Stagger the sample positions between frames. Integrate opacity along
    // the actual slanted path and terminate only after transmittance is tiny.
    float depth = 0.;
    int nextLight = 0;
    for (int i=0;i<64;i++) {
        if (i>=steps || transmission<.009) break;
        float t = (float(i)+.06+.88*seed)/float(steps);
        float km = mix(CEILING,BASE,t);
        vec3 p = top-t*span+a.wind;
        float sigma = extinction(p,km,a,true);
        if (sigma<.0015) continue;
        if (i>=nextLight) {
            depth = sunDepth(p,km,light,rise,a,.32+.36*fract(seed+.618*float(i)),rays);
            nextLight = i+(sampleCount>=48 ? 3 : 2);
        }
        float tau = max(.0,1.18*depth+.21*sigma+.3*cirrus);
        // Approximate first and higher scattering orders with progressively
        // shorter optical depths. Sheltered folds retain cool skylight.
        float beam = exp(-tau);
        float bounce = .295*exp(-.43*tau)+.11*exp(-.13*tau);
        float sky = (.22+.57*smoothstep(.75,5.9,km)+.16*beam)
                  * (.69+.31*exp(-1.42*sigma));
        float opacity = 1.-exp(-sigma*segment);
        float weight = transmission*opacity;
        direct += weight*(.85*beam+bounce*(1.-.70*beam));
        diffuse += weight*sky;
        transmission *= 1.-opacity;
    }
    return vec4(direct,diffuse,1.-transmission,shadow);
}

vec3 pointAt(vec3 ray, float h, float root, float km) {
    float r = 1.+km/R;
    float t = -h*ray.y-sqrt(max(0.,root+(r-1.)*(r+1.)));
    return weatherFrame*(earthBasis*(R*(vec3(0.,h,0.)+ray*t)));
}

void main() {
    vec3 ray = skyBasis*normalize(vec3(((vUv+jitter)*2.-1.)*extent,-1.));
    float h = 1.+heightKm/R;
    float root = h*h*(ray.y*ray.y-1.)+1.;
    vec3 ground = pointAt(ray,h,root,0.);
    float footprint = max(.08,pixelScale*max(length(dFdx(ground)),length(dFdy(ground))));
    gl_FragColor = vec4(0.);
    if (ray.y>=0. || root<.0064 || footprint>9.) return;
    Air a;
    a.up = normalize(ground);
    vec3 light = weatherFrame*(earthBasis*surfaceSun);
    float noon = dot(a.up,light);
    if (noon<-.17) return;
    vec3 bottom = pointAt(ray,h,root,BASE);
    vec3 top = pointAt(ray,h,root,CEILING);
    a.wind = vec3(-.014,.004,.002)*clockTime;
    float edge = max(length(bottom.xy+a.wind.xy),length(top.xy+a.wind.xy));
    a.localMap = weatherMix*step(.84,a.up.z)*(1.-smoothstep(1460.,1850.,edge));
    a.mapLod = log2(max(1.,footprint*float(textureSize(weatherRegion,0).x)/4000.));
    a.atlasLod = log2(max(1.,footprint*float(textureSize(clouds,0).x)/(PI2*R)));
    float seed = fract(phase+52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    gl_FragColor = integrate(ground,bottom,top,light,a,noon,seed,footprint);
}
