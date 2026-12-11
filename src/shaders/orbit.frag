varying vec2 vUv;
uniform sampler2D daylight, cityLights, terrain, clouds, oceans, milkyWay, lunar;
uniform mat3 skyBasis, earthBasis, celestialBasis;
uniform vec2 extent;
uniform vec3 sun, moon;
uniform float heightKm, clockTime, cloudPhase;
uniform bool probe;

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

// Diffuse shell with a second intersection for cloud shadows and parallax.
float cloud(vec2 st) {
    float c = texture2D(clouds,st).r;
    float detail = texture2D(clouds,st*vec2(7.,5.) + vec2(.34,-.12)).r;
    float wisps = texture2D(clouds,st.yx*vec2(14.,29.)).r;
    c += c*(1.-c)*((detail-.31)*.82+(wisps-.32)*.42);
    return smoothstep(.045,.90,c);
}
vec3 planet(vec3 ray, float h, float inner, float sunAngle) {
    vec3 p = vec3(0.,h,0.) + ray * (-h*ray.y - sqrt(max(0.,inner)));
    vec3 n = normalize(p);
    vec3 local = earthBasis*n;
    vec2 uv = sphereUv(local);
    float face = max(.0,-dot(ray,n));
    float horizon = pow(max(0.,1.-face),4.);
    vec3 light = normalize(sun + vec3(.0,.315,.0));
    float noon = dot(n,light);
    float day = smoothstep(-.095,.13,noon);
    vec3 land = texture2D(daylight,uv).rgb;
    float water = texture2D(oceans,uv).r;
    vec3 city = texture2D(cityLights,uv).rgb;
    vec3 east = normalize(vec3(local.z,0.,-local.x));
    vec2 slope = (texture2D(terrain,uv).xy - 128./255.)*2.;
    vec3 rocky = normalize(local+3.*(slope.x*east + slope.y*cross(local,east)));
    // Deep water with a broad sun path and a sharper Fresnel highlight.
    float glimmer = max(0.,dot(reflect(ray,n),light));
    float sparkle = texture2D(clouds,uv*16.).r;
    float glint = pow(glimmer,110.)*.41 + pow(glimmer,780.)*(.7+sparkle);
    vec3 sea = land*vec3(.22,.60,1.05) + vec3(.001,.008,.04);
    vec3 albedo = mix(land*vec3(.7,.86,.93),sea,water);
    float incidence = clamp(dot(rocky,earthBasis*light),.0,1.);
    float brightness = .21+1.17*sqrt(incidence);
    vec3 surface = albedo*brightness + solar*glint*water;
    float d = sqrt(max(0.,inner+.0023));
    vec3 cloudNormal = normalize(vec3(0.,h,0.)+ray*(-h*ray.y-d));
    vec2 drift = vec2(cloudPhase+clockTime*.000004,0.);
    vec2 cuv = sphereUv(earthBasis*cloudNormal)+drift;
    float density = cloud(cuv);
    // Nearby cloud tops catch light on the solar side, with fine self-shadowing.
    vec2 lightStep = (sphereUv(earthBasis*normalize(cloudNormal+light*.0013))-sphereUv(earthBasis*cloudNormal));
    float relief = density - cloud(cuv + lightStep);
    vec2 shadowUv = sphereUv(earthBasis*normalize(n + light*(.00125/max(noon,.15)))) + drift;
    surface *= 1.-.49*cloud(shadowUv);
    vec3 skyLight = vec3(.13,.25,.47);
    vec3 cloudColor = mix(skyLight,vec3(1.,.996,.99),sqrt(clamp(noon+.09,.0,1.)));
    cloudColor *= .73+.53*density + clamp(relief,-.27,.36);
    cloudColor *= mix(vec3(1.28,.69,.39),vec3(1.),smoothstep(0.,.29,noon));
    surface = mix(surface,cloudColor,density*.985);
    // Keep the night side in cool earthshine, with gold light below clouds.
    vec3 dark = albedo*vec3(.012,.022,.055) + density*vec3(.003,.006,.015);
    dark += max(vec3(0.),city-vec3(.008,.01,.023))*vec3(3.4,1.77,.54)*(1.-.72*density);
    surface = mix(dark,surface,day);
    // The long optical path at the limb scatters blue light across the disk.
    float haze = exp(-face*5.6);
    vec3 air = mix(vec3(.018,.155,.53), vec3(.40,.76,1.14),horizon);
    float dusk = exp(-abs(noon+.015)*15.);
    air = mix(air,vec3(1.2,.31,.10),dusk);
    surface = mix(surface,air*(.055+.98*day+.61*dusk),.87*haze);
    surface += vec3(.25,.60,1.)*horizon*(.02+.19*day);
    surface += solar * exp(-sunAngle*5.4)*(.17+.47*horizon)*day;
    return surface;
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
    gl_FragColor = vec4(color,1.);
}
