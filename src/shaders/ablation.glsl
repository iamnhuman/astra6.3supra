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
    float bounce = (.08+.24*grazing)*lit*(1.-panelLoss);
    outgoingLight += vec3(1.,.225,.041)*bounce;

    // Leave the wheels and panels intact until the chassis has burnt away.
    // The loose parts then burn through at different rates in the last wake.
    float loss = hullPoint.w < .5 ? entryLoss : panelLoss;
    if (loss > 0.) {
        vec3 grain = fract(floor(p*4.4+.32*ripple)*vec3(.1031,.1030,.0973));
        grain += dot(grain,grain.yzx+33.33);
        float patchiness = fract((grain.x+grain.y)*grain.z);
        float front = .49+.137*p.z+.18*(patchiness-.5)+.041*soot;
        if (hullPoint.w > .5) front = .54+.08*p.z+.41*soot+.29*(patchiness-.5);
        float edge = clamp(front,.08,.96)-loss;
        if (edge < 0.) discard;
        float ember = (1.-smoothstep(.0,.035,edge))*smoothstep(.0,.11,loss);
        outgoingLight += vec3(1.1,.158,.017)*ember*ember;
    }
}
