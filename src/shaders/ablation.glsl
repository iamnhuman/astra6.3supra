// Soot and blistering are fixed to the original panel even after it tumbles.
if (entryHeat > .0001) {
    vec3 p = hullPoint.xyz;
    float leading = 1.-smoothstep(-2.4,1.6,p.z);
    vec3 ripple = sin(p*vec3(14.,18.,12.)+sin(p.zxy*22.));
    float soot = dot(ripple,vec3(.45,.32,.23));
    float streak = sin(28.*p.x+19.*p.y+2.*ripple.z+sin(p.z*5.));
    float heatHere = entryHeat*(.8+.32*leading+.16*soot+.064*streak);
    float charred = smoothstep(.31,1.,heatHere);
    float grazing = pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),2.);
    vec3 base = min(outgoingLight,vec3(1.25));
    vec3 scorched = base*(.26+.09*soot)+vec3(.013,.015,.019)*(.71+.28*streak);
    scorched += vec3(.076,.047,.028)*grazing;
    outgoingLight = mix(outgoingLight,scorched,charred);

    // Reflected firelight sweeps from the front wings to the rear quarters.
    float flicker = sin(flameTime*13.+p.x*3.-p.z*4.+ripple.y);
    float lit = smoothstep(.22,.85,heatHere)*(.69+.24*flicker+.07*streak);
    float bounce = (.08+.24*grazing)*lit;
    outgoingLight += vec3(1.,.225,.041)*bounce;

    // Time until this point boils away. A continuous 3D field eats pits into
    // the edge, fixed in metal coordinates even when a fragment spins.
    float remaining = hullPoint.w-entryTime;
    if (remaining < .45) {
        vec3 pits = textureLod(entryFlow,p*.93+.038*ripple,0.).rga-.5;
        float edge = remaining + dot(pits,vec3(.105,.048,.055)) + .014*soot;
        if (edge<=0.) discard;
        float red = 1.-smoothstep(.035,.315,edge);
        float liquid = 1.-smoothstep(.0,.138,edge);
        float white = 1.-smoothstep(.0,.055,edge);
        vec3 glow = vec3(.84,.052,.003)*red*red + vec3(3.15,.68,.035)*liquid;
        glow += vec3(2.1,2.46,1.13)*white;
        outgoingLight += glow*(.92+.08*flicker);
    }
}
