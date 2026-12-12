uniform vec3 emitters[2];
uniform vec2 aim;
uniform vec4 viewport;
uniform float focusDepth, elapsed, impact, charge, phase, motion;
uniform float localHit;
uniform vec3 surface;
uniform float arrival, period, contactTime, launchGlow;

varying vec2 coord;
varying vec2 distances;
varying float radius;
flat varying int kind;
flat varying float power;

float randomValue(float x) {
    float n = fract(.1031*x+phase);
    n *= n+33.33;
    return fract(n*(n+n));
}

float progressAt(float age) {
    float t = min(1.,age/arrival);
    return t*1.35/(1.+.35*t);
}

void main() {
    int id = gl_InstanceID;
    vec2 halfFrame = viewport.zw*.5;
    vec2 lens = halfFrame*vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
    vec2 target = aim*halfFrame;
    float unit = max(.84,viewport.w*.00124);
    float invEnd = 1./focusDepth;
    vec2 center = target;
    float invDepth = invEnd;
    float contact = impact*smoothstep(0.,.018,contactTime);
    power = charge;
    coord = position.xy;
    radius = unit;
    distances = vec2(0.);

    if (id == 4) {
        kind = localHit>0. ? 5 : 2;
        power *= contact;
        center += coord*unit*48.;
        // Keep the optical flash just clear of the struck face. The beam
        // endpoints below retain the exact geometric contact depth.
        invDepth *= 1.+.001*localHit;
    } else if (id >= 7) {
        // Most droplets lift off the tangent plane, while a few skim along
        // it. The next wave of hot fragments follows the next visible packet.
        kind = 3;
        float k = float(id);
        float delay = .13*pow(randomValue(k+46.),2.);
        float clock = elapsed-arrival-delay;
        float seed = k+floor(clock/period)*17.13;
        float life = period*(.62+.38*randomValue(seed+7.));
        float age = min(contactTime-delay,mod(clock,period));
        float t = clamp(age/life,0.,1.);
        float angle = 6.2831853*randomValue(seed+4.);
        float lift = sqrt(max(0.,1.-surface.z*surface.z));
        vec2 up = vec2(-surface.y,surface.x);
        vec2 disk = cos(angle)*surface.xy+sin(angle)*up*surface.z;
        vec2 reach = disk*(13.+47.*randomValue(seed+91.));
        reach += up*lift*(4.+42.*randomValue(seed+12.));
        vec2 fall = up*lift*(3.+13.*randomValue(seed+65.));
        vec2 velocity = reach*(1.8-1.6*t)-2.*fall*t;
        float speed = max(.001,length(velocity));
        vec2 axis = velocity/speed;
        float lengthScale = 1.1+min(6.,speed*.014/life);
        vec2 trail = axis*coord.y*lengthScale+vec2(-axis.y,axis.x)*coord.x*(1.42-.56*t);
        center += unit*(reach*t*(1.8-.8*t)-fall*t*t+trail);
        power *= contact*smoothstep(0.,.06,t)*(1.-smoothstep(.19,1.,t));
        power *= .5+randomValue(seed+33.);
        distances.x = t;
    } else {
        // Work in camera space until the start is in front of the lens.
        // A prism can cross the eye plane when looking around the cockpit.
        vec3 source = emitters[id%2];
        vec3 focus = vec3(target/lens,-1.)*focusDepth;
        float nearClip = min(.04,.5*focusDepth);
        float cut = source.z>-nearClip ? (nearClip+source.z)/(focusDepth+source.z) : 0.;
        vec3 start = mix(source,focus,cut);
        float invStart = 1./max(nearClip,-start.z);
        vec2 offset = start.xy*lens*invStart-target;
        // Clip the offscreen portion with a halo-sized guard band, keeping
        // inverse depth on the same projected line as the original prism.
        vec2 bound = halfFrame+unit*48.-sign(offset)*target;
        vec2 limit = bound/max(abs(offset),vec2(.001));
        float visible = min(1.,min(limit.x,limit.y));
        vec2 from = target+offset*visible;
        invStart = mix(invEnd,invStart,visible);
        float base = min(unit*3.1,unit+.0065*lens.y*invStart);
        float tip = min(unit*3.1,unit+.0065*lens.y*invEnd);
        float span = length(target-from);
        vec2 axis = (target-from)/max(span,.001);
        vec2 normal = vec2(-axis.y,axis.x);

        if (id < 2) {
            kind = 0;
            float progress = progressAt(elapsed);
            float p = uv.y*progress;
            distances = vec2(p,progress-p)*span;
            radius = mix(base,tip,p)*(.74+.26*charge);
            // Interpolate *signed pixel distance*, not normalised UVs.
            // This keeps the white spine straight through both triangles
            // even when the near end is several times as wide as the far end.
            coord = vec2(position.x*radius*13.,p);
            center = mix(from,target,p)+normal*coord.x;
            invDepth = mix(invStart,invEnd,p);
        } else if (id < 4) {
            kind = 1;
            center = from+coord*base*(18.+3.*launchGlow);
            invDepth = invStart;
            if (cut>0.) power = 0.;
        } else {
            kind = 4;
            float beat = mod(elapsed,period);
            float progress = progressAt(beat);
            vec2 flare = normal*coord.x*8.+axis*coord.y*19.;
            center = mix(from,target,progress)+flare*mix(base,tip,progress);
            invDepth = mix(invStart,invEnd,progress);
            power *= motion*smoothstep(0.,.18,progress)*(1.-smoothstep(.81,1.,progress));
            power *= smoothstep(24.,88.,span);
        }
    }
    // Projective depth is affine in 1/z. Keeping w=1 lets hardware depth
    // testing occlude the beam behind the car without writing gl_FragDepth.
    float depth = -projectionMatrix[2][2]+projectionMatrix[3][2]*invDepth;
    gl_Position = power<.0001 ? vec4(2.,2.,2.,1.) : vec4(center/halfFrame,depth,1.);
}
