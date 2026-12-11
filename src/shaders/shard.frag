varying vec3 vView;
varying vec3 vMetal;
varying float vCoal, vHeat;

void main() {
    vec3 n = normalize(cross(dFdx(vView),dFdy(vView)));
    float light = max(0.,dot(n,vec3(.35,.79,.5)));
    float glint = pow(max(0.,dot(reflect(-normalize(vView),n),vec3(.35,.79,.5))),9.);
    float ash = sin(vMetal.y*11.+sin(vMetal.x*19.))*.5+.5;
    vec3 iron = vec3(.073,.082,.088)*(.28+light)+vec3(.38,.43,.55)*glint;
    vec3 coal = vec3(.015,.012,.011)+vec3(2.27,.38,.026)*vHeat*(.16+.84*ash);
    iron += vec3(.34,.052,.008)*smoothstep(.76,.99,ash)*vHeat;
    gl_FragColor = vec4(mix(iron,coal,vCoal),1.);
}
