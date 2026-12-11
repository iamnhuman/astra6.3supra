uniform vec3 emitters[2];
uniform vec2 aim;
uniform vec4 viewport;
uniform float focusDepth, elapsed, impact, charge, phase, motion;

varying vec2 coord;
varying vec2 distances;
varying float radius;
flat varying int kind;
flat varying float power;

const float arrival = .085;

float randomValue(float x) {
    float n = fract(.1031*x+phase);
    n *= n+33.33;
    return fract(n*(n+n));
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
    float since = max(0.,elapsed-arrival);
    float contact = impact*smoothstep(0.,.017,since);
    power = charge;
    coord = position.xy;
    radius = unit;
    distances = vec2(0.);

    if (id == 4) {
        kind = 2;
        power *= contact;
        center += coord*unit*15.;
    } else if (id >= 7) {
        // A short, decelerating spray. Stagger births so there is no
        // pre-existing cloud of fragments on the first frame of contact.
        kind = 3;
        float k = float(id);
        float life = .12+.18*randomValue(k);
        float cycle = since/life+randomValue(k+46.);
        float t = fract(cycle);
        float seed = k+floor(cycle)*17.13;
        float angle = 6.2831853*randomValue(seed+4.);
        vec2 reach = vec2(cos(angle),sin(angle))*(9.+31.*randomValue(seed+91.));
        vec2 fall = vec2(0.,2.+8.*randomValue(seed+65.));
        vec2 velocity = reach*(1.8-1.6*t)-2.*fall*t;
        float speed = max(.001,length(velocity));
        vec2 axis = velocity/speed;
        float lengthScale = 1.2+min(3.7,speed*.011/life);
        vec2 trail = axis*coord.y*lengthScale+vec2(-axis.y,axis.x)*coord.x*1.16;
        center += unit*(reach*t*(1.8-.8*t)-fall*t*t+trail);
        power *= contact*step(1.,cycle)*smoothstep(0.,.07,t)*(1.-smoothstep(.14,1.,t));
        power *= .55+randomValue(seed+33.);
    } else {
        // Work in camera space until the start is in front of the lens.
        // A prism can cross the eye plane when looking around the cockpit.
        vec3 source = emitters[id%2];
        vec3 focus = vec3(target/lens,-1.)*focusDepth;
        float cut = source.z>-.04 ? (.04+source.z)/(focusDepth+source.z) : 0.;
        vec3 start = mix(source,focus,cut);
        float invStart = 1./max(.04,-start.z);
        vec2 offset = start.xy*lens*invStart-target;
        // Clip the offscreen portion with a halo-sized guard band, keeping
        // inverse depth on the same projected line as the original prism.
        vec2 bound = halfFrame+unit*48.-sign(offset)*target;
        vec2 limit = bound/max(abs(offset),vec2(.001));
        float visible = min(1.,min(limit.x,limit.y));
        vec2 from = target+offset*visible;
        invStart = mix(invEnd,invStart,visible);
        float base = min(unit*3.1,unit+.0065*lens.y*invStart);
        float tip = unit+.0065*lens.y*invEnd;
        float travel = min(1.,elapsed/arrival);
        float progress = travel*(1.35-.35*travel);

        if (id < 2) {
            kind = 0;
            float p = uv.y*progress;
            float span = length(target-from);
            vec2 axis = (target-from)/max(span,.001);
            vec2 normal = vec2(-axis.y,axis.x);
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
            center = from+coord*base*12.;
            invDepth = invStart;
            if (cut>0.) power = 0.;
        } else {
            kind = 4;
            center = mix(from,target,progress)+coord*mix(base,tip,progress)*7.;
            invDepth = mix(invStart,invEnd,progress);
            power *= motion*(1.-smoothstep(.72,1.,travel));
        }
    }
    // Projective depth is affine in 1/z. Keeping w=1 lets hardware depth
    // testing occlude the beam behind the car without writing gl_FragDepth.
    float depth = -projectionMatrix[2][2]+projectionMatrix[3][2]*invDepth;
    gl_Position = power<.0001 ? vec4(2.,2.,2.,1.) : vec4(center/halfFrame,depth,1.);
}
