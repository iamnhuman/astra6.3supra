uniform float elapsed, phase, motion, impact;
uniform vec3 surface;
uniform float arrival, period, contactTime, launchGlow;
varying vec2 coord;
varying vec2 distances;
varying float radius;
flat varying int kind;
flat varying float power;

const vec3 light = vec3(.93,.995,1.);
const vec3 plasma = vec3(.016,.78,1.);
const vec3 scatter = vec3(.035,.29,1.);
const vec3 violet = vec3(.23,.061,1.);

float gaussian(float x) {
    return exp(-x*x);
}

// The inverse of progressAt gives every point on the ribbon the same
// pulse clock as the moving tip, including the moment of first contact.
vec3 ribbon() {
    float p = coord.y;
    float age = elapsed-arrival*p/(1.35-.35*p);
    float delay = mod(age+.5*period,period)-.5*period;
    float detail = smoothstep(24.,96.,distances.x+distances.y)*motion;
    float packet = gaussian(delay/(delay<0. ? .009 : .031))*detail;
    float width = radius*(1.+.22*packet);
    float d = coord.x/width;
    float r = abs(d);
    // Integrate the narrowest Gaussian over the pixel footprint.
    float filtered = sqrt(width*width+1./6.);
    float core = gaussian(coord.x/filtered)*width/filtered;
    float sheath = gaussian(d*.59);
    float haze = .39*gaussian(d*.28)+.089*gaussian(d*.16);
    vec3 rgb = light*4.35*core+plasma*1.24*sheath+scatter*haze;
    rgb += packet*(light*1.36*core+plasma*.86*gaussian(d*.37));

    // Two counterwound threads rise out of the halo and flare around each
    // pulse. Keep the white centre straight even on extremely short shots.
    float spin = 29.*p+phase*4.-elapsed*10.;
    float wave = sin(spin+.54*sin(7.*p+phase-3.*elapsed));
    float curl = (3.54+1.35*packet)*wave;
    float fringe = gaussian((d-curl)*1.68);
    float back = gaussian((d+curl)*1.24);
    rgb += (plasma*.38*fringe+violet*.44*back)*detail*(.54+.95*packet);
    float cap = smoothstep(0.,width*2.+abs(coord.x),min(distances.x,distances.y));
    float fade = mix(1.-smoothstep(.88,1.,p),1.,impact);
    return rgb*cap*fade*(1.-smoothstep(8.,11.2,r));
}

vec3 strike(float r) {
    // Separate the foreshortened surface ripple from the round optical
    // glint. Irregular gaps break the wave up as it spreads and cools.
    vec2 up = vec2(-surface.y,surface.x);
    vec2 plane = vec2(dot(coord,surface.xy),dot(coord,up)/surface.z);
    float a = atan(plane.y,plane.x+.00001);
    float t = min(contactTime,mod(elapsed-arrival,period))/period;
    float ring = length(plane);
    float turbulence = sin(7.*a+phase)+.53*sin(17.*a+1.2)+.3*sin(32.*a+phase);
    float arc = ring-(.075+.73*t*(1.76-.76*t))*(1.+.048*turbulence);
    float aa = max(.018,fwidth(ring)*.59);
    float crest = gaussian(arc/(aa+.024*(1.-t)));
    float dust = gaussian((arc+.073)/.123);
    float textureMask = smoothstep(-1.2,.73,turbulence+.37*sin(37.*a+phase));
    float wave = motion*smoothstep(0.,.09,t)*(1.-smoothstep(.22,1.,t));
    vec3 cloud = mix(vec3(1.,.21,.033),vec3(1.,.63,.18),textureMask);
    vec3 rgb = cloud*(.71*crest+.23*dust)*wave*(.11+.89*textureMask);

    float burst = gaussian(t*5.2)*motion;
    float fans = pow(max(0.,cos(13.*a+.92*turbulence+phase)),8.);
    rgb += vec3(1.,.41,.062)*fans*gaussian(r*3.7)*(.23+.51*burst);
    rgb += light*6.*gaussian(r*22.)+vec3(1.,.53,.13)*1.16*gaussian(r*11.);
    rgb += vec3(1.,.17,.018)*.32*gaussian(r*5.5);
    rgb += vec3(1.,.58,.25)*burst*.62*gaussian(r*6.7);
    return rgb;
}

void main() {
    vec3 rgb;
    if (kind == 0) {
        rgb = ribbon();
    } else if (kind == 3) {
        float taper = (1.-coord.y*coord.y)*(1.-smoothstep(.55,1.,abs(coord.x)));
        float hot = (.5+.5*coord.y)*(1.-distances.x);
        vec3 coal = mix(vec3(1.,.091,.014),vec3(1.,.88,.52),hot);
        rgb = coal*3.4*gaussian(coord.x*1.78)*taper;
    } else {
        float r = length(coord);
        if (kind == 1) {
            float flare = gaussian(coord.y*33.)*gaussian(coord.x*2.36);
            rgb = light*4.2*gaussian(r*13.)+plasma*1.35*gaussian(r*6.8)
                + scatter*.31*gaussian(r*3.19);
            rgb += vec3(.39,.66,1.)*flare*(.34+.45*launchGlow);
        } else if (kind == 2) {
            rgb = strike(r);
        } else if (kind == 5) {
            // A short electric arc and the incandescent point on the panel.
            // The physical breakup and the travelling shards are separate.
            float flash = motion*exp(-12.*contactTime);
            float streak = gaussian(coord.y*58.)*gaussian(coord.x*2.3);
            rgb = light*6.*gaussian(r*13.)+plasma*(.5+flash)*gaussian(r*5.);
            rgb += vec3(1.,.51,.15)*flash*(1.8*gaussian(r*3.)+2.*streak);
        } else {
            float y = coord.y*(coord.y>0. ? 5.1 : 2.24);
            rgb = light*2.91*gaussian(r*5.)+plasma*.85*gaussian(coord.x*3.)*gaussian(y);
        }
        rgb *= 1.-smoothstep(.82,1.,r);
    }
    gl_FragColor = vec4(rgb*power*(.78+.22*motion),1.);
}
