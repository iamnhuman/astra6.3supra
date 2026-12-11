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

// All lengths in the cloud field are kilometres. Only large-scale weather
// comes from the satellite map. Never magnify its pixels into cloud edges.
vec3 cloudPoint(vec3 ray, float h, float inner, float km) {
    float r = 1.+km/EARTH;
    float t = -h*ray.y - sqrt(max(0.,inner+(r-1.)*(r+1.)));
    return earthBasis*((vec3(0.,h,0.)+ray*t)*EARTH);
}

vec4 field(vec3 km, float period, float footprint) {
    float lod = log2(max(1.,64.*footprint/period));
    return textureLod(vapor,km/period,lod);
}

// A rounded bank with a flatter base. The cellular component breaks the
// underside into tufts. Suppress small features below the pixel footprint.
float waterContent(vec4 cells, float weather, float level, float detail) {
    float billow = .42*(cells.r-.5)+.48*(cells.a-.5)+.17*(cells.b-.5);
    float edge = level-.33;
    float falloff = .74*edge*edge+.14*(1.-smoothstep(0.,.19,level));
    return smoothstep(-.06,.235,weather+billow+detail-falloff);
}

// Integrate extinction towards the ground. Every sample sees a different
// altitude and a different section of the cloud, including in banked views.
vec4 cloudLight(vec3 local, vec3 ray, vec3 light, float noon, float h,
                float inner, float pixel, bool fine, out float shadow) {
    vec3 dir = earthBasis*ray;
    vec3 centre = splitTime>=0. ? local*(EARTH+3.6) : cloudPoint(ray,h,inner,3.6);
    vec3 normal = normalize(centre);
    vec2 weatherUV = sphereUv(normal)+vec2(cloudPhase+clockTime*.000001,0.);
    float mapWidth = float(textureSize(clouds,0).x);
    float lod = log2(max(1.,mapWidth*max(74.,pixel)/(PI2*EARTH)));
    float weatherMap = textureLod(clouds,vec2(weatherUV.x,clamp(weatherUV.y,.01,.99)),lod).r;
    // Start with the weather fronts, then curl the banks using two
    // independently oriented scales of continuous 3-D turbulence.
    vec3 wind = clockTime*vec3(.034,.008,-.015);
    vec4 front = field(centre+wind,1243.,pixel);
    vec3 eddy = 52.*(front.gbr-.5);
    vec4 bank = field(centre.zxy+eddy+wind.zxy,317.,pixel);
    vec3 shift = wind + .51*eddy.yzx + 11.*(bank.rgb-.5);
    float cover = .54*(weatherMap-.27)+.43*(front.r-.5)+.36*(bank.g-.5);
    vec3 upward = -dir/max(.22,-dot(dir,normal));
    vec3 sunStep = light/max(.135,noon);
    vec3 projected = local*EARTH+sunStep*3.6+shift;
    vec4 blocker = field(projected,97.,max(2.,pixel));
    shadow = waterContent(blocker,cover,.42,0.)*smoothstep(-.04,.14,noon);
    float elevation = sqrt(clamp(noon+.04,0.,1.));
    vec3 ambient = mix(vec3(.082,.119,.19),vec3(.34,.443,.58),elevation);
    vec3 direct = mix(vec3(1.34,.48,.16),vec3(1.14,1.12,1.09),smoothstep(.02,.32,noon));
    direct *= .24+.95*elevation;
    float sheen = pow(max(0.,dot(dir,light)),6.);

    int steps = fine ? 7 : 4;
    if (probe || pixel>22.) steps = 2;
    float lengthKm = 5.6/float(steps);
    float extinction = .89*lengthKm*sqrt(length(upward));
    float transmission = 1.;
    vec3 radiance = vec3(0.);
    for (int i=0;i<7;i++) {
        if (i>=steps || transmission<.015) break;
        float level = 1.-(float(i)+.5)/float(steps);
        vec3 p = centre+shift+upward*((level-.5)*5.6);
        vec4 cells = field(p,97.,pixel);
        float detail = 0.;
        if (fine) {
            vec4 tufts = field(p.yzx+3.1*(cells.rgb-.5),26.7,pixel);
            detail = .205*(tufts.a-.5)+.16*(tufts.g-.5);
        }
        float rho = waterContent(cells,cover,level,detail);
        // Sample toward the light for a cool shaded base and bright,
        // silver sunward rims. Beer-Lambert coverage stays step-size aware.
        vec4 ahead = field(p+light*2.65,97.,max(pixel,1.55));
        float above = waterContent(ahead,cover,level+.47*max(noon,0.),0.);
        float sunlit = exp(-1.38*above)*(.51+.49*level);
        float gain = sunlit*(1.+.37*sheen+.15*(1.-rho));
        vec3 scatter = ambient*(.63+.54*level)+direct*gain;
        float opacity = 1.-exp(-rho*extinction);
        radiance += transmission*opacity*scatter;
        transmission *= 1.-opacity;
    }
    if (fine) {
        vec3 high = cloudPoint(ray,h,inner,10.6)+wind*1.7;
        vec3 curl = field(high.yzx,501.,pixel).rgb-.5;
        vec4 silk = field(high*vec3(.49,1.,1.54)+curl*22.,112.,pixel);
        float mist = .22*smoothstep(.35,.82,silk.b+.18*(silk.a-.5))
            *smoothstep(.26,.72,front.b+.17*weatherMap);
        radiance = mix(radiance,ambient+direct*.62,mist);
        transmission *= 1.-mist;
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
