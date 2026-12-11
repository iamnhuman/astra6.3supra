// A charred front runs down the body, exposing a thin incandescent edge.
if (entryHeat > .0001) {
    vec3 fragmentPos = hullPoint*vec3(9.,11.,8.);
    float streaks = sin(fragmentPos.x+cos(fragmentPos.z*1.7))
                  * sin(fragmentPos.y+sin(fragmentPos.z*.72));
    float cracks = sin(fragmentPos.z+streaks*3.1+sin(fragmentPos.y*2.2))
                 + .37*sin(dot(fragmentPos,vec3(4.2,-1.7,3.5)));
    float front = clamp(.49+hullPoint.z*.145,.15,.81) + .081*cracks + .061*streaks;
    float edge = front-entryLoss;
    if (edge < 0.) discard;
    float leading = 1.-smoothstep(-2.4,1.6,hullPoint.z);
    float coat = smoothstep(.19,1.,entryHeat) * (.28+.66*leading+.1*streaks);
    float ember = (1.-smoothstep(.0,.104,edge))*smoothstep(.0,.1,entryLoss);
    float shine = pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),2.);
    outgoingLight *= 1.-.74*coat;
    outgoingLight += vec3(1.55,.162,.008)*coat*(.42+shine*2.3+.23*cracks);
    outgoingLight += vec3(6.8,2.4,.21)*ember;
}
