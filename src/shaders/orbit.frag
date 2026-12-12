#ifndef FRACTURE
varying vec2 vUv;
#endif
uniform float splitTime, splitSeed, splitMotion;
uniform mat3 impactBasis;
uniform sampler2D daylight, cityLights, terrain, clouds, oceans, milkyWay, lunar;
uniform highp sampler3D vapor;
uniform mat3 skyBasis, earthBasis, celestialBasis;
uniform vec2 extent;
uniform vec3 sun, moon;
uniform float heightKm, clockTime, cloudPhase;
uniform bool probe, fineDetail;
uniform sampler2D regionDay, regionNight;
uniform vec2 regionSW, regionMix;

const float PI2 = 6.28318530718;
const float EARTH = 6371.0;
const vec3 ice = vec3(.48,.74,1.);
const vec3 solar = vec3(1.,.844,.647);

vec2 sphereUv(vec3 p) {
    return vec2(atan(p.x, p.z), 2.*asin(clamp(p.y,-1.,1.))) / PI2 + .5;
}
float hash(vec2 p) {
    vec3 p3 = fract(p.xyx * vec3(.1031,.11369,.13787));
    p3 += dot(p3, p3.yzx + 19.19);
    return fract((p3.x+p3.y)*p3.z);
}
float pinlights(vec2 p, float density) {
    vec2 id = floor(p);
    float value = hash(id);
    vec2 delta = fract(p) - .18 - .64 * vec2(hash(id + 3.6), hash(id + 8.9));
    float d = dot(delta,delta);
    return smoothstep(1.-density,1.,value) * (.88*exp(-d*360.) + .042*exp(-d*25.));
}
vec3 space(vec3 ray, float sunAngle) {
    vec3 sidereal = celestialBasis * ray;
    vec2 uv = sphereUv(sidereal);
    vec2 starsUv = uv + vec2(0.,.12*(uv.x-.5));
    vec3 galaxy = texture2D(milkyWay,starsUv).rgb;
    vec3 sky = vec3(.00045,.00095,.0023) + galaxy * vec3(1.6,1.8,2.0);
    sky += vec3(.75,.843,1.) * (pinlights(uv*vec2(970.,485.),.045)
        + pinlights(uv*vec2(1780.,890.),.105)*.47);
    // A distant, phase-lit satellite. The near hemisphere faces the observer.
    vec3 side = normalize(cross(moon,vec3(.0,1.,.001)));
    vec2 xy = vec2(dot(ray,side), dot(ray,cross(side,moon))) / .036;
    float rr = dot(xy,xy);
    if (dot(ray,moon) > .9 && rr < 1.15) {
        float z = sqrt(max(0.,1.-rr));
        vec3 norm = side * xy.x + cross(side,moon) * xy.y - moon*z;
        vec3 albedo = texture2D(lunar,sphereUv(vec3(xy,z))).rgb;
        float phase = max(dot(norm,sun),0.);
        vec3 moonColor = albedo * (.022*ice + vec3(1.4,1.42,1.45) * sqrt(phase));
        sky = mix(sky,moonColor,1.-smoothstep(.96,1.04,rr));
    }
    float r = max(sunAngle,.0001);
    float disc = 1.-smoothstep(.009,.012,r);
    float glow = .0018/(r*r+.0004) + 1.05*exp(-r*16.) + .077*exp(-r*4.6);
    // Diffracted sunlight and a soft, anamorphic horizontal streak.
    vec2 delta = ((ray - sun) * skyBasis).xy;
    float theta = atan(delta.y, delta.x);
    float beams = pow(abs(cos(theta*5.+.07)),50.)*1.8*exp(-r*23.);
    float flare = .34*exp(-abs(delta.y)*480.-abs(delta.x)*5.);
    sky += (glow+disc*18.+beams+flare*step(r,.75))*solar;
    return sky;
}

// World positions in km. The active route has one 4000 km observation
// in a fixed tangent frame. Both decks follow the globe, even when banked.
uniform sampler2D weatherRegion, cloudRelief;
uniform mat3 weatherFrame;
uniform float weatherMix, reliefMix;
const float WEATHER_SPAN = 4000.;

vec3 cloudPoint(vec3 ray, float h, float inner, float km) {
    float r = 1.+km/EARTH;
    float t = -h*ray.y - sqrt(max(0.,inner+(r-1.)*(r+1.)));
    return earthBasis*((vec3(0.,h,0.)+ray*t)*(EARTH/r));
}

vec4 field(vec3 km, float period, float footprint) {
    float lod = log2(max(1.,64.*footprint/period));
    return textureLod(vapor,km/period,lod);
}

// Convert relative brightness to vertical optical thickness. The GIBS
// channels are display stretches, so this is an artistic transfer curve.
float thickness(float x) {
    float q = clamp((x-.066)*1.085,0.,1.);
    float q2 = q*q;
    return q2*(1.23+2.8*q2*q);
}

struct Footprint {
    vec2 dx;
    vec2 dy;
    float blend;
    vec2 globalDepth;
    float texels;
    float frozen;
};

// Add a soft, isotropic filter to the projected pixel in the cloud plane.
// Just multiplying the pixel gradients leaves magnified texels unchanged.
// Factor J*transpose(J) + r²I so grazing views retain their long filter axis.
void softenClouds(inout Footprint fp) {
    vec2 u = vec2(fp.dx.x,fp.dy.x)*WEATHER_SPAN;
    vec2 v = vec2(fp.dx.y,fp.dy.y)*WEATHER_SPAN;
    float r = max(1.8,1.32*WEATHER_SPAN/fp.texels);
    float x = sqrt(dot(u,u)+r*r);
    float y = dot(u,v)/x;
    fp.dx = vec2(x,y)/WEATHER_SPAN;
    fp.dy = vec2(0.,sqrt(max(r*r,dot(v,v)+r*r-y*y)))/WEATHER_SPAN;
}

// VIIRS M11/I2/I1 is stored as a JPEG composite. Chrominance is much
// coarser than luminance. Use it only to classify broad weather systems.
float iceFraction(vec2 km, Footprint fp) {
    if (fp.blend<=0.) return 0.;
    float span = max(length(fp.dx),length(fp.dy))*fp.texels;
    vec3 bands = textureLod(weatherRegion,.5+km/WEATHER_SPAN,log2(max(8.,span))).rgb;
    float broad = dot(bands.gb,vec2(.37,.63));
    float deficit = broad-bands.r;
    float iceCap = .82*smoothstep(.085,.255,deficit);
    float veil = .48*smoothstep(.043,.17,deficit)*(1.-smoothstep(.22,.54,broad));
    return min(.93,iceCap+veil);
}

vec2 decks(vec2 km, Footprint fp, float blur) {
    if (fp.blend<=0.) return fp.globalDepth;
    vec2 uv = .5+km/WEATHER_SPAN;
    vec3 bands = textureGrad(weatherRegion,uv,fp.dx*blur,fp.dy*blur).rgb;
    float luma = dot(bands,vec3(.299,.587,.114));
    vec2 depth = vec2(1.-fp.frozen,fp.frozen)*thickness(luma*1.025+.009);
    return mix(fp.globalDepth,depth,fp.blend);
}

// Sample the measured small-scale residual at two points along the sunlight.
// A positive height difference exposes the sunward slope, a negative one
// shades the lee side. Filtering follows the camera's footprint on the deck.
vec2 reliefBand(vec2 p, vec2 toSun, mat2 basis, Footprint fp) {
    vec2 uv = basis*p;
    vec2 dx = basis*(fp.dx*WEATHER_SPAN);
    vec2 dy = basis*(fp.dy*WEATHER_SPAN);
    float crest = textureGrad(cloudRelief,uv,dx,dy).r;
    float ahead = textureGrad(cloudRelief,uv+basis*toSun,dx,dy).r;
    return vec2(crest-.5,crest-ahead);
}

// Broad weather determines where cloud exists. This relief modulates the
// density and illumination of the tops, including in otherwise white areas.
vec2 reliefAt(inout vec2 p, vec2 sunSlope, Footprint fp, float pixel, bool iceDeck) {
    float fade = reliefMix*(1.-smoothstep(1.4,5.,pixel));
    if (fade<=.0 || probe) return vec2(0.);
    vec3 wind = vec3(p,iceDeck ? 19. : 3.);
    vec3 stream = field(wind,73.,pixel).rgb-.5;
    vec3 curl = field(wind.yzx+3.4*stream,17.6,pixel).rgb-.5;
    // Continuous horizontal shear breaks up straight scan lines without
    // scattering the whole bank, and advects with its parent layer.
    p += fade*(1.26*stream.xy+.28*curl.yz);
    vec2 pos = p+stream.yz*2.6+curl.zx*.36;
    vec2 lightStep = sunSlope/max(1.,length(sunSlope))*clamp(1.1*pixel,.39,1.68);
    mat2 flow = iceDeck ? mat2(.54,-.16,.13,1.09) : mat2(.86,.51,-.51,.86);
    // Keep the billows, but avoid adding a layer of bright subpixel flecks.
    vec2 detail = reliefBand(pos,lightStep,flow/338.,fp);
    detail += .4*reliefBand(pos,lightStep*.76,mat2(.47,-.88,.88,.47)*flow/134.,fp);
    return clamp(detail,vec2(-.52,-.45),vec2(.52,.45))*(.60*fade);
}

// Elsewhere use the global observed weather at its own resolution. Distort
// only the edges, preserving clear ocean and the direction of the fronts.
vec2 globalDecks(vec3 pos, float pixel) {
    vec4 wind = field(pos+clockTime*vec3(.014,0.,.003),318.,pixel);
    vec3 flow = pos+13.*(wind.brg-.5);
    vec2 uv = sphereUv(normalize(flow));
    uv.x += cloudPhase+clockTime*.00000049;
    uv.y = clamp(uv.y,.002,.998);
    float lod = log2(max(1.,pixel*float(textureSize(clouds,0).x)/(PI2*EARTH)));
    float map = textureLod(clouds,uv,lod+.43).r;
    vec4 curl = field(flow.zxy*vec3(.71,1.35,1.),71.,pixel);
    float edge = map*(1.-map);
    float cover = map+edge*(.71+.65*(wind.g-.5)+.46*(curl.b-.5));
    float high = .56*smoothstep(.34,.82,wind.r);
    return thickness(cover)*vec2(1.-high,high);
}

// Integrate the optical depth between the surface and the sun. The same
// samples drive the on-water shadow, including gaps in a broken cloud deck.
float cloudShadow(vec2 ground, vec2 sunSlope, vec2 wind, Footprint fp, float noon, bool fine) {
    if (noon<=0. || probe) return 0.;
    vec2 middle = ground+2.05*sunSlope+wind;
    fp.frozen = iceFraction(middle,fp);
    float low;
    if (fine) {
        low = .58*decks(middle-.61*sunSlope,fp,1.47).x
             +.42*decks(middle+.69*sunSlope,fp,1.68).x;
    } else {
        low = decks(middle,fp,1.75).x;
    }
    vec2 crown = ground+9.2*sunSlope+wind*2.34;
    fp.frozen = iceFraction(crown,fp);
    float high = decks(crown,fp,2.1).y;
    return (1.-exp(-(low+.72*high)/max(.26,noon)))*smoothstep(0.,.19,noon);
}

vec4 cloudLight(vec3 local, vec3 ray, vec3 light, float noon, float h,
                float inner, float pixel, bool fine, out float shadow) {
    vec3 ground = weatherFrame*local*EARTH;
    vec3 axis = ground/EARTH;
    vec3 dir = weatherFrame*(earthBasis*ray);
    vec3 sunlight = weatherFrame*light;
    float mu = clamp(-dot(dir,axis),.0,1.);
    vec2 sunSlope = (sunlight-noon*axis).xy/max(.092,noon);
    vec2 wind = vec2(-.014,.004)*clockTime;
    // Separate spherical intersections keep high cirrus well above the
    // cumulus deck even close to the limb. Pin them to departing fragments.
    vec3 low = ground, high = ground;
    if (splitTime<0.) {
        low = weatherFrame*cloudPoint(ray,h,inner,2.05);
        high = weatherFrame*cloudPoint(ray,h,inner,9.2);
    }
    vec2 viewSlope = splitTime<0. ? (high.xy-low.xy)/7.15 : vec2(0.);
    vec2 uv = (low.xy+wind)/WEATHER_SPAN;
    Footprint fp;
    fp.dx = dFdx(uv);
    fp.dy = dFdy(uv);
    fp.texels = max(1.,float(textureSize(weatherRegion,0).x));
    fp.frozen = 0.;
    // Fade the complete light path before any lookup can sample a clamped
    // edge. The far hemisphere has the same XY projection, so gate on Z.
    float edge = max(length(low.xy+wind),length(high.xy+2.34*wind));
    edge = max(edge,length(ground.xy+9.2*sunSlope+2.34*wind));
    fp.blend = weatherMix*step(.84,axis.z)*(1.-smoothstep(1460.,1980.,edge))
        *(1.-smoothstep(1800.,5000.,heightKm));
    fp.globalDepth = vec2(0.);
    if (fp.blend<1.) fp.globalDepth = globalDecks(transpose(weatherFrame)*low,pixel);
    // Relief is a separate, higher-resolution field. Filter it at the
    // original pixel scale and soften the measured density and shadows.
    Footprint reliefSamples = fp;
    if (fp.blend>0.) softenClouds(fp);
    Footprint floorSamples = fp;
    if (fp.blend<1. && noon>0. && !probe) {
        vec3 toSun = local*EARTH+light*(3.4/max(.09,noon));
        floorSamples.globalDepth = globalDecks(toSun,pixel);
    }
    shadow = cloudShadow(ground.xy,sunSlope,wind,floorSamples,noon,fine);

    float elevation = sqrt(clamp(noon+.025,0.,1.));
    vec3 ambient = mix(vec3(.073,.106,.179),vec3(.295,.406,.572),elevation);
    vec3 direct = mix(vec3(1.18,.39,.14),vec3(1.11,1.09,1.04),smoothstep(.015,.355,noon));
    direct *= .23+1.05*elevation;
    // Broad forward phase with a restrained silver lining at low sun.
    float cosine = clamp(dot(dir,sunlight),-1.,1.);
    float phase = inversesqrt(1.36-1.2*cosine);
    float forward = .064*phase*phase*phase;
    float slant = inversesqrt(max(.2,mu));
    float transmission = 1.;
    vec3 radiance = vec3(0.);

    // High, thin ice filaments and the sunlit crowns of deeper systems.
    // Clear pixels have exactly zero opacity, including in the gaps below.
    vec2 crest = high.xy+2.34*wind;
    fp.frozen = iceFraction(crest,fp);
    vec2 filaments = vec2(0.);
    if (fp.frozen>0. || fp.globalDepth.y>0.) filaments = reliefAt(crest,sunSlope,reliefSamples,pixel,true);
    float upper = decks(crest,fp,1.24).y*(1.+.84*filaments.x);
    float upperOpacity = 1.-exp(-slant*upper);
    float iceSun = .91;
    if (fine && upper>.01 && noon>0.) {
        float sunward = decks(crest+.88*sunSlope,fp,1.35).y;
        float relief = (upper-sunward)/(1.+upper+sunward);
        iceSun = .76+.22*exp(-.41*sunward)+.38*relief;
    }
    vec3 iceLight = ambient*.93 + direct*(iceSun+.38*forward)*exp2(.72*filaments.y);
    radiance += iceLight*upperOpacity;
    transmission -= upperOpacity;

    vec2 bank = low.xy+wind;
    vec2 above = low.xy+7.15*sunSlope+2.34*wind;
    fp.frozen = iceFraction(above,fp);
    float cap = decks(above,fp,1.6).y;
    float topLight = exp(-.52*cap/max(.24,noon));
    fp.frozen = iceFraction(bank,fp);
    vec2 summit = reliefAt(bank,sunSlope,reliefSamples,pixel,false);
    float slopeLight = exp2(.94*summit.y+.15*summit.x);
    int steps = fine ? 4 : 2;
    if (probe || pixel>28. || noon<-.1) steps = 1;
    float ds = 1./float(steps);
    // A sloping view traverses different cloud columns. Integrating several
    // slices gives shallow stratus a flat base and deeper cumulus a lit rim.
    for (int i=0; i<4; i++) {
        if (i>=steps || transmission<.012) break;
        float z = 1.-(float(i)+.5)*ds;
        vec2 p = bank + viewSlope*((z-.5)*1.68+.31*summit.x);
        float column = decks(p,fp,1.).x;
        if (column<.001) continue;
        float tower = smoothstep(.18,1.74,column);
        float profile = 1.+(z-.5)*mix(-1.58,.91,tower);
        profile *= 1.+summit.x*(1.24-.42*tower);
        float opacity = 1.-exp(-slant*column*profile*ds);
        float path = 1.-z;
        float blocker = decks(p+sunSlope*(.92*path),fp,1.22).x;
        if (fine) blocker = mix(blocker,decks(p+sunSlope*(1.61*path),fp,1.52).x,.4);
        // A second, more diffuse scattering term lifts the shaded interior.
        // Thin edges receive less of this bounced light than dense crowns.
        float tau = .86*path*blocker/max(noon,.24);
        float beam = exp(-tau);
        float diffuse = exp(-.31*tau)*(1.-exp(-1.7*column));
        float lit = topLight*(.82*beam+.18*diffuse);
        float silver = max(0.,column-blocker)/(1.+column);
        vec3 scatter = ambient*(.72+.34*z)+direct*(lit*.89+.29*beam*topLight*forward+.21*silver)*slopeLight;
        radiance += transmission*opacity*scatter;
        transmission *= 1.-opacity;
    }
    return vec4(radiance,1.-transmission);
}

// Scars live in geographic coordinates on both the planet and its fragments.
// Stress opens the faults permanently. Only their incandescence cools down.
uniform int scarCount;
uniform vec4 scarCentre[20], hotSpot;
uniform vec2 scarState[20];
vec3 damagedRock(vec3 color, vec3 local, vec3 east, vec3 light, float day, float pixel) {
    vec3 north = cross(local,east);
    vec2 sunward = vec2(dot(east,light),dot(north,light));
    float aa = clamp(.68*pixel,.10,9.);
    for(int i=0;i<20;i++) {
        if(i>=scarCount) break;
        vec4 site = scarCentre[i];
        float stress = site.w;
        float heat = scarState[i].x;
        float seed = scarState[i].y;
        vec3 delta = (local-site.xyz)*EARTH;
        float size = sqrt(stress);
        float radius = 2.4+32.*size;
        float reach = radius*1.84+296.*stress*stress;
        if(dot(delta,delta)>reach*reach) continue;
        vec2 xy = vec2(dot(delta,east),dot(delta,north));
        vec3 p = vec3(xy,seed*64.);
        vec4 coarse = field(p,117.,pixel)-.5;
        vec4 grit = field(p.yzx,27.,pixel)-.5;
        vec2 twisted = xy+min(1.,length(xy)/radius)*(coarse.rg*12.+grit.ba*2.8);
        float r = length(twisted);
        float q = r/radius;
        float angle = atan(twisted.y,twisted.x+.0001);
        float phase = angle*floor(6.+5.*seed)+seed*27.+.21*sin(q*3.+seed)+.37*coarse.b;
        float sine = abs(sin(.5*phase));
        float rayDist = sine*r*.22;
        float branch = abs(sin(.5*phase+1.8*sin(.64*q+seed)+.9*coarse.a+.24*grit.g))*r*.17;
        float tip = reach*(.78+.16*cos(3.*angle+10.*seed)+.055*grit.g);
        float taper = 1.-smoothstep(.63*tip,tip,r);
        float width = (.35+2.2*stress)*taper*(1.+.47*grit.r);
        float fissure = min(rayDist,branch+.53);
        float crack = 1.-smoothstep(width*.28,width+aa,fissure);
        crack *= taper*smoothstep(.55,.97,q);
        float ring = exp(-abs(q-1.)*6.);
        float floorMask = 1.-smoothstep(.79,1.+aa/radius,q);
        float dust = (1.-smoothstep(.94,1.75+.44*coarse.a,q))*.69;
        float facing = dot(xy/max(.01,length(xy)),sunward);
        vec3 ash = vec3(.059,.047,.043)*(.15+.85*day)*(.81+.55*grit.b);
        // The inner wall faces the opposite way to the raised outer lip.
        vec3 wall = ash*(.31+2.2*max(0.,-facing)*smoothstep(.41,.99,q));
        vec3 lip = ash*(1.6+2.8*max(0.,facing));
        color = mix(color,ash,dust);
        color = mix(color,wall,floorMask);
        color = mix(color,lip,ring);
        color *= 1.-.92*crack;
        vec3 melt = mix(vec3(.94,.058,.004),vec3(3.4,.68,.05),heat);
        float pool = 1.-smoothstep(.23,.96,q+.54*coarse.g+.27*grit.r);
        // Cooler floating slag crosses the luminous floor. The hot seams
        // stay on the rock when the pilot moves on to another impact.
        float mantle = .5+.5*sin(5.*q+coarse.r*9.+grit.g*5.-clockTime*3.1);
        float slag = smoothstep(.34,.87,mantle+grit.g*.42);
        color += melt*(.04+.96*heat)*(pool*(.39+.78*slag)+.71*ring+.93*crack);
        color += vec3(2.8,1.65,.49)*pool*slag*heat*heat;
        color += vec3(1.,.125,.012)*exp(-fissure*.37)*taper*heat*.48;
        float tipGlow = exp(-abs(r-tip*.72)/max(aa,tip*.055))*crack;
        color += vec3(2.8,.85,.09)*tipGlow*heat;
    }
    if(hotSpot.w>.0) {
        float km = length(local-hotSpot.xyz)*EARTH;
        color += vec3(4.2,1.27,.21)*exp(-km/max(2.1,aa));
    }
    return color;
}

// Individual pools of amber light sit inside the satellite radiance mask.
// Integrate the subpixel street pattern back into the mean at the horizon.
vec3 cities(vec3 rgb, vec2 uv, float regional, float water) {
    float power = max(0.,rgb.r-.42*rgb.b-.003);
    float radiance = max(0.,power-.003);
    vec2 km = (uv-.5)*vec2(40030.,20015.);
    vec2 tile = mat2(.887,.462,-.462,.887)*km*.38;
    float footprint = max(length(dFdx(tile)),length(dFdy(tile)));
    float nearby = 1.-smoothstep(.18,.85,footprint);
    vec2 block = tile + .23*sin(tile.yx*.9) + .37*sin(tile.yx*.23);
    float points = pinlights(block,.82);
    vec2 street = abs(fract(block)-.5);
    float road = 1.-smoothstep(.016,.09+.19*min(footprint,1.),min(street.x,street.y));
    float network = .32 + .48*hash(floor(block)) + road*.89 + 10.*points;
    float intensity = mix(1.,network,nearby);
    vec3 tint = mix(vec3(1.,.32,.065),vec3(1.,.73,.41),smoothstep(.048,.65,power));
    // The VIIRS composite already resolves bright coastal cities.
    float coast = mix(1.-.91*water,1.,regional);
    return tint * intensity * coast * (radiance*2.34+.067*sqrt(radiance));
}

vec3 planetAt(vec3 n, vec3 ray, float h, float inner, float sunAngle) {
    vec3 local = earthBasis*n;
    vec2 uv = sphereUv(local);
    float face = clamp(-dot(ray,n),0.,1.);
    float horizon = pow(1.-face,4.);
    vec3 light = normalize(sun + vec3(.0,.315,.0));
    float noon = dot(n,light);
    float day = smoothstep(-.095,.13,noon);

    // The local maps fade into the globe over a narrow border on each side.
    vec2 detailUV = ((uv-.5)*vec2(360.,180.)-regionSW)/vec2(32.,24.);
    vec2 edge = min(detailUV,1.-detailUV);
    vec2 weight = regionMix*smoothstep(.0,.083,min(edge.x,edge.y));
    vec3 land = texture2D(daylight,uv,-.28).rgb;
    float water = texture2D(oceans,uv,-.36).r;
    vec3 city = texture2D(cityLights,uv,-.42).rgb;
    if (regionMix.x > 0.) {
        vec3 rgb = texture2D(regionDay,detailUV,-.32).rgb;
        float coast = max(rgb.g,rgb.r)-rgb.b*.44;
        float solid = smoothstep(.0008,.007,coast);
        water = mix(water,1.-solid,weight.x);
        // Blue Marble's shaded relief has much darker open water and forests.
        vec3 terrainColor = rgb*vec3(1.22,1.32,1.14)+vec3(.005,.009,.006);
        land = mix(land,terrainColor,weight.x*solid);
    }
    if (regionMix.y > 0.) city = mix(city,texture2D(regionNight,detailUV,-.4).rgb,weight.y);
    water *= 1.-smoothstep(.46,.82,min(land.r,land.g));
    vec3 east = normalize(vec3(local.z,0.,-local.x)+vec3(1.e-7,0.,0.));
    vec2 slope = (texture2D(terrain,uv).xy - 128./255.)*2.;
    vec3 rocky = normalize(local+3.5*(slope.x*east + slope.y*cross(local,east)));
    float incidence = clamp(dot(rocky,earthBasis*light),.0,1.);

    // Narrow shelves trace the shore. Long wave fronts break up the sun path.
    bool detail = fineDetail && !probe && splitTime < 0.;
    float deep = texture2D(oceans,uv,2.9).r;
    float shelf = smoothstep(.01,.75,1.-deep);
    vec3 ground = local*EARTH;
    float pixel = max(.05,max(length(dFdx(ground)),length(dFdy(ground))));
    float swell = field(ground,122.,pixel).b;
    float capillary = detail ? field(ground.zxy,19.,pixel).g : swell;
    vec3 sea = mix(vec3(.003,.021,.084),vec3(.009,.168,.218),shelf);
    sea *= .82+.30*swell+.12*capillary;
    float glimmer = clamp(dot(reflect(ray,n),light),0.,1.);
    float glint = pow(glimmer,73.)*(.13+.31*swell)
        + pow(glimmer,480.)*(.24+.65*capillary+1.15*swell);
    vec3 albedo = mix(land*vec3(.82,.94,1.),sea,water);
    float brightness = .235+1.15*sqrt(mix(incidence,max(noon,0.),water));
    vec3 surface = albedo*brightness + solar*glint*water*(.6+.6*horizon);

    float shadow;
    vec4 skyClouds = cloudLight(local,ray,earthBasis*light,noon,h,inner,pixel,detail,shadow);
    surface *= 1.-vec3(.43,.36,.27)*shadow;
    surface = surface*(1.-skyClouds.a)+skyClouds.rgb;
    vec3 lights = cities(city,uv,weight.y,water);
    vec3 dark = albedo*vec3(.018,.048,.10) + skyClouds.a*vec3(.008,.016,.033);
    dark += lights*(1.-.79*skyClouds.a);
    surface = mix(dark,surface,day);
    if (scarCount>0 && !probe) surface = damagedRock(surface,local,east,earthBasis*light,day,pixel);
    // Scattering near the limb is stronger in blue. Keep mid-distance
    // terrain and the thinner haze above the night side distinct.
    float haze = exp(-face*6.8);
    vec3 air = mix(vec3(.024,.19,.61),vec3(.48,.82,1.21),horizon);
    float dusk = exp(-abs(noon+.015)*15.);
    air = mix(air,vec3(1.22,.32,.11),dusk);
    surface = mix(surface,air*(.044+.98*day+.61*dusk),.85*haze);
    surface += vec3(.25,.60,1.)*horizon*(.02+.19*day);
    surface += solar * exp(-sunAngle*5.4)*(.17+.47*horizon)*day;
    return surface;
}

vec3 planet(vec3 ray, float h, float inner, float sunAngle) {
    vec3 p = vec3(0.,h,0.) + ray * (-h*ray.y - sqrt(max(0.,inner)));
    vec3 n = normalize(p);
    return planetAt(n,ray,h,inner,sunAngle);
}

vec3 environment(vec3 ray) {
    // Broad reflected light from the limb, and thin highlights along hard edges.
    vec3 result = vec3(.042,.063,.108);
    float h = 1. + heightKm/EARTH;
    float line = ray.y + sqrt(1. - 1./(h*h));
    if(line < 0.) {
        float intersection = h*h*(ray.y*ray.y-1.) + 1.;
        result = vec3(.075,.151,.266) + planet(ray,h,intersection,distance(ray,sun))*1.42;
    }
    result += vec3(.48,.86,1.48) * exp(-abs(line)*19.);
    float az = atan(ray.z,ray.x);
    float strip = ray.y - .455 + .27*sin(az+.64);
    result += vec3(3.3,3.8,4.9)*exp(-abs(strip)*34.) * smoothstep(-1.,.85,ray.x);
    result += vec3(.65,.81,1.1) * exp(-abs(ray.y-.83)*8.);
    result += vec3(2.4,2.25,2.05) * exp(-abs(ray.y-.15)*27.)*smoothstep(.25,.9,ray.z);
    result += solar*7.*pow(max(0.,dot(sun,ray)),119.);
    return result;
}

#ifdef FRACTURE
varying vec3 vSource, vPoint, vSide;
varying float vCrust, vEdge;
void main() {
    float h = 1.+heightKm/EARTH;
    vec3 ray = normalize(vPoint-vec3(0.,h,0.));
    float depth = length(vSource);
    vec3 original = vSource/max(.00001,depth);
    float t = splitTime;
    float blast = max(0.,t-1.7);
    float wave = acos(clamp(original.y,-1.,1.));
    // A continuous rock field spans opposite sides of a newly opened
    // fissure. Sample in rest coordinates so it stays on spinning slabs.
    vec3 st = vSource+vec3(.017,.021,.034)*splitSeed;
    vec4 fold = texture(vapor,st*2.38);
    vec4 grain = texture(vapor,st*11.4+.24*fold.rga);
    float noise = .68*fold.g+.32*grain.b;
    float delay = (.17*(noise-.5)+.086*(fold.b-.5))*min(1.,wave*3.);
    float arrival = clamp((3.4/PI2)*wave+delay,0.,1.7);
    float spread = smoothstep(arrival-.1,arrival+.16,t);
    float cooling = exp(-blast*.56);
    float flash = exp(-abs(t-1.78)*7.)*splitMotion;
    vec3 lava = mix(vec3(.96,.051,.003),vec3(1.17,.38,.035),noise*cooling);
    vec3 color;
    if (vCrust > .5) {
        vec3 n = normalize(impactBasis * original);
        vec3 surf = planetAt(n,ray,h,0.,distance(ray,sun));
        float separation = smoothstep(1.68,3.9,t);
        surf *= mix(1.,.28+.6*max(dot(normalize(vSide),sun),0.),separation);
        float px = max(.0001,fwidth(vEdge));
        float width = (.00032+.0028*noise+.005*flash)*smoothstep(0.,1.2,t);
        float d = vEdge*(.65+.73*grain.g);
        float hot = 1.-smoothstep(width,width+px,d);
        float halo = exp(-d*(119.-53.*noise));
        float rim = exp(-abs(t-arrival)*12.)*splitMotion;
        float stress = exp(-d*41.)*spread;
        float splinter = 1.-smoothstep(.0,.074+min(.14,px*5.),abs(fold.r+.25*grain.r-.59));
        // A moving band of fine faults and dark scorched lips surrounds
        // the white-hot line, then cools into a ragged basalt edge.
        color = surf*(1.-stress*(.76+.16*grain.r));
        color += lava*spread*cooling*(hot*(3.8+5.*flash)+halo*(.38+.91*noise));
        color += lava*splinter*stress*cooling*(.8+2.45*rim);
        color += vec3(1.,.76,.38)*hot*spread*(rim*2.7+.94*flash);
        color += vec3(.39,.67,1.)*rim*(.15+.56*halo);
        color += vec3(1.,.38,.09)*flash*(.09+1.13*halo);
        color += vec3(.35,.85,1.)*3.1*exp(-wave*92.)*(1.-smoothstep(.7,1.95,t));
    } else {
        float a = max(0.,1.-depth);
        float strata = sin(154.*a+9.*fold.b+2.3*grain.g);
        float fissure = abs(.57-fold.r-.17*(grain.a-.5)-.048*strata);
        float seam = 1.-smoothstep(.005,.039+min(.08,fwidth(fissure)),fissure);
        float plume = smoothstep(.47,.81,noise+.34*a+.08*strata-.078*blast);
        float crustLight = .16+.67*abs(dot(normalize(vSide),sun));
        float core = smoothstep(.22,.81,a);
        vec3 basalt = vec3(.12,.086,.076)*crustLight*(.23+grain.b+.16*strata);
        float vent = smoothstep(.008,.16,a)*(.23+1.8*plume);
        float temperature = max(cooling,exp(-blast*.38)*core);
        color = basalt + lava*(vent+seam*(.74+1.24*plume)+flash*1.8)*temperature;
        color += vec3(1.,.49,.11)*(core*4.1+seam*plume)*temperature*temperature;
    }
    gl_FragColor=vec4(color,1.);
}
#else
// Project the pressure shell from the original strike, even if the point
// is well off-centre or the camera moves during the rupture.
vec3 pressureCloud(vec3 ray, float h, float t) {
    vec3 focus = impactBasis[1]-vec3(0.,h,0.);
    float travel = dot(ray,focus);
    if (travel<=0. || t<=0. || t>=3.65) return vec3(0.);
    vec3 p = (travel*ray-focus)*impactBasis;
    float r = length(p);
    float scale = clamp(1.7*length(focus),.09,1.);
    float radius = scale*(.012+1.43*t/(1.+.52*t));
    float q = r/radius;
    if (q>1.65) return vec3(0.);
    // Intersect the near side of the shell. Turbulence expands with the
    // blast and breaks into filaments as the dust becomes transparent.
    vec3 local = p/radius - (ray*impactBasis)*sqrt(max(0.,1.-q*q));
    vec3 st = local*.49+vec3(.033,.084,.018)*splitSeed;
    vec4 flow = textureLod(vapor,st-.09*t,0.);
    vec4 fine = textureLod(vapor,st*3.1+.143*flow.rgb-.18*t,0.);
    float n = dot(flow.rb-.5,vec2(.71,.27))+.39*(fine.g-.5);
    float rim = q-1.+n*.24;
    float falloff = smoothstep(.0,.095,t)*exp(-1.16*t)*(1.-smoothstep(2.6,3.64,t));
    float shock = exp(-abs(rim)*55.)*smoothstep(-.38,.12,n);
    float dust = exp(-abs(rim+.16)*4.7)*smoothstep(-.3,.38,n+.12);
    vec3 gas = mix(vec3(1.24,.28,.052),vec3(.21,.14,.13),smoothstep(.04,1.74,t));
    vec3 glow = vec3(2.35,1.36,.74)*shock+gas*dust*1.48;
    glow += vec3(1.,.57,.16)*exp(-3.35*q)*exp(-1.25*t)*2.6;
    return glow*falloff*splitMotion*smoothstep(.0,.24,travel/length(focus));
}

void main() {
    if(probe) {
        vec2 a = (vUv-.5)*vec2(PI2,PI2*.5);
        gl_FragColor = vec4(environment(vec3(cos(a.y)*cos(a.x),sin(a.y),cos(a.y)*sin(a.x))),1.);
        return;
    }
    vec3 ray = skyBasis * normalize(vec3((vUv*2.-1.)*extent,-1.));
    float h = 1. + heightKm/EARTH;
    // Tangent ray of the solid Earth. All distances here are in Earth radii.
    float dip = sqrt(1.-1./(h*h));
    float limb = ray.y + dip;
    float inner = h*h*(ray.y*ray.y-1.) + 1.;
    float sunAngle = distance(ray,sun);
    float aa = max(.0001,fwidth(limb)*.65);
    vec3 color = vec3(.0);
    vec3 cleared = vec3(0.);
    if (splitTime >= 0.) {
        // The solid planet is now rendered by the individual moving cells.
        // The outward pressure front and hot interior sit behind those cells.
        float t = max(0.,splitTime-1.7);
        float r = length(ray.xz)*h;
        vec3 corona = vec3(.11,.46,1.2)*exp(-abs(r-1.)*112.)*exp(-t*4.);
        // The deeper mantle remains luminous between the drifting slabs.
        float hot = smoothstep(.72,1.82,splitTime)*exp(-t*.91);
        vec3 radial = (vec3(0.,h,0.)-ray*(h*ray.y))*impactBasis;
        vec4 billow = textureLod(vapor,radial/(.34+t*.31)+splitSeed*.073,0.);
        float streak = exp(-abs(r-(.38+.74*t+.21*billow.b))*12.);
        corona += vec3(1.,.213,.026)*hot*(1.+billow.g)*(1.34*exp(-2.1*r)+streak*.54);
        corona += vec3(1.,.63,.29)*hot*exp(-r*6.)*(2.8+1.6*billow.r);
        cleared = space(ray,sunAngle) + corona*smoothstep(-.1,.08,-ray.y)+pressureCloud(ray,h,t);
        if (splitTime < 5.6) {
            gl_FragColor = vec4(cleared,1.);
            return;
        }
    }
    if (limb > -aa) {
        color = space(ray,sunAngle);
        float alt = max(limb,0.) * dip * h*h * EARTH;
        float lit = dot(normalize(vec3(0.,1.,0.)-ray*ray.y),sun);
        float light = smoothstep(-.41,.08,lit);
        float limbDay = .06+.94*light;
        vec3 air = vec3(.032,.205,.88)*exp(-alt/23.)
            + vec3(.49,.85,1.2)*exp(-alt/6.)
            + vec3(.009,.046,.16)*exp(-alt/67.);
        color += limbDay * air;
        color += solar * exp(-sunAngle*5.-alt/54.)*.75;
    }
    if (limb < aa) {
        vec3 earth = planet(ray,h,inner,sunAngle);
        color = mix(earth,color,smoothstep(-aa,aa,limb));
    }
    if(heightKm < 155.) {
        float depth = 1.-smoothstep(55.,155.,heightKm);
        float day = smoothstep(-.42,.07,sun.y);
        float path = exp(-abs(ray.y+.045)*2.7);
        vec3 haze = mix(vec3(.005,.012,.038),vec3(.055,.27,.75),day);
        float veil = depth*(.12+.63*path);
        color = mix(color,haze*(.6+.66*path),veil);
        color += depth*solar*day*exp(-sunAngle*3.5)*.29;
    }
    if (splitTime >= 0.) color = mix(cleared,color,smoothstep(5.6,7.2,splitTime));
    gl_FragColor = vec4(color,1.);
}
#endif
