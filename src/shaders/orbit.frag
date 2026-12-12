#ifndef FRACTURE
varying vec2 vUv;
#endif
uniform float splitTime, splitSeed;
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
    // Soften just the boundary texels of each 8x8 luma block. Preserve
    // the original derivatives, in particular on nearly tangent rays.
    vec2 edge = mod(uv*fp.texels+4.,8.)-4.;
    vec2 weight = clamp(edge*2.,-1.,1.)*(1.-smoothstep(.5,1.5,abs(edge)));
    uv -= weight*(fp.texels>3000. ? .05 : .03)/fp.texels;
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
vec2 reliefAt(inout vec2 p, vec2 sunSlope, Footprint fp, float pixel, bool fine, bool iceDeck) {
    float fade = reliefMix*(1.-smoothstep(1.4,5.,pixel));
    if (fade<=.0 || probe) return vec2(0.);
    vec3 wind = vec3(p,iceDeck ? 19. : 3.);
    vec3 stream = field(wind,73.,pixel).rgb-.5;
    vec3 curl = field(wind.yzx+3.4*stream,17.6,pixel).rgb-.5;
    // Continuous horizontal shear breaks up straight scan lines without
    // scattering the whole bank, and advects with its parent layer.
    p += fade*(1.46*stream.xy+.61*curl.yz);
    vec2 pos = p+stream.yz*3.6+curl.zx*.78;
    vec2 lightStep = sunSlope/max(1.,length(sunSlope))*clamp(1.1*pixel,.21,1.68);
    mat2 flow = iceDeck ? mat2(.54,-.16,.13,1.09) : mat2(.86,.51,-.51,.86);
    vec2 detail = reliefBand(pos,lightStep,flow/269.,fp);
    detail += .76*reliefBand(pos+curl.xy*.26,lightStep*.76,mat2(.47,-.88,.88,.47)*flow/87.,fp);
    if (fine && pixel<.82) {
        detail += .52*(1.-smoothstep(.32,.82,pixel))*
            reliefBand(pos,lightStep*.58,mat2(.92,.39,-.39,.92)*flow/29.,fp);
    }
    return clamp(detail,vec2(-.52,-.45),vec2(.52,.45))*fade;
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
    float map = textureLod(clouds,uv,lod).r;
    vec4 curl = field(flow.zxy*vec3(.71,1.35,1.),71.,pixel);
    float edge = map*(1.-map);
    float cover = map+edge*(.71+.81*(wind.g-.5)+.91*(curl.b-.5));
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
    float forward = pow(max(0.,dot(dir,sunlight)),7.);
    float slant = inversesqrt(max(.2,mu));
    float transmission = 1.;
    vec3 radiance = vec3(0.);

    // High, thin ice filaments and the sunlit crowns of deeper systems.
    // Clear pixels have exactly zero opacity, including in the gaps below.
    vec2 crest = high.xy+2.34*wind;
    fp.frozen = iceFraction(crest,fp);
    vec2 filaments = vec2(0.);
    if (fp.frozen>0. || fp.globalDepth.y>0.) filaments = reliefAt(crest,sunSlope,fp,pixel,fine,true);
    float upper = decks(crest,fp,1.).y*(1.+.84*filaments.x);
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
    vec2 summit = reliefAt(bank,sunSlope,fp,pixel,fine,false);
    float slopeLight = exp2(1.23*summit.y+.17*summit.x);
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
        float lit = topLight*exp(-.86*path*blocker/max(noon,.24));
        float silver = max(0.,column-blocker)/(1.+column);
        vec3 scatter = ambient*(.67+.39*z)+direct*(lit*(.92+.23*forward)+.37*silver)*slopeLight;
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
        float phase = angle*floor(6.+5.*seed)+seed*27.+.21*sin(q*3.+seed);
        float sine = abs(sin(.5*phase));
        float rayDist = sine*r*.22;
        float branch = abs(sin(.5*phase+1.8*sin(.64*q+seed)+.9*coarse.a))*r*.17;
        float tip = reach*(.78+.16*cos(3.*angle+10.*seed)+.055*grit.g);
        float taper = 1.-smoothstep(.63*tip,tip,r);
        float width = (.35+2.2*stress)*taper;
        float crack = 1.-smoothstep(width*.28,width+aa,min(rayDist,branch+.53));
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
        color += melt*(.04+.96*heat)*(pool+.71*ring+.93*crack);
        color += vec3(1.,.125,.012)*exp(-rayDist*.37)*taper*heat*.36;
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
    surface *= 1.-vec3(.57,.48,.35)*shadow;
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
uniform mat3 impactBasis;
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
    vec2 st = vSource.xz+vSource.y*vec2(.42,.17)+vec2(.017,.021)*splitSeed;
    float veins = texture2D(clouds,st*.34).r;
    float rock = texture2D(clouds,st*1.89+.08*veins).r;
    float noise = .68*veins+.32*rock;
    float arrival = .71*wave+.21*noise+.065*sin(dot(st,vec2(16.,21.)));
    float spread = smoothstep(arrival-.1,arrival+.16,t);
    float cooling = exp(-blast*.56);
    float flash = exp(-abs(t-1.78)*7.);
    vec3 lava = vec3(1.,.118,.009)+vec3(.0,.38,.055)*pow(noise,2.);
    vec3 color;
    if (vCrust > .5) {
        vec3 n = normalize(impactBasis * original);
        vec3 surf = planetAt(n,ray,h,0.,distance(ray,sun));
        float separation = smoothstep(1.68,3.9,t);
        surf *= mix(1.,.28+.6*max(dot(normalize(vSide),sun),0.),separation);
        float px = max(.0001,fwidth(vEdge));
        float width = (.00025+.002*noise+.005*flash)*smoothstep(0.,1.2,t);
        float hot = 1.-smoothstep(width,width+px,vEdge);
        float halo = exp(-vEdge*(134.-53.*noise));
        float rim = exp(-abs(t-arrival)*16.);
        color = surf + lava*spread*cooling*(hot*(3.8+7.*flash)+halo*(.4+.95*noise));
        color += vec3(.48,.82,1.)*rim*.64;
        color += vec3(1.,.38,.09)*flash*(.22+1.4*halo);
        color += vec3(.35,.85,1.)*3.1*exp(-wave*92.)*(1.-smoothstep(.7,1.95,t));
    } else {
        // Freshly exposed rock cools from the outer rim toward the mantle.
        float a = max(.0,1.-depth);
        float plume = smoothstep(.37,.94,noise+.45*a-.043*blast);
        float crustLight = .12+.4*abs(dot(normalize(vSide),sun));
        color = vec3(.18,.079,.054)*crustLight*(.4+rock);
        color += lava * (plume*2.7+.09+1.5*a+flash*2.7)*cooling;
        color += vec3(1.,.49,.11)*smoothstep(.52,.98,a)*cooling*5.;
    }
    gl_FragColor=vec4(color,1.);
}
#else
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
        float fire = exp(-abs(t-.18)*3.)*smoothstep(1.3,1.86,splitTime);
        float front = abs(r-(.47+t*1.82));
        vec3 corona = vec3(.11,.46,1.2)*exp(-abs(r-1.)*112.)*exp(-t*5.);
        corona += vec3(1.,.26,.075)*fire*exp(-front*7.)*3.;
        corona += vec3(1.,.63,.35)*smoothstep(.05,.38,t)*exp(-t*1.4-front*59.)*4.8;
        float hot = smoothstep(1.3,1.82,splitTime)*exp(-t*.77);
        corona += vec3(1.,.245,.042)*hot*(2.3*exp(-1.9*r)+5.*exp(-8.*r));
        cleared = space(ray,sunAngle) + corona*smoothstep(-.1,.08,-ray.y);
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
