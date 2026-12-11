uniform float elapsed, phase, motion, impact;
varying vec2 coord;
varying vec2 distances;
varying float radius;
flat varying int kind;
flat varying float power;

const vec3 light = vec3(.93,.995,1.);
const vec3 plasma = vec3(.016,.78,1.);
const vec3 scatter = vec3(.035,.29,1.);

float gaussian(float x) {
    return exp(-x*x);
}

void main() {
    vec3 rgb;
    if (kind == 0) {
        // Packets of energy widen the luminous sheath without bending the
        // optical axis. Stretch them slightly as they leave the prism.
        float p = coord.y;
        float travel = p/(1.38-.38*p);
        float head = fract(travel*1.64-elapsed*3.1+phase+.5)-.5;
        float packet = gaussian(head/(head<0. ? .143 : .073));
        packet *= motion*smoothstep(18.,85.,distances.x+distances.y);
        float r = radius*(1.+.15*packet);
        float d = abs(coord.x)/r;
        // Integrate the narrowest Gaussian over the pixel footprint,
        // conserving its intensity as the two beams recede into the scene.
        float filtered = sqrt(r*r+1./6.);
        float core = gaussian(coord.x/filtered)*r/filtered;
        float sheath = gaussian(d*.54);
        float haze = .38*gaussian(d*.28)+.085*gaussian(d*.16);
        rgb = light*4.45*core + plasma*1.36*sheath + scatter*haze;
        rgb += packet*(light*1.45*core+plasma*.78*gaussian(d*.37));
        // Fade the near halo into the emitting facet. A miss disperses
        // into space, while a hit stays coherent up to the hot spot.
        float cap = smoothstep(0.,r*2.+abs(coord.x),min(distances.x,distances.y));
        float farFade = mix(1.-smoothstep(.88,1.,p),1.,impact);
        rgb *= cap*farFade*(1.-smoothstep(8.,11.2,d));
    } else if (kind == 3) {
        float taper = (1.-coord.y*coord.y)*(1.-smoothstep(.55,1.,abs(coord.x)));
        vec3 hot = mix(vec3(1.,.23,.04),vec3(1.,.88,.52),.5+.5*coord.y);
        rgb = hot*3.4*gaussian(coord.x*1.78)*taper;
    } else {
        float r = length(coord);
        if (kind == 1) {
            rgb = light*3.6*gaussian(r*8.7)+plasma*1.35*gaussian(r*4.6)
                + scatter*.29*gaussian(r*2.1);
        } else if (kind == 2) {
            rgb = vec3(1.,.975,.89)*5.6*gaussian(r*8.4)
                + vec3(1.,.48,.13)*.94*gaussian(r*4.4)
                + vec3(1.,.19,.033)*.18*gaussian(r*2.3);
        } else {
            rgb = light*2.8*gaussian(r*4.5)+plasma*.79*gaussian(r*2.55);
        }
        rgb *= 1.-smoothstep(.82,1.,r);
    }
    gl_FragColor = vec4(rgb*power*(.78+.22*motion),1.);
}
