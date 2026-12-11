varying vec3 vView;
varying vec3 vMetal;
varying float vEdge, vHeat;

void main() {
    // Faceted steel, a scorched centre and a thin strip of exposed hot metal.
    vec3 n = normalize(cross(dFdx(vView),dFdy(vView)));
    float light = max(0.,dot(n,vec3(.35,.79,.5)));
    float glint = pow(max(0.,dot(reflect(-normalize(vView),n),vec3(.35,.79,.5))),9.);
    float ash = sin(vMetal.y*11.+sin(vMetal.x*19.))*.5+.5;
    float rim = smoothstep(.71,.96,vEdge+.09*ash);
    vec3 iron = vec3(.086,.092,.11)*(.32+light)+vec3(.31,.4,.52)*glint;
    vec3 fire = mix(vec3(.31,.016,.004),vec3(3.68,.71,.038),rim*rim);
    gl_FragColor = vec4(iron + vHeat*(.64+.5*ash)*fire,1.);
}
