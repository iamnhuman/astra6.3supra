varying vec3 vView;
varying vec3 vMetal;
varying float vCoal, vHeat;

void main() {
    vec3 n = normalize(cross(dFdx(vView),dFdy(vView)));
    float light = max(0.,dot(n,vec3(.35,.79,.5)));
    float glint = pow(max(0.,dot(reflect(-normalize(vView),n),vec3(.35,.79,.5))),9.);
    float ash = sin(vMetal.y*11.+sin(vMetal.x*19.))*.5+.5;
    vec3 iron = vec3(.073,.082,.088)*(.28+light)+vec3(.38,.43,.55)*glint;
    vec3 melt = mix(vec3(.59,.023,.002),vec3(3.86,.79,.048),smoothstep(.27,1.,vHeat));
    vec3 coal = vec3(.015,.012,.011)+melt*vHeat*(.29+.71*ash);
    iron += melt*smoothstep(.55,.99,ash)*vHeat*.52;
    gl_FragColor = vec4(mix(iron,coal,vCoal),1.);
}
