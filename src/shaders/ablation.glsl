// Keep the damage and the gaps between sections in the same rest coordinates.
if (entryHeat > .0001) {
    vec3 p = hullPoint.xyz;
    float leading = 1.-smoothstep(-2.4,1.6,p.z);
    vec3 ripple = sin(p*vec3(14.,18.,12.)+sin(p.zxy*22.));
    float soot = dot(ripple,vec3(.45,.32,.23));

    // Warped cell borders form connected fissures. The nearest cell also
    // sets the release time so adjacent pieces tear out in separate bites.
    vec2 q = vec2(p.z+.41*p.x-.22*p.y,.86*p.y-.72*p.x-.16*p.z)*3.47;
    q += .17*ripple.xy+.043*sin(p.zx*62.+ripple.yz);
    vec2 tile = floor(q);
    vec2 here = fract(q);
    float nearest = 8., second = 8., grain = 0.;
    for (int j=-1;j<=1;j++) {
        for (int i=-1;i<=1;i++) {
            vec2 stepXY = vec2(float(i),float(j));
            vec3 h = fract((tile+stepXY).xyx*vec3(.1031,.1030,.0973));
            h += dot(h,h.yzx+33.33);
            h = fract((h.xxy+h.yzz)*h.zyx);
            vec2 delta = stepXY+.14+.72*h.xy-here;
            float d = dot(delta,delta);
            second = min(second,max(nearest,d));
            if (d < nearest) {
                nearest = d;
                grain = h.z;
            }
        }
    }
    float gap = second-nearest;
    float aa = clamp(fwidth(gap),.006,.076);
    float line = 1.-smoothstep(.008,.022+aa,gap);
    float front = .49+.126*p.z + hullPoint.w*(.153-.029*p.z)
                + .171*(grain-.5)+.026*soot;
    float edge = clamp(front,.14,.945)-entryLoss-.056*line*smoothstep(.0,.14,entryLoss);
    if (edge < 0.) discard;

    float heatHere = entryHeat*(.74+.37*leading+.13*soot+.10*(grain-.5));
    float charred = smoothstep(.33,.98,heatHere);
    float split = smoothstep(.48,.97,heatHere+.18*entryLoss);
    float ember = (1.-smoothstep(.0,.069,edge))*smoothstep(.0,.095,entryLoss);
    float grazing = pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),2.);
    float glow = 1.-smoothstep(.03,.23,gap);
    outgoingLight *= 1.-.91*charred;
    outgoingLight += vec3(.63,.056,.006)*charred*(.22+grazing+.15*soot);
    outgoingLight += vec3(2.8,.38,.018)*split*(line+.17*glow);
    outgoingLight += vec3(5.9,1.73,.14)*ember*ember;
}
