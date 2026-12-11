import{n as e,t}from"./three-renderer-ujQZG24g.js";import{t as n}from"./gltf-COBmur5Q.js";import{$ as r,A as i,At as a,B as o,Ct as s,Dn as c,E as l,F as u,Fn as d,I as f,L as p,Ln as m,On as h,Pn as g,Q as _,St as v,T as ee,Tn as y,Tt as b,Vn as x,X as S,Xn as C,Yn as w,_ as T,c as E,ct as D,er as O,ht as te,lt as k,s as A,st as j,u as M,ut as N,w as ne,yn as re,z as ie}from"./three-core-7E6w7lL1.js";var{clamp:P,damp:F,degToRad:I,smoothstep:ae,radToDeg:oe}=j,se=6371,ce=4.5,le=2e3,ue=7.66,de=16,fe=14,pe=I(78),me=I(74),he=I(92),ge=I(62),L=e=>P(e||0,-1,1),_e=class{constructor(){this.rotation=new a,this.worldRotation=new a,this.velocity=new C,this._angles=new l(0,0,0,`YXZ`),this._target=new C,this._axis=new C,this._stepRotation=new a,this.reset()}reset(){return this.diving=this.entering=!1,this.burnTime=this.heat=this.breakup=0,this.time=this.distance=0,this.altitude=420,this.speed=this._cruise=ue,this.pitch=this.roll=this.yaw=this.heading=0,this._yawSpeed=this._pitchSpeed=0,this.slip=this.boost=this.thrust=0,this.velocity.set(0,0,-7.66),this.rotation.identity(),this.worldRotation.identity(),this}toggleDive(){this.entering||(this.diving=!this.diving)}atmosphericStep(e){this.burnTime+=e;let t=this.burnTime;this.heat=ae(t,0,ce),this.breakup=ae(t,ce,5.8),this._yawSpeed=F(this._yawSpeed,0,4,e),this.yaw+=this._yawSpeed*e,this.pitch=F(this.pitch,-.48-.15*this.heat,1.65,e),this.roll=F(this.roll,-.22+.17*Math.sin(3*t)*this.heat,3,e),this.rotation.setFromEuler(this._angles.set(this.pitch,this.yaw,this.roll)),this.thrust=F(this.thrust,0,8,e),this.boost=F(this.boost,0,7,e),this._cruise*=Math.exp(-e*(.24+.48*this.heat)),this._target.set(0,0,-1).applyQuaternion(this.rotation).multiplyScalar(this._cruise)}update(e,t={}){if(!Number.isFinite(e)||e<=0)return this;let n=!!t.stabilize;(n||t.pitch>0||t.throttle<0)&&(this.diving=!1);let r=n?0:L(t.turn),i=n?0:L(t.pitch),a=n?0:L(t.roll),o=n?0:L(t.throttle),s=!n&&t.boost&&o>=0?1:0,c=Math.ceil(e*120),l=e/c;for(let e=0;e<c;e++){if(this.entering){if(this.atmosphericStep(l),this.burnTime>=6.999999999)return this.reset()}else{this._yawSpeed=F(this._yawSpeed,-he*r,n?16:8,l),this._pitchSpeed=F(this._pitchSpeed,ge*i,n?16:9,l),this.yaw+=this._yawSpeed*l,this.diving?(this.pitch=F(this.pitch,-1.04,2.2,l),this._pitchSpeed=0):(this.pitch+=this._pitchSpeed*l,i||(this.pitch=F(this.pitch,0,n?5:.52,l)));let e=ae(le-this.altitude,0,35);this.pitch=P(this.pitch,-pe,pe*e);let t=P(-a*me-r*I(22),-me,me);this.roll=F(this.roll,t,n?9:5.5,l),this.rotation.setFromEuler(this._angles.set(this.pitch,this.yaw,this.roll));let c=this.diving?1:o,u=this.diving?1:s;this._cruise=n?F(this._cruise,ue,4,l):P(this._cruise+c*(c>0?5:8)*l,0,de),this.boost=F(this.boost,u,u?6:4,l),this.thrust=F(this.thrust,u||c,11,l),this._target.set(0,0,-1).applyQuaternion(this.rotation).multiplyScalar(this._cruise+fe*this.boost)}let{x:e,y:t,z:c}=this.velocity;this.velocity.lerp(this._target,1-Math.exp(-(n&&!this.entering?7:4.2)*l));let u=(e+this.velocity.x)*l/2,d=(t+this.velocity.y)*l/2,f=(c+this.velocity.z)*l/2;this.distance+=Math.hypot(u,d,f),this.altitude=Math.min(this.altitude+d,le),!this.entering&&this.altitude<=120&&d<0&&(this.entering=!0,this.diving=!1,this._cruise=Math.max(4,this.velocity.length()));let p=Math.hypot(u,f);p>0&&(this._axis.set(-f/p,0,u/p),this._stepRotation.setFromAxisAngle(this._axis,p/(se+this.altitude)),this.worldRotation.premultiply(this._stepRotation))}return this.worldRotation.normalize(),this.time+=e,this.speed=this.velocity.length(),this.heading=(-oe(this.yaw)%360+360)%360,this.slip=this.velocity.x*Math.cos(this.yaw)-this.velocity.z*Math.sin(this.yaw),this}},{clamp:R,damp:z,radToDeg:ve}=j,B=[{name:`Орбитальная`,yaw:.94,down:.184,bank:-.183,scale:1},{name:`Преследование`,yaw:0,down:.218,bank:0,scale:.87},{name:`Спереди`,yaw:Math.PI+.86,down:.125,bank:.095,scale:.98},{name:`Из салона`,yaw:0,down:.09,bank:0,scale:1},{name:`Кинооблёт`,yaw:1.12,down:.182,bank:-.115,scale:1.07}],ye=new C(-.347,.411,.275),be=new C,xe=new a,V=new l(0,0,0,`YXZ`),Se=Math.PI*2,Ce=e=>e-Se*Math.round(e/Se),we=class{constructor(e){this.camera=e,this.sky=new a,this.reduced=matchMedia(`(prefers-reduced-motion: reduce)`).matches,this.index=0,this.select(0,!0)}get cockpit(){return this.index===3}select(e,t=!1){let n=t||this.cockpit||e===3||this.reduced,{yaw:r,down:i,bank:a,scale:o}=B[e];this.index=e,this.orbitTime=this.horizontal=this.vertical=0,this.zoom=1,n&&(this.azimuth=r,this.elevation=i,this.cant=a,this.distance=o)}drag(e,t){this.horizontal-=e*.005,this.cockpit&&(this.horizontal=R(this.horizontal,-1.33,1.33));let n=this.cockpit?.48:1.395;this.vertical=R(this.vertical+t*.004,-n,n)}dolly(e){this.zoom=R(this.zoom*Math.exp(e*86e-5),this.cockpit?.7:.66,1.95)}update(e,t,n,r){let i=this.camera,a=B[this.index],o=this.index===4,s=this.cockpit,c=+!this.reduced,l=t.time;this.orbitTime+=e;let u=this.orbitTime,d=c*(this.index===0?.055*Math.sin(.21*l):0),f=t.entering,p=f?1.1+.48*t.heat*c:a.yaw+this.horizontal+d+(o?.205*u:0),m=f?.077:R(a.down+this.vertical+(o?.19*Math.sin(.39*u):0),-1.36,1.36),h=f?.08:a.bank+(o?.17*Math.sin(.34*u):0),g=f?1.06+.28*t.heat+.22*t.breakup:a.scale*this.zoom*(o?1+j.lerp(.032,.14,j.smoothstep(r,1,1.3))*Math.sin(.31*u):1),_=this.reduced?40:7.5;this.azimuth+=z(0,Ce(p-this.azimuth),_,e),this.elevation=z(this.elevation,m,_,e),this.cant=z(this.cant,h,_,e),this.distance=z(this.distance,g,8,e);let v=c*t.boost;if(s)i.position.copy(ye).applyQuaternion(n.quaternion).add(n.position),i.quaternion.copy(n.quaternion).multiply(xe.setFromEuler(V.set(-this.elevation,this.azimuth,0))),this.sky.copy(i.quaternion),i.fov=R((r<1?85:65)*this.distance+v*7,45,100);else{let e=t.yaw+this.azimuth+R(t.slip*.043,-.27,.27),a=this.elevation+c*.009*Math.sin(l*.43),o=this.cant+c*.014*Math.sin(l*.24),s=this.index===1?1:.75;i.quaternion.setFromEuler(V.set(t.pitch*s,t.yaw,t.roll*.38)),i.quaternion.multiply(xe.setFromEuler(V.set(-a,e-t.yaw,o))),this.sky.copy(i.quaternion).multiply(xe.setFromEuler(V.set(f?-.085:-.172,0,0)));let u=Math.min(.957,r*j.lerp(.89,.543,j.smoothstep(r,.8,1.62))),d=.55+.088*v,p=Math.max(4.15,4.65/(2*Math.tan(.275)*u)*this.distance);i.position.set(0,0,p).applyQuaternion(i.quaternion),be.set(0,this.index===1?.27:-.035,.2).applyQuaternion(n.quaternion),i.position.add(be),i.fov=ve(d)}i.aspect=r,i.updateProjectionMatrix(),i.updateMatrixWorld()}},Te=`varying vec2 vUv;
void main(){
    vUv=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
`,Ee=`varying vec2 vUv;
uniform float t, power;
void main(){
    float y = vUv.y;
    float x = vUv.x*6.283185;
    float ripple = sin(26.*y-56.*t+sin(x*4.+t*4.)*.7);
    float heat = clamp(1.-y,0.,1.) * (.68+.23*ripple+.09*sin(x*9.+43.*t));
    vec3 c = mix(vec3(.035,.27,1.),vec3(.42,.83,1.),heat);
    c += vec3(1.,.41,.055)*pow(1.-y,9.);
    gl_FragColor=vec4(c*2.1,heat*power);
}
`,De=[[`Оранжевый металлик`,0xff590e,.41,.225],[`Белый перламутр`,0xeaf0f5,.3,.25],[`Титановое серебро`,0xafbad1,.82,.205],[`Рубиновый`,0xc10816,.4,.24],[`Ультрафиолет`,7351274,.56,.21],[`Графит`,2303534,.68,.25]];function Oe(e,t,n){let r=document.createElement(`canvas`);return r.width=e,r.height=t,n(r.getContext(`2d`)),new M(r)}function ke(){let e=Oe(1024,256,e=>{e.fillStyle=`#090d14`,e.fillRect(0,0,1024,256),e.strokeStyle=`#919ca7`,e.lineWidth=7,e.beginPath(),e.roundRect(12,12,1e3,232,20),e.stroke(),e.font=`italic 900 180px Arial, sans-serif`,e.fillStyle=`#f4f8ff`,e.textAlign=`center`,e.letterSpacing=`19px`,e.fillText(`SUPRA`,525,193,815);for(let t of[48,976])e.fillStyle=`#79818d`,e.beginPath(),e.arc(t,128,11,0,Math.PI*2),e.fill()});e.colorSpace=y,e.anisotropy=4;let t=new te({map:e,roughness:.29,metalness:.21,emissive:0xffffff,emissiveMap:e,emissiveIntensity:.35}),n=new N(new b(.513,.127),t);return n.position.set(0,.62,-2.218),n.rotation.y=Math.PI,n}var Ae={esta80_carbon:[null,.58,.31],esta80_black2:[2105898,.22,.33],esta80_chrome:[0xcfd5df,.97,.135],esta80_rubber:[1315605,.01,.72],esta80_plastic:[1316377,.06,.38],esta80_interior:[2303276,.05,.59],esta80_boot:[1644827,.04,.66],esta80_seats:[1579294,.06,.52],esta80_glass_dark:[856605,.28,.14],esta80_glass:[1516343,.49,.072,.66],esta80_glass_clear:[1844784,.19,.111,.117],esta80_nobumper:[2565674,.38,.47],esta80_coupe:[1381913,.33,.64],esta80_chargespeed_wheel:[0xeef0fa,.88,.208],RRpbrMatteBlack:[2170919,.11,.49],RRpbrChrome:[0xc5cacf,.91,.15],mirror:[0xc1d0e3,1,.059],sdd_leather:[2170661,.09,.64],sdd_mk4_symbols:[0xffb66a,.12,.45],"Scene_-_Root.004":[2105380,.05,.65],"tormoz1.001":[6907754,.74,.54],"1disk.001":[5591898,.72,.45],headlight_matte:[856343,.11,.34],esta80_brake:[0xb70308,.54,.18],esta80_reverse:[8324105,.46,.23],esta80_blinker_l:[9441290,.42,.24],esta80_taillight:[3474440,.35,.22],esta80_chmsl:[0xa90602,.36,.18],".002":[1579292,.49,.25],".003":[723726,.09,.69],".004":[526352,.12,.51],".026":[7699592,.86,.32]},je={"esta80_running.002":[0xff0903,4.65],esta80_brake:[0xff1201,.41],esta80_chmsl:[0xff0002,.1],esta80_running:[0xd3edff,4],esta80_light2:[0xb8d8ff,1.9],material:[0xe7f2ff,6],sdd_mk4_symbols:[0xffb485,1],sdd_mk4_gauges:[0xffeddd,1.3],"esta80_taillight.001":[0xff2606,.9]};function Me(e){e.emissiveIntensity=0;let t=Ae[e.name];if(t){let[n,r,i,a]=t;n!==null&&e.color.setHex(n),e.metalness=r,e.roughness=i,a!=null&&(e.opacity=a)}e.transparent&&(e.depthWrite=!1,e.forceSinglePass=!0),(e.name===`sdd_mk4_gauges`||e.name===`sdd_mk4_symbols`)&&(e.emissiveMap=e.map);let n=je[e.name];n&&(e.emissive.setHex(n[0]),e.emissiveIntensity=n[1]),e.map&&(e.map.anisotropy=4),e.name===`esta80`&&(e.clearcoat=1,e.clearcoatRoughness=.089,e.ior=1.53),e.name===`esta80_chargespeed_wheel`&&(e.onBeforeCompile=e=>{e.fragmentShader=e.fragmentShader.replace(`#include <map_fragment>`,`#include <map_fragment>
 diffuseColor.rgb += vec3(.055,.061,.074);`)})}var Ne=new C,Pe=class{constructor(e){this.body=new u,this.fixture=new u,this.materials=new Map,this.body.add(this.fixture),this.fixture.rotation.y=Math.PI,this.fixture.position.y=-.65,this.wheels=[],this.buildModel(e),this.paint(0),this.fixture.add(ke()),this.buildLights()}buildModel(e){let t=[];e.updateMatrixWorld(!0),e.traverse(e=>{e.isMesh&&t.push(e)});let n=(e,t,n)=>{let r=new u;return r.position.set(e,t,n),this.fixture.add(r),r};this.steering=n(.347,.805,.132),this.wheels=[n(0,.371,1.303),n(0,.371,-1.242)],this.tacho=n(.343,.838,.365),this.speedo=n(.223,.807,.358),this.fixture.add(e),this.body.updateMatrixWorld(!0);for(let e of t){let t=e.material;if(Me(t),this.materials.set(t.name,t),e.castShadow=!t.transparent,e.receiveShadow=!t.transparent,e.name.includes(`esta80_steer`)&&this.steering.attach(e),e.name.includes(`needle_tacho`)&&this.tacho.attach(e),e.name.includes(`needle_speedo`)&&this.speedo.attach(e),[`esta80_chargespeed_wheel`,`Scene_-_Root.004`,`1disk.001`].includes(t.name)){e.geometry.computeBoundingBox();let t=e.geometry.boundingBox.getCenter(new C);this.fixture.worldToLocal(e.localToWorld(t)),this.wheels[t.z>0?0:1].attach(e)}}}paint(e){let[,t,n,r]=De[e],i=this.materials.get(`esta80`);i.color.setHex(t),i.metalness=n,i.roughness=r,this.color=e}buildLights(){this.lights=[];let e=Oe(128,128,e=>{let t=e.createRadialGradient(64,64,0,64,64,64);t.addColorStop(0,`#fff`),t.addColorStop(.16,`#ffffff9e`),t.addColorStop(.49,`#ffffff28`),t.addColorStop(1,`#ffffff00`),e.fillStyle=t,e.fillRect(0,0,128,128)}),t=(t,n,r,i,a,o)=>{let s=new g(new d({map:e,color:i,transparent:!0,blending:2,depthWrite:!1}));s.position.set(t,n,r),s.scale.set(a,a,1),this.fixture.add(s),this.lights.push({mesh:s,dir:o})};for(let e of[-1,1]){for(let[n,r]of[[.273,2.127],[.375,2.11],[.479,2.091],[.577,2.057]])t(n*e,.831,-r-.048,0xff1104,.262,-1);t(.427*e,.636,2.16,0xc1deff,.48,1),t(.557*e,.63,2.137,0xa0cdff,.31,1)}t(.558,.328,-2.21,6658815,.63,0);let n=new N(new T(.012,.052,1,32,12,!0),new h({vertexShader:Te,fragmentShader:Ee,uniforms:{t:{value:0},power:{value:0}},transparent:!0,depthWrite:!1,side:2,blending:2}));n.rotation.x=-Math.PI/2,n.material.forceSinglePass=!0,this.fixture.add(n),this.plume=n}update(e,t,n,r,i){let a=+!i.reduced;for(let n of this.wheels)n.rotation.x+=e*.29*t.speed*a;this.steering.rotation.z=j.damp(this.steering.rotation.z,r.turn*1.3,8,e),this.tacho.rotation.z=j.damp(this.tacho.rotation.z,-1.8+t.speed*.09+t.thrust*.8,8,e),this.speedo.rotation.z=-1.84+t.speed*.132,this.materials.get(`esta80_glass`).opacity=i.cockpit?.04:.66,this.materials.get(`esta80_brake`).emissiveIntensity=.29+4*Math.max(0,-t.thrust),this.materials.get(`esta80_chmsl`).emissiveIntensity=.03+4.5*Math.max(0,-t.thrust),Ne.copy(n.position).sub(this.body.position).normalize().applyQuaternion(this.body.quaternion.clone().invert());for(let{mesh:e,dir:n}of this.lights){let r=n?j.smoothstep(-Ne.z*n,.045,.87):t.boost;e.material.opacity=r*(n<0?.264+.19*Math.max(0,-t.thrust):.42),e.visible=!i.cockpit&&e.material.opacity>.003}let o=t.boost,s=o*(1.66+.11*Math.sin(t.time*66)*a);this.plume.scale.y=s,this.plume.position.set(.558,.328,-2.18-s*.5),this.plume.visible=o>.015,this.plume.material.uniforms.t.value=t.time,this.plume.material.uniforms.power.value=o}},Fe=new v(-1,1,1,-1,0,1),Ie=new class extends E{constructor(){super(),this.setAttribute(`position`,new i([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute(`uv`,new i([0,2,0,0,2,0],2))}},Le=class{constructor(e){this._mesh=new N(Ie,e)}dispose(){this._mesh.geometry.dispose()}render(e){e.render(this._mesh,Fe)}get material(){return this._mesh.material}set material(e){this._mesh.material=e}},Re=`varying vec2 vUv;
void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 1., 1.);
}
`,ze=`varying vec2 vUv;
uniform sampler2D daylight, cityLights, terrain, clouds, oceans, milkyWay, lunar;
uniform mat3 skyBasis, earthBasis, celestialBasis;
uniform vec2 extent;
uniform vec3 sun, moon;
uniform float heightKm, clockTime, cloudPhase;
uniform bool probe;

const float PI2 = 6.28318530718;
const float EARTH = 6371.0;
const vec3 ice = vec3(.48,.74,1.);
const vec3 solar = vec3(1.,.844,.647);

vec2 sphereUv(vec3 p) {
    return vec2(atan(p.x, p.z), 2.*asin(clamp(p.y,-1.,1.))) / PI2 + .5;
}
float hash(vec2 p) {
    vec3 p3 = fract(p.xyx * vec3(.1031,.11369,.13787));
    p3 += dot(p3, p3.yzx + 19.19);
    return fract((p3.x+p3.y)*p3.z);
}
float pinlights(vec2 p, float density) {
    vec2 id = floor(p);
    float value = hash(id);
    vec2 delta = fract(p) - .18 - .64 * vec2(hash(id + 3.6), hash(id + 8.9));
    float d = dot(delta,delta);
    return smoothstep(1.-density,1.,value) * (.88*exp(-d*360.) + .042*exp(-d*25.));
}
vec3 space(vec3 ray, float sunAngle) {
    vec3 sidereal = celestialBasis * ray;
    vec2 uv = sphereUv(sidereal);
    vec2 starsUv = uv + vec2(0.,.12*(uv.x-.5));
    vec3 galaxy = texture2D(milkyWay,starsUv).rgb;
    vec3 sky = vec3(.00045,.00095,.0023) + galaxy * vec3(1.6,1.8,2.0);
    sky += vec3(.75,.843,1.) * (pinlights(uv*vec2(970.,485.),.045)
        + pinlights(uv*vec2(1780.,890.),.105)*.47);
    // A distant, phase-lit satellite. The near hemisphere faces the observer.
    vec3 side = normalize(cross(moon,vec3(.0,1.,.001)));
    vec2 xy = vec2(dot(ray,side), dot(ray,cross(side,moon))) / .036;
    float rr = dot(xy,xy);
    if (dot(ray,moon) > .9 && rr < 1.15) {
        float z = sqrt(max(0.,1.-rr));
        vec3 norm = side * xy.x + cross(side,moon) * xy.y - moon*z;
        vec3 albedo = texture2D(lunar,sphereUv(vec3(xy,z))).rgb;
        float phase = max(dot(norm,sun),0.);
        vec3 moonColor = albedo * (.022*ice + vec3(1.4,1.42,1.45) * sqrt(phase));
        sky = mix(sky,moonColor,1.-smoothstep(.96,1.04,rr));
    }
    float r = max(sunAngle,.0001);
    float disc = 1.-smoothstep(.009,.012,r);
    float glow = .0018/(r*r+.0004) + 1.05*exp(-r*16.) + .077*exp(-r*4.6);
    // Diffracted sunlight and a soft, anamorphic horizontal streak.
    vec2 delta = ((ray - sun) * skyBasis).xy;
    float theta = atan(delta.y, delta.x);
    float beams = pow(abs(cos(theta*5.+.07)),50.)*1.8*exp(-r*23.);
    float flare = .34*exp(-abs(delta.y)*480.-abs(delta.x)*5.);
    sky += (glow+disc*18.+beams+flare*step(r,.75))*solar;
    return sky;
}

// Diffuse shell with a second intersection for cloud shadows and parallax.
float cloud(vec2 st) {
    float c = texture2D(clouds,st).r;
    float detail = texture2D(clouds,st*vec2(7.,5.) + vec2(.34,-.12)).r;
    float wisps = texture2D(clouds,st.yx*vec2(14.,29.)).r;
    c += c*(1.-c)*((detail-.31)*.82+(wisps-.32)*.42);
    return smoothstep(.045,.90,c);
}
vec3 planet(vec3 ray, float h, float inner, float sunAngle) {
    vec3 p = vec3(0.,h,0.) + ray * (-h*ray.y - sqrt(max(0.,inner)));
    vec3 n = normalize(p);
    vec3 local = earthBasis*n;
    vec2 uv = sphereUv(local);
    float face = max(.0,-dot(ray,n));
    float horizon = pow(max(0.,1.-face),4.);
    vec3 light = normalize(sun + vec3(.0,.315,.0));
    float noon = dot(n,light);
    float day = smoothstep(-.095,.13,noon);
    vec3 land = texture2D(daylight,uv).rgb;
    float water = texture2D(oceans,uv).r;
    vec3 city = texture2D(cityLights,uv).rgb;
    vec3 east = normalize(vec3(local.z,0.,-local.x));
    vec2 slope = (texture2D(terrain,uv).xy - 128./255.)*2.;
    vec3 rocky = normalize(local+3.*(slope.x*east + slope.y*cross(local,east)));
    // Deep water with a broad sun path and a sharper Fresnel highlight.
    float glimmer = max(0.,dot(reflect(ray,n),light));
    float sparkle = texture2D(clouds,uv*16.).r;
    float glint = pow(glimmer,110.)*.41 + pow(glimmer,780.)*(.7+sparkle);
    vec3 sea = land*vec3(.22,.60,1.05) + vec3(.001,.008,.04);
    vec3 albedo = mix(land*vec3(.7,.86,.93),sea,water);
    float incidence = clamp(dot(rocky,earthBasis*light),.0,1.);
    float brightness = .21+1.17*sqrt(incidence);
    vec3 surface = albedo*brightness + solar*glint*water;
    float d = sqrt(max(0.,inner+.0023));
    vec3 cloudNormal = normalize(vec3(0.,h,0.)+ray*(-h*ray.y-d));
    vec2 drift = vec2(cloudPhase+clockTime*.000004,0.);
    vec2 cuv = sphereUv(earthBasis*cloudNormal)+drift;
    float density = cloud(cuv);
    // Nearby cloud tops catch light on the solar side, with fine self-shadowing.
    vec2 lightStep = (sphereUv(earthBasis*normalize(cloudNormal+light*.0013))-sphereUv(earthBasis*cloudNormal));
    float relief = density - cloud(cuv + lightStep);
    vec2 shadowUv = sphereUv(earthBasis*normalize(n + light*(.00125/max(noon,.15)))) + drift;
    surface *= 1.-.49*cloud(shadowUv);
    vec3 skyLight = vec3(.13,.25,.47);
    vec3 cloudColor = mix(skyLight,vec3(1.,.996,.99),sqrt(clamp(noon+.09,.0,1.)));
    cloudColor *= .73+.53*density + clamp(relief,-.27,.36);
    cloudColor *= mix(vec3(1.28,.69,.39),vec3(1.),smoothstep(0.,.29,noon));
    surface = mix(surface,cloudColor,density*.985);
    // Keep the night side in cool earthshine, with gold light below clouds.
    vec3 dark = albedo*vec3(.012,.022,.055) + density*vec3(.003,.006,.015);
    dark += max(vec3(0.),city-vec3(.008,.01,.023))*vec3(3.4,1.77,.54)*(1.-.72*density);
    surface = mix(dark,surface,day);
    // The long optical path at the limb scatters blue light across the disk.
    float haze = exp(-face*5.6);
    vec3 air = mix(vec3(.018,.155,.53), vec3(.40,.76,1.14),horizon);
    float dusk = exp(-abs(noon+.015)*15.);
    air = mix(air,vec3(1.2,.31,.10),dusk);
    surface = mix(surface,air*(.055+.98*day+.61*dusk),.87*haze);
    surface += vec3(.25,.60,1.)*horizon*(.02+.19*day);
    surface += solar * exp(-sunAngle*5.4)*(.17+.47*horizon)*day;
    return surface;
}

vec3 environment(vec3 ray) {
    // Broad reflected light from the limb, and thin highlights along hard edges.
    vec3 result = vec3(.042,.063,.108);
    float h = 1. + heightKm/EARTH;
    float line = ray.y + sqrt(1. - 1./(h*h));
    if(line < 0.) {
        float intersection = h*h*(ray.y*ray.y-1.) + 1.;
        result = vec3(.075,.151,.266) + planet(ray,h,intersection,distance(ray,sun))*1.42;
    }
    result += vec3(.48,.86,1.48) * exp(-abs(line)*19.);
    float az = atan(ray.z,ray.x);
    float strip = ray.y - .455 + .27*sin(az+.64);
    result += vec3(3.3,3.8,4.9)*exp(-abs(strip)*34.) * smoothstep(-1.,.85,ray.x);
    result += vec3(.65,.81,1.1) * exp(-abs(ray.y-.83)*8.);
    result += vec3(2.4,2.25,2.05) * exp(-abs(ray.y-.15)*27.)*smoothstep(.25,.9,ray.z);
    result += solar*7.*pow(max(0.,dot(sun,ray)),119.);
    return result;
}

void main() {
    if(probe) {
        vec2 a = (vUv-.5)*vec2(PI2,PI2*.5);
        gl_FragColor = vec4(environment(vec3(cos(a.y)*cos(a.x),sin(a.y),cos(a.y)*sin(a.x))),1.);
        return;
    }
    vec3 ray = skyBasis * normalize(vec3((vUv*2.-1.)*extent,-1.));
    float h = 1. + heightKm/EARTH;
    // Tangent ray of the solid Earth. All distances here are in Earth radii.
    float dip = sqrt(1.-1./(h*h));
    float limb = ray.y + dip;
    float inner = h*h*(ray.y*ray.y-1.) + 1.;
    float sunAngle = distance(ray,sun);
    float aa = max(.0001,fwidth(limb)*.65);
    vec3 color = vec3(.0);
    if (limb > -aa) {
        color = space(ray,sunAngle);
        float alt = max(limb,0.) * dip * h*h * EARTH;
        float lit = dot(normalize(vec3(0.,1.,0.)-ray*ray.y),sun);
        float light = smoothstep(-.41,.08,lit);
        float limbDay = .06+.94*light;
        vec3 air = vec3(.032,.205,.88)*exp(-alt/23.)
            + vec3(.49,.85,1.2)*exp(-alt/6.)
            + vec3(.009,.046,.16)*exp(-alt/67.);
        color += limbDay * air;
        color += solar * exp(-sunAngle*5.-alt/54.)*.75;
    }
    if (limb < aa) {
        vec3 earth = planet(ray,h,inner,sunAngle);
        color = mix(earth,color,smoothstep(-aa,aa,limb));
    }
    if(heightKm < 155.) {
        float depth = 1.-smoothstep(55.,155.,heightKm);
        float day = smoothstep(-.42,.07,sun.y);
        float path = exp(-abs(ray.y+.045)*2.7);
        vec3 haze = mix(vec3(.005,.012,.038),vec3(.055,.27,.75),day);
        float veil = depth*(.12+.63*path);
        color = mix(color,haze*(.6+.66*path),veil);
        color += depth*solar*day*exp(-sunAngle*3.5)*.29;
    }
    gl_FragColor = vec4(color,1.);
}
`,{degToRad:Be}=j,H=new C(0,1,0),Ve=new C,He=new C,Ue=new C,We=new C,U=new k,Ge=new a,W=e=>({value:e}),Ke={daylight:[`day.jpg`,`day-4k.webp`,!0],cityLights:[`night.jpg`,null,!0],terrain:[`normal.webp`],clouds:[`clouds.webp`,`clouds-4k.webp`],oceans:[`water.webp`],milkyWay:[`stars.jpg`,`stars-4k.jpg`,!0],lunar:[`moon.jpg`,null,!0]};async function qe(e,t){let n=new m,r={};return await Promise.all(Object.entries(Ke).map(async([i,[a,o,s]])=>{let c=await n.loadAsync(`./public/earth/`+(e&&o||a));s&&(c.colorSpace=y),c.wrapS=c.wrapT=re,[`daylight`,`clouds`,`cityLights`].includes(i)&&(c.anisotropy=e?2:4),r[i]=W(c),t()})),r}function Je(e,t){let n=Be(t),r=Be(e),i=new C(Math.cos(n),0,-Math.sin(n)),o=new C(Math.sin(n)*Math.cos(r),Math.sin(r),Math.cos(n)*Math.cos(r)),s=i.clone().cross(o);return new a().setFromRotationMatrix(U.makeBasis(i,o,s)).multiply(Ge.setFromAxisAngle(H,-.94))}var Ye=class{constructor(e,t,n,r){this.uniforms={...n,skyBasis:W(new D),earthBasis:W(new D),celestialBasis:W(new D),extent:W(new w),sun:W(new C),moon:W(new C),heightKm:W(420),clockTime:W(0),cloudPhase:W(0),probe:W(!1)},this.mat=new h({vertexShader:Re,fragmentShader:ze,uniforms:this.uniforms,depthTest:!1,depthWrite:!1}),this.dome=new N(new b(2,2),this.mat),this.dome.frustumCulled=!1,this.dome.renderOrder=-1e3,e.add(this.dome),this.key=new ne(0xffe6c5,4),this.key.castShadow=!0,Object.assign(this.key.shadow.camera,{left:-2.6,right:2.6,top:2.6,bottom:-2.6,near:2,far:16}),this.key.shadow.camera.updateProjectionMatrix(),this.key.shadow.mapSize.setScalar(2048),this.key.shadow.bias=-12e-5,this.key.shadow.normalBias=.003,this.key.shadow.radius=2,this.fill=new ne(0xffeee3,1.9),this.fill.position.set(.65,.94,.77),this.rim=new ne(0x9dcaff,2.2),this.rim.position.set(.6,.31,-.85),this.ambient=new p(0xdeecff,6916794,.5),e.add(this.key,this.fill,this.rim,this.ambient),this.scene=e,this.renderer=t,this.hdr=r,this.choose(0)}bakeReflection(e){if(!this.hdr){this.ambient.intensity=1.25;return}let n=new O(1024,512,{type:f,depthBuffer:!1,minFilter:r}),i=new Le(this.mat);this.uniforms.probe.value=!0,e.setRenderTarget(n),i.render(e),e.setRenderTarget(null);let a=new t(e);this.environment=a.fromEquirectangular(n.texture,this.environment),this.scene.environment=this.environment.texture,this.uniforms.probe.value=!1,n.dispose(),a.dispose()}choose(e){this.location=e;let t=[[29.5,134],[35,13],[39,-74]];this.uniforms.cloudPhase.value=[165/360,.37,0][e],this.uniforms.heightKm.value=420,this.uniforms.clockTime.value=0,this.frame=Je(...t[e]),this.solar=new C(-.998,[-.025,-.32,-1.72][e],[-.048,-.15,.54][e]).normalize(),this.lunar=new C(-.363,-.095,-.927).normalize(),this.uniforms.sun.value.copy(this.solar),this.uniforms.earthBasis.value.setFromMatrix4(U.makeRotationFromQuaternion(this.frame)),this.bakeReflection(this.renderer)}update(e,t,n){let r=this.uniforms,i=Ge.copy(e.worldRotation).invert();r.celestialBasis.value.setFromMatrix4(U.makeRotationFromQuaternion(i).premultiply(Xe.makeRotationY(2.28))),r.earthBasis.value.setFromMatrix4(U.makeRotationFromQuaternion(i.premultiply(this.frame))),Ve.copy(H).applyQuaternion(i),He.set(-Math.sin(e.yaw),0,-Math.cos(e.yaw)).applyQuaternion(i),Ue.crossVectors(H,Ve).normalize(),We.crossVectors(Ve,Ue),this.bearing=(j.radToDeg(Math.atan2(He.dot(Ue),He.dot(We)))+360)%360,r.skyBasis.value.setFromMatrix4(U.makeRotationFromQuaternion(t.sky)),n<1?(this.location===0&&this.solar.set(-.916,-.034,-.402).normalize(),this.lunar.set(-.628,.085,-.774).normalize()):(this.location===0&&this.solar.set(-.998,-.025,-.048).normalize(),this.lunar.set(-.363,-.095,-.927).normalize()),r.sun.value.copy(this.solar).applyQuaternion(e.worldRotation),r.moon.value.copy(this.lunar).applyQuaternion(e.worldRotation),r.heightKm.value=e.altitude,r.clockTime.value=e.time;let a=t.cockpit?Math.tan(Be(t.camera.fov/2)):Math.min(.92,.61+Math.max(0,1.4-n)*.27)+e.boost*.075;r.extent.value.set(a*n,a);let o=j.smoothstep(r.sun.value.y,-.75,-.05);this.key.position.copy(r.sun.value).addScaledVector(H,.41).normalize().multiplyScalar(9),this.key.intensity=4.9*o,this.fill.intensity=1.05+.98*o,this.rim.intensity=2.4-.85*o,this.scene.environmentIntensity=.64+.37*o}},Xe=new k,Ze=`varying vec2 vUv;
uniform sampler2D src;
uniform vec2 pixel;
uniform bool threshold;
void main() {
    vec2 d = pixel*.76;
    vec3 c = texture2D(src,vUv).rgb * 4.;
    c += texture2D(src,vUv+d).rgb;
    c += texture2D(src,vUv-d).rgb;
    c += texture2D(src,vUv+vec2(-d.x,d.y)).rgb;
    c += texture2D(src,vUv+vec2(d.x,-d.y)).rgb;
    c *= .125;
    if(threshold) {
        float peak = max(max(c.r,c.g),c.b);
        c *= smoothstep(.76,1.7,peak);
    }
    gl_FragColor = vec4(min(c,vec3(9.)),1.);
}
`,Qe=`varying vec2 vUv;
uniform sampler2D picture, halo1, halo2, halo3, halo4;
uniform float boost, blackout, heat;
uniform bool hdr;

vec3 flare(sampler2D src) {
    vec2 p = .63/vec2(textureSize(src,0));
    return .25*(texture2D(src,vUv+p).rgb + texture2D(src,vUv-p).rgb +
        texture2D(src,vUv+vec2(-p.x,p.y)).rgb + texture2D(src,vUv+vec2(p.x,-p.y)).rgb);
}

// Gentle highlight shoulder. Preserve pure hues in the rear light rings.
vec3 film(vec3 color) {
    vec3 x = max(color * 1.08,vec3(0.));
    float peak = max(max(x.r,x.g),x.b);
    float k = .585;
    float y = peak < k ? peak : 1. - (1.-k)*(1.-k)/(peak-2.*k+1.);
    vec3 mapped = x*y/max(.00001,peak);
    float redLed = smoothstep(.93,.988,(x.r-max(x.g,x.b))/max(.00001,peak));
    return mix(mapped,vec3(y),(.49-.395*redLed)*(1.-exp(-.195*(peak-y))));
}

void main(){
    vec2 axis = (vUv-.5)*2.;
    float r2 = dot(axis,axis);
    vec2 shift = axis*r2*(.00013+.00064*boost);
    vec3 color = texture2D(picture,vUv).rgb;
    color.r = texture2D(picture,vUv+shift).r;
    color.b = texture2D(picture,vUv-shift).b;
    if (boost > .01) {
        vec3 streak = vec3(0.);
        for(int i=1;i<=6;i++) {
            float t = float(i)/6.;
            streak += texture2D(picture,vUv-axis*t*.047*boost).rgb;
        }
        color = mix(color,streak/6.,.52*boost*smoothstep(.19,1.2,r2));
    }
    if(hdr) color += .078*flare(halo1) + .084*flare(halo2) + .107*flare(halo3) + .142*flare(halo4);
    color += vec3(.35,.039,.002)*heat*heat*smoothstep(.48,1.77,r2);
    color *= 1. - .32*smoothstep(.14,1.87,r2);
    color = film(color);
    color = sRGBTransferOETF(vec4(color,1.)).rgb;
    float noise = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
    gl_FragColor = vec4((color + noise*.011)*(1.-blackout),1.);
}
`;function $e(e,t){let n={};for(let[e,r]of Object.entries(t))n[e]={value:r};return new h({vertexShader:Re,fragmentShader:e,uniforms:n,depthWrite:!1,depthTest:!1})}var et=class{constructor(e,t){this.renderer=e,this.hdr=e.extensions.has(`EXT_color_buffer_float`);let n=this.hdr?f:x,r=e.getContext(),i=r.getInternalformatParameter(r.RENDERBUFFER,this.hdr?r.RGBA16F:r.RGBA8,r.SAMPLES),a=(t?0:Array.from(i||[]).find(e=>e<=4))||0;this.scene=new O(1,1,{type:n,samples:a}),this.bloom=Array.from({length:4},()=>new O(1,1,{type:n,depthBuffer:!1})),this.down=$e(Ze,{src:null,pixel:new w,threshold:!0}),this.finish=$e(Qe,{picture:this.scene.texture,hdr:this.hdr,boost:0,blackout:0,heat:0,halo1:this.bloom[0].texture,halo2:this.bloom[1].texture,halo3:this.bloom[2].texture,halo4:this.bloom[3].texture}),this.quad=new Le(this.finish)}entry(e,t){let{heat:n,blackout:r}=this.finish.uniforms;n.value=e.heat*(1-e.breakup),r.value=e.entering?j.smoothstep(e.burnTime,6.03,6.94):Math.max(0,r.value-1.8*t)}resize(e,t,n){this.renderer.setPixelRatio(n),this.renderer.setSize(e,t,!1),this.scene.setSize(Math.floor(e*n),Math.floor(t*n));let r=2;for(let i of this.bloom)i.setSize(Math.max(1,Math.floor(e*n/r)),Math.max(1,Math.floor(t*n/r))),r*=2}draw(e,t,n){let r=this.renderer;if(r.setRenderTarget(this.scene),r.render(e,t),this.hdr){let e=this.scene;this.quad.material=this.down;for(let t of this.bloom)this.down.uniforms.pixel.value.set(1/e.width,1/e.height),this.down.uniforms.src.value=e.texture,this.down.uniforms.threshold.value=e===this.scene,r.setRenderTarget(t),this.quad.render(r),e=t}this.finish.uniforms.boost.value=n,this.quad.material=this.finish,r.setRenderTarget(null),this.quad.render(r)}},G=Math.PI*2,tt=[`N`,`NE`,`E`,`SE`,`S`,`SW`,`W`,`NW`];function K(e,t,n,r,i,a,o){e.strokeStyle=a,e.lineWidth=o,e.beginPath(),e.moveTo(t,n),e.lineTo(r,i),e.stroke()}function nt(e,t){let{width:n,height:r}=e.canvas;e.clearRect(0,0,n,r),e.textAlign=`center`;let i=Math.floor(t/5);for(let a=i-16;a<=i+16;a++){let i=n/2+(5*a-t)*n/146,o=(a*5%360+360)%360,s=o%15==0,c=o%45==0;K(e,i,r*.78,i,r*(c?.52:s?.59:.68),s?`#ffffffea`:`#ffffff99`,s?3.4:2.2),s&&(e.fillStyle=c?`#fff`:`#d4dfefce`,e.font=c?`bold 32px "Space Grotesk", sans-serif`:`500 25px "IBM Plex Mono", monospace`,e.fillText(c?tt[o/45]:String(o),i,r*.37))}}function rt(e,t,n){e.clearRect(0,0,300,300),e.save(),e.translate(150,150);let r=`#ff873f`;e.strokeStyle=`#ffffff55`,e.lineWidth=2,e.beginPath(),e.arc(0,0,126,0,G),e.stroke(),e.save(),e.rotate(t);for(let t=0;t<60;t++)K(e,0,-125,0,t%5==0?-108:-117,t%5==0?`#f2f7ff`:`#ffffff85`,t%5==0?3.4:2),e.rotate(G/60);e.beginPath(),e.arc(0,0,99,0,G),e.clip();let i=n*147,a=e.createLinearGradient(0,-85,0,92);a.addColorStop(0,`#73b7ff52`),a.addColorStop(.49,`#9ecbff48`),a.addColorStop(.5,`#0109164f`),a.addColorStop(1,`#04152a6b`),e.translate(0,i),e.fillStyle=a,e.fillRect(-100,-400,200,800),K(e,-99,0,99,0,`#ecf6ffdb`,3);for(let t=-12;t<=12;t++){if(!t)continue;let n=t%2==0?32:18;K(e,-n,t*25.65,n,t*25.65,`#ffffffa3`,2)}e.restore(),e.fillStyle=r,e.beginPath(),e.moveTo(-11,-142),e.lineTo(11,-142),e.lineTo(0,-121),e.fill(),e.beginPath(),e.arc(0,0,6.5,0,G),e.fill(),e.lineCap=`round`;for(let t of[-1,1])K(e,19*t,12,32*t,0,r,7),K(e,32*t,0,65*t,0,r,7);e.restore()}var it=class{constructor(){this.compass=document.querySelector(`#tape`).getContext(`2d`),this.attitude=document.querySelector(`#attitude`).getContext(`2d`),this.speed=document.querySelector(`#speed`),this.alt=document.querySelector(`#alt`);let e=document.querySelector(`#tach`);this.ticks=Array.from({length:33},()=>e.appendChild(document.createElement(`i`))),this.last=``,document.fonts.ready.then(()=>this.last=``)}update(e,t){let n=e.speed.toFixed(2),r=String(Math.round(e.altitude));this.speed.textContent!==n&&(this.speed.textContent=n),this.alt.textContent!==r&&(this.alt.textContent=r);let i=Math.round(Math.min(e.speed,16)*1.5+Math.max(e.speed-16,0)*9/14);this.level!==i&&(this.ticks.forEach((e,t)=>{e.className=t>=i?``:t>=24||t>=i-2?`hot`:`lit`}),this.level=i);let a=[t.toFixed(1),e.roll.toFixed(3),e.pitch.toFixed(3)].join(`/`);this.last!==a&&(nt(this.compass,t),rt(this.attitude,e.roll,e.pitch),this.last=a)}},at=new Set([`KeyW`,`KeyS`,`KeyA`,`KeyD`,`KeyQ`,`KeyE`,`ArrowUp`,`ArrowDown`,`ArrowLeft`,`ArrowRight`,`Space`,`ShiftLeft`,`ShiftRight`]),q=e=>Math.max(-1,Math.min(1,e)),ot=e=>Math.sign(e)*Math.max(0,Math.abs(e)-.13)/.87;function st(e){if(!e||e.mapping!==`standard`||!e.connected)return null;let t=t=>e.buttons[t]?.value||0,n=t=>ot(e.axes[t]||0);return{turn:n(0),pitch:-n(1),roll:t(5)-t(4),throttle:t(7)-t(6),boost:t(0)>.5,stabilize:t(1)>.5,lookX:n(2),lookY:n(3),camera:t(2)>.5,pause:t(9)>.5}}var ct=class{constructor({surface:e,rig:t,action:n,active:r}){this.rig=t,this.action=n,this.active=r,this.padIndex=null,this.pad=null,window.addEventListener(`gamepadconnected`,({gamepad:e})=>{e.mapping===`standard`&&(this.padIndex=e.index)}),window.addEventListener(`gamepaddisconnected`,({gamepad:e})=>{this.padIndex===e.index&&(this.padIndex=this.pad=null)}),this.keys=new Set,this.fingers=new Map,this.stick={x:0,y:0},this.indicators=document.querySelectorAll(`[data-key], [data-hold]`);let i=new Map,a=document.querySelector(`#stick`),o=()=>{this.keys.clear(),i.clear(),this.fingers.clear(),this.stickPointer!=null&&a.hasPointerCapture(this.stickPointer)&&a.releasePointerCapture(this.stickPointer),this.waitForNeutral=!!this.pad,this.stick={x:0,y:0},a.firstElementChild.style.transform=``,this.display()};this.clear=o,window.addEventListener(`blur`,o),window.addEventListener(`keydown`,e=>{if(!(e.ctrlKey||e.metaKey||e.altKey)){if(!r())e.code!==`KeyP`&&e.code!==`Escape`||e.repeat||(e.preventDefault(),n(`resume`));else if(at.has(e.code)){if(e.code===`Space`&&e.target.matches(`button:focus-visible`)||(e.preventDefault(),e.repeat&&!this.keys.has(e.code)))return;this.keys.add(e.code),this.display()}else e.repeat||n(e.code)}}),window.addEventListener(`keyup`,e=>{this.keys.delete(e.code),this.display()}),window.addEventListener(`pointerup`,()=>{document.activeElement instanceof HTMLButtonElement&&document.activeElement.blur()}),e.addEventListener(`contextmenu`,e=>e.preventDefault()),e.addEventListener(`pointerdown`,t=>{r()&&(e.setPointerCapture(t.pointerId),i.set(t.pointerId,t))}),e.addEventListener(`pointermove`,e=>{let n=i.get(e.pointerId);if(n){if(i.size===1)t.drag(e.clientX-n.clientX,e.clientY-n.clientY);else{let r=Array.from(i.values()).find(t=>t.pointerId!==e.pointerId),a=e=>Math.hypot(e.clientX-r.clientX,e.clientY-r.clientY);t.dolly((a(n)-a(e))*3.6)}i.set(e.pointerId,e)}}),e.addEventListener(`lostpointercapture`,e=>i.delete(e.pointerId)),e.addEventListener(`wheel`,e=>{r()&&(e.preventDefault(),t.dolly(e.deltaY*(e.deltaMode?16:1)))},{passive:!1}),e.addEventListener(`dblclick`,()=>t.select(t.index));for(let e of document.querySelectorAll(`[data-hold]`))e.addEventListener(`pointerdown`,t=>{e.setPointerCapture(t.pointerId),this.fingers.set(t.pointerId,e.dataset.hold),this.display()}),e.addEventListener(`lostpointercapture`,e=>{this.fingers.delete(e.pointerId),this.display()});let s=e=>{if(!a.hasPointerCapture(e.pointerId))return;let t=a.getBoundingClientRect(),n=t.width*.35,r=(e.clientX-t.left-t.width/2)/n,i=(t.top+t.height/2-e.clientY)/n,o=Math.max(1,Math.hypot(r,i));this.stick={x:r/o,y:i/o},a.firstElementChild.style.transform=`translate(`+n*this.stick.x+`px,`+-n*this.stick.y+`px)`};a.addEventListener(`pointerdown`,e=>{this.stickPointer=e.pointerId,a.setPointerCapture(e.pointerId),s(e)}),a.addEventListener(`pointermove`,s),a.addEventListener(`lostpointercapture`,()=>{this.stickPointer=null,this.stick={x:0,y:0},a.firstElementChild.style.transform=``})}held(e){if(this.keys.has(e))return!0;for(let t of this.fingers.values())if(t===e)return!0;return!1}display(){for(let e of this.indicators){let t=e.dataset.hold||e.dataset.key;e.classList.toggle(`pressed`,this.held(t)||t===`ShiftLeft`&&this.held(`ShiftRight`))}}pollPad(e){if(this.padIndex===null)return;let t=this.pad;this.pad=st(navigator.getGamepads()[this.padIndex]),this.pad&&(this.pad.pause&&!t?.pause&&this.action(this.active()?`KeyP`:`resume`),this.active()&&(this.pad.camera&&!t?.camera&&this.action(`KeyC`),this.rig.drag(-this.pad.lookX*e*390,this.pad.lookY*e*340)))}read(){let e=e=>this.held(e);!this.waitForNeutral||this.pad&&(this.pad.pitch||this.pad.turn||this.pad.roll||this.pad.throttle||this.pad.boost||this.pad.stabilize)||(this.waitForNeutral=!1);let t=this.waitForNeutral?{}:this.pad||{};return{turn:q((e(`KeyD`)||e(`ArrowRight`))-(e(`KeyA`)||e(`ArrowLeft`))+this.stick.x+(t.turn||0)),pitch:q(e(`ArrowUp`)-e(`ArrowDown`)+this.stick.y+(t.pitch||0)),roll:q(e(`KeyE`)-e(`KeyQ`)+(t.roll||0)),throttle:q(e(`KeyW`)-e(`KeyS`)+(t.throttle||0)),boost:e(`ShiftLeft`)||e(`ShiftRight`)||!!t.boost,stabilize:e(`Space`)||!!t.stabilize}}},J=[[13,38,57,61,64,66],[11,42,57,61,64,71],[15,40,56,59,66,71],[12,45,56,59,64,73],[16,35,57,62,64,66],[13,45,57,61,64,66],[10,40,56,61,66,71],[15,40,57,59,64,69]];function Y(e,t){let n=e.context.createGain();return n.gain.value=t,n.connect(e),n}function X(e,t,n,r){let i=e.context.createBiquadFilter();return i.type=t,i.frequency.value=n,i.Q.value=r,i.connect(e),i}function lt(e,t){return e.createPeriodicWave(new Float32Array(t.length),Float32Array.from(t))}function ut(e){let t=e.context,n=Y(e,1),r=t.createConvolver(),i=t.createBuffer(2,Math.floor(t.sampleRate*3.5),t.sampleRate);for(let e=0;e<2;e++){let n=i.getChannelData(e);for(let e=Math.floor(t.sampleRate*.045);e<n.length;e++)n[e]=(2*Math.random()-1)*(1-e/n.length)**3}return r.buffer=i,n.connect(X(r,`highpass`,160,.65)),r.connect(Y(e,.6)),n}var dt=class{constructor(){this.enabled=!1,this.paused=!1,this.spool=0}async setEnabled(e){if(this.enabled=e,clearTimeout(this.suspendTimer),!e)return this.ctx&&this.fade(!1),!1;try{return this.ctx||(this.ctx=new AudioContext,this.build()),await this.ctx.resume(),this.fade(this.enabled&&!this.paused),this.enabled}catch{return this.ctx?.close().catch(()=>{}),this.ctx=null,this.enabled=!1,!1}}setPaused(e){this.paused!==e&&(this.paused=e,this.enabled&&this.ctx&&(e||this.ctx.resume().catch(()=>{}),this.fade(!e)))}fade(e){clearTimeout(this.suspendTimer),this.master.gain.setTargetAtTime(e?.78:0,this.ctx.currentTime,e?.16:.045),e||(this.suspendTimer=setTimeout(()=>this.ctx?.suspend().catch(()=>{}),400))}build(){let e=this.ctx;this.master=Y(e.destination,0),this.pad=ut(this.master),this.timbre=lt(e,[0,1,.32,.18,.072,.048,.025,.01]),this.bar=this.nextChange=0,this.lastUpdate=-1;let t=e.createBufferSource();t.buffer=e.createBuffer(1,e.sampleRate*4,e.sampleRate);let n=t.buffer.getChannelData(0);for(let e=0;e<n.length;e++)n[e]=Math.random()*2-1;t.loop=!0,this.cabin=X(this.master,`lowpass`,3100,.65),this.drive=Y(this.cabin,1),this.motor=Y(this.drive,0),this.exhaust=X(this.motor,`lowpass`,360,.7),this.crank=e.createOscillator(),this.crank.setPeriodicWave(lt(e,[0,.025,.09,.48,.09,.055,1,.045,.08,.21,.06,.06,.58,.02,.04,.09,0,.05,.26,0,0,0,0,0,.16])),this.crank.frequency.value=11,this.crank.connect(this.exhaust);let r=e.createGain();r.gain.value=420,r.connect(this.crank.detune),t.connect(X(r,`lowpass`,17,.6)),this.rumble=Y(this.drive,0),this.turbo=Y(this.drive,0),this.vent=Y(this.drive,0),this.turbine=X(this.turbo,`bandpass`,650,14),this.valve=X(this.vent,`bandpass`,1050,.8),t.connect(X(this.rumble,`bandpass`,195,.72)),t.connect(this.turbine),t.connect(this.valve),this.buffet=Y(this.cabin,0),this.hiss=Y(this.cabin,0),this.impact=Y(this.cabin,0),this.rush=X(this.hiss,`bandpass`,620,1.1),t.connect(X(this.buffet,`bandpass`,96,.82)),t.connect(this.rush),this.thump=e.createOscillator(),this.thump.frequency.value=122,this.thump.connect(this.impact),this.thump.start(),t.start(),this.crank.start()}entry({burnTime:e=0,heat:t=0,breakup:n=0},r){if(!e&&!this.entering)return;if(!e){this.entering=!1,this.spool=0;for(let e of[this.drive,this.pad])e.gain.setTargetAtTime(1,r,.16);for(let e of[this.buffet,this.hiss,this.impact])e.gain.setTargetAtTime(0,r,.02);return}this.entering=!0;let i=t*(1-n),a=.84+.11*Math.sin(17*e)+.05*Math.sin(39*e),o=e<4.5?0:Math.exp(-3.8*(e-4.5));this.drive.gain.setTargetAtTime((1-.85*t)*(1-n),r,.08),this.pad.gain.setTargetAtTime((1-.55*t)*(1-n),r,.15),this.buffet.gain.setTargetAtTime(1.2*i*a+.38*o,r,.02),this.rush.frequency.setTargetAtTime(620+1660*i*a,r,.045),this.hiss.gain.setTargetAtTime(.31*i**2*a+.26*o,r,.012),this.thump.frequency.setTargetAtTime(e<4.5?122:37+85*o**2,r,.015),this.impact.gain.setTargetAtTime(.15*o,r,.01)}chord(e){let[t,...n]=J[this.bar],r=J[(this.bar+J.length-1)%J.length];n.forEach((n,i)=>{if(this.nextChange&&r[i+1]===n)return;let a=e+t;for(let e=1;e<J.length;e++){let t=J[(this.bar+e)%J.length];if(t[i+1]!==n)break;a+=t[0]}let o=this.ctx.createStereoPanner();o.pan.value=[0,-.42,.47,-.65,.55][i],o.connect(this.pad);let s=Y(o,0),c=[.055,.039,.032,.026,.019][i];s.gain.setTargetAtTime(c,e,this.nextChange?1.8:.8),s.gain.setTargetAtTime(0,a,1.65);let l=this.ctx.createOscillator();l.setPeriodicWave(this.timbre),l.frequency.value=440*2**((n-69)/12),l.detune.setValueAtTime(-4*o.pan.value,e),l.detune.linearRampToValueAtTime(4*o.pan.value,a),l.connect(s),l.start(e),l.stop(a+10)}),this.bar=(this.bar+1)%J.length,this.nextChange=e+t}update(e,t){if(!this.enabled||this.paused||!this.ctx)return;let n=this.ctx.currentTime,r=n-this.lastUpdate;if(r<.02)return;this.lastUpdate=n,this.nextChange<n+1&&this.chord(Math.max(n+.01,this.nextChange)),this.entry(e,n);let{thrust:i,boost:a,speed:o,slip:s}=e,c=Math.max(0,i),l=Math.max(0,-i),u=Math.min(1,o/16),d=.67*c+.33*a;this.spool+=(d-this.spool)*(1-Math.exp(-r*(d>this.spool?4:2.8)));let f=Math.max(0,this.spool-d),p=980+770*u+c*(2270+1100*u)+2060*a;this.crank.frequency.setTargetAtTime(p/120,n,c>.2?.16:.27),this.exhaust.frequency.setTargetAtTime(330+1350*d,n,.12),this.motor.gain.setTargetAtTime(.039+.105*d+.025*l,n,.1),this.rumble.gain.setTargetAtTime(.15+.54*d+.17*l,n,.12),this.turbine.frequency.setTargetAtTime(610+2120*this.spool,n,.07),this.turbo.gain.setTargetAtTime(.25*this.spool,n,.06),this.valve.frequency.setTargetAtTime(680+1860*this.spool,n,.06),this.vent.gain.setTargetAtTime(.055*d+.67*f+.005*Math.abs(s),n,.03),this.cabin.frequency.setTargetAtTime(t?1150:3800,n,.18)}},Z=e=>document.querySelector(e),ft=[[`Тяга и торможение`,`W`,`S`],[`Поворот`,`A`,`D`],[`Нос вверх или вниз`,`↑`,`↓`],[`Крен`,`Q`,`E`],[`Форсаж`,`Shift`],[`Автоспуск в атмосферу`,`B`],[`Стабилизация`,`Пробел`],[`Смена камеры`,`C`],[`Обзор`,`Мышь`],[`Масштаб`,`Колесо`],[`Звук`,`M`],[`Интерфейс`,`H`],[`Сброс полёта`,`R`],[`Пауза`,`P`],[`Подсказки`,`?`]];function Q(e,t){Array.from(e.children).forEach((e,n)=>e.setAttribute(`aria-pressed`,String(n===t)))}function pt(e,t,n){e.querySelector(`use`).setAttribute(`href`,`#i-`+t),e.setAttribute(`aria-label`,n)}function mt(e,t,n){let r=document.createElement(`button`);return r.textContent=t,r.onclick=n,e.appendChild(r),r}var ht=class{constructor({surface:e,rig:t,vehicle:n,space:r,flight:i,setQuality:a}){this.hud=new it,this.audio=new dt,this.paused=!1,this.ready=!1,this.hidden=!1,this.entry=Z(`#entry`),this.cameraButton=Z(`#camera`),this.stage=Z(`#entryLabel`),this.track=Z(`#heatTrack div`);let o=Z(`#cameraList`),s=Z(`#panel`),c=()=>{o.hidden=!0,Z(`#camera`).setAttribute(`aria-expanded`,`false`)},l=e=>{i.entering||(t.select(e),Q(o,e),c(),this.hidden||this.message(B[e].name))};B.forEach(({name:e},t)=>mt(o,e,()=>l(t))),Q(o,0),Z(`#camera`).onclick=()=>{o.hidden=!o.hidden,Z(`#camera`).setAttribute(`aria-expanded`,String(!o.hidden))},document.addEventListener(`pointerdown`,e=>{e.target.closest(`#camera,#cameraList`)||c(),this.hidden&&this.reveal()}),document.addEventListener(`pointermove`,()=>{this.hidden&&this.reveal()});let u=async()=>{let e=!this.audio.enabled,t=await this.audio.setEnabled(e);pt(Z(`#sound`),t?`volume`:`mute`,t?`Выключить звук`:`Включить звук`),Z(`#sound`).setAttribute(`aria-pressed`,String(t)),e&&!t&&this.message(`Звук недоступен`)},d=async()=>{try{document.fullscreenElement?await document.exitFullscreen():await document.documentElement.requestFullscreen()}catch{this.message(`Полный экран недоступен`)}};document.addEventListener(`fullscreenchange`,()=>{let e=!!document.fullscreenElement,t=e?`Выйти из полного экрана`:`На весь экран`;pt(Z(`#full`),e?`exit`:`full`,t),Z(`#full`).dataset.tip=t+` · F`}),Z(`#full`).hidden=!document.fullscreenEnabled,Z(`#full`).onclick=d,Z(`#sound`).onclick=u;let f=e=>{c(),Z(`#dive`).hidden=i.entering,Z(`#dive span`).textContent=i.diving?`Отменить спуск`:`Войти в атмосферу`,this.input.clear(),this.paused=!0,this.audio.setPaused(!0);for(let t of s.querySelectorAll(`section`))t.hidden=t.id!==e;s.open||s.showModal(),s.scrollTop=0,Z(`#close`).focus({preventScroll:!0})},p=()=>{s.open&&s.close(),this.paused=!1,this.audio.setPaused(document.hidden)};s.oncancel=e=>{e.preventDefault(),p()},s.onclick=e=>{let t=s.getBoundingClientRect();e.target===s&&(e.clientX<t.left||e.clientX>t.right||e.clientY<t.top||e.clientY>t.bottom)&&p()},Z(`#pause`).onclick=()=>f(`paused`),Z(`#settings`).onclick=()=>f(`options`),Z(`#help`).onclick=()=>f(`controls`),Z(`#play`).onclick=Z(`#close`).onclick=Z(`#understood`).onclick=p;for(let e of document.querySelectorAll(`[data-open]`))e.onclick=()=>f(e.dataset.open);let m=()=>{c(),this.hidden=!this.hidden,Z(`#hud`).hidden=this.hidden,Z(`#restore`).hidden=!this.hidden,this.hidden&&(this.message(matchMedia(`(pointer:coarse)`).matches?`Коснитесь экрана, чтобы вернуть приборы`:`H · Показать приборы`),this.reveal()),p()};Z(`#clean`).onclick=Z(`#restore`).onclick=m,this.resetView=()=>{c(),this.input.clear(),t.select(0,!0),Q(o,0)};let h=()=>{i.reset(),this.resetView(),p()};Z(`#reset`).onclick=h;let g=()=>{i.entering||(i.toggleDive(),p(),!i.diving&&!this.hidden&&this.message(`Автоспуск отключён`))};Z(`#dive`).onclick=g,this.entryView=()=>{c(),t.select(0),Q(o,0)};let _=e=>{n.paint(e),Q(Z(`#paints`),e),Z(`#paintName`).textContent=De[e][0]};De.forEach(([e,t],n)=>{let r=mt(Z(`#paints`),``,()=>_(n));r.setAttribute(`aria-label`,e),r.title=e,r.style.setProperty(`--paint`,`#`+t.toString(16).padStart(6,`0`))}),_(0);for(let[e,t]of Array.from(Z(`#places`).children).entries())t.onclick=()=>{r.choose(e),Q(Z(`#places`),e),h(),this.message(t.firstChild.textContent)};Q(Z(`#places`),0);for(let[e,t]of Array.from(Z(`#quality`).children).entries())t.onclick=()=>{a(e),Q(Z(`#quality`),e)};Q(Z(`#quality`),0);for(let[e,...t]of ft){let n=document.createElement(`div`);n.textContent=e;let r=n.appendChild(document.createElement(`span`));for(let e of t)r.appendChild(document.createElement(`kbd`)).textContent=e;Z(`#keys`).appendChild(n)}let v=e=>{if(this.ready){if(e===`resume`)return p();if(!o.hidden&&e===`Escape`)return c();switch(c(),e){case`KeyC`:l((t.index+1)%B.length);break;case`KeyM`:u();break;case`KeyF`:d();break;case`KeyH`:m();break;case`KeyB`:g();break;case`KeyR`:h(),this.message(`Новый полёт`);break;case`KeyP`:case`Escape`:f(`paused`);break;case`Slash`:f(`controls`)}}};this.input=new ct({surface:e,rig:t,action:v,active:()=>this.ready&&!this.paused}),document.addEventListener(`visibilitychange`,()=>{this.input.clear(),this.audio.setPaused(this.paused||document.hidden)})}updateEntry(e){let t=e.diving||e.altitude<160&&e.velocity.y<-.05,n=e.entering||t;if(this.entry.hidden===n&&(this.entry.hidden=!n),this.cameraButton.disabled!==e.entering&&(this.cameraButton.disabled=e.entering),!n)return;let r=e.breakup>=1?`end`:e.burnTime>=4.5?`breakup`:e.entering?`heat`:`approach`;r!==this.entry.dataset.stage&&(this.entry.dataset.stage=r,this.stage.textContent={approach:`Снижение к Земле`,heat:`Вход в атмосферу`,breakup:`Разрушение кузова`,end:`Supra сгорела. Возврат на орбиту…`}[r]),this.track.style.transform=`scaleX(`+e.heat+`)`}message(e){clearTimeout(this.timer);let t=Z(`#notice`);t.textContent=e,t.classList.add(`show`),this.timer=setTimeout(()=>t.classList.remove(`show`),1700)}reveal(){clearTimeout(this.restoreTimer);let e=Z(`#restore`);e.classList.add(`reveal`),this.restoreTimer=setTimeout(()=>e.classList.remove(`reveal`),1800)}start(){this.ready=!0,Z(`#hud`).hidden=!1,Z(`#loading`).classList.add(`fade`),setTimeout(()=>Z(`#loading`).hidden=!0,500)}},gt=class{constructor(e){let t=1850;this.coords=new Float32Array(6*t),this.shades=new Float32Array(6*t),this.points=Array.from({length:t},()=>new C(Math.random()*112-56,Math.random()*112-56,Math.random()*112-56));let n=new E;n.setAttribute(`position`,new A(this.coords,3).setUsage(ee)),n.setAttribute(`color`,new A(this.shades,3).setUsage(ee)),this.lines=new _(n,new S({vertexColors:!0,transparent:!0,depthWrite:!1,blending:2})),this.lines.frustumCulled=!1,e.add(this.lines)}update(e,t,n){let r=.003+.019*t.boost,i=t.velocity;for(let a=0;a<this.points.length;a++){let o=this.points[a];o.addScaledVector(i,-e*.81),Math.abs(o.x)>56&&(o.x-=Math.sign(o.x)*112),Math.abs(o.y)>56&&(o.y-=Math.sign(o.y)*112),Math.abs(o.z)>56&&(o.z-=Math.sign(o.z)*112);let s=o.distanceTo(n.position),c=j.smoothstep(s,3,9)*(1-j.smoothstep(s,32,56))*(.15+t.boost*.68)*(.4+a%7*.21),l=6*a;this.coords[l]=o.x,this.coords[l+1]=o.y,this.coords[l+2]=o.z,this.coords[l+3]=o.x+i.x*r,this.coords[l+4]=o.y+i.y*r,this.coords[l+5]=o.z+i.z*r,this.shades[l]=c*.63,this.shades[l+1]=c*.82,this.shades[l+2]=c}let a=this.lines.geometry.attributes;a.position.needsUpdate=a.color.needsUpdate=!0}},_t=`uniform float heat;
uniform float elapsed;
varying vec3 vView;
varying vec3 vOut;
varying vec3 vStream;

void main() {
    // Successive elliptical cross sections form a bow shock around the nose,
    // then expand into a turbulent wake. Forward is the car's negative Z.
    float phi = uv.x * 6.2831853;
    float z = uv.y * (6.1 + 6.9 * heat);
    vec2 lateral = vec2(cos(phi),sin(phi));
    float wake = smoothstep(.7,8.,z);
    float wave = .06*sin(5.*phi+z*3.-elapsed*9.) + .09*sin(7.*phi-z*2.+elapsed*5.);
    float r = sqrt(1. - exp(-z*2.45)) * (1.22 + .048*z + wake*(wave+.1));
    vec3 p = vec3(lateral * vec2(1.,.68) * r, z-2.63);
    p.y -= .23*exp(-z*.78);
    vStream = vec3(lateral,z);
    vec4 view = modelViewMatrix * vec4(p,1.);
    vView = -view.xyz;
    vOut = normalMatrix * vec3(lateral * vec2(1.,1.48),-.05-1.7*exp(-z*2.2));
    gl_Position = projectionMatrix * view;
}
`,vt=`varying vec3 vView;
varying vec3 vOut;
varying vec3 vStream;
uniform float heat, elapsed, breakup;

float hash3(vec3 p) {
    p = fract(p*.1031);
    p += dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
}
float flowNoise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    vec4 a = vec4(hash3(i),hash3(i+vec3(1,0,0)),hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)));
    vec4 b = vec4(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)));
    vec4 s = mix(a,b,f.z);
    vec2 q = mix(s.xz,s.yw,f.x);
    return mix(q.x,q.y,f.y);
}
void main() {
    float z = vStream.z;
    float rim = pow(1.-min(1.,abs(dot(normalize(vView),normalize(vOut)))),2.25);
    vec3 p = vec3(vStream.xy*5.3,z*.57-elapsed*5.1);
    float field = flowNoise(p);
    p.xy += vec2(.4,.79)*field;
    float n = .5*field + .32*flowNoise(p*2.77) + .18*flowNoise(p*6.3);
    float filaments = pow(smoothstep(.29,.85,n),1.65);
    float hot = exp(-z*1.3);
    float tail = 1.-smoothstep(1.35,5.8+7.*heat,z+(n-.5)*2.9);
    float plasma = (.36*hot+.08+filaments)*(.065+1.8*rim+hot*.37);
    plasma *= tail*heat*(1.-breakup);
    vec3 fire = mix(vec3(1.5,.041,.003),vec3(3.8,.86,.035),smoothstep(.29,.82,n));
    fire = mix(fire,vec3(5.5,3.42,1.55),clamp(hot*.84+rim*.28,0.,1.)*heat);
    gl_FragColor = vec4(fire*plasma,1.);
}
`,yt=`attribute vec4 seed;
uniform float elapsed, heat, breakup;
varying vec3 vEmission;
varying vec2 vCorner;

void main(){
    // Short-lived sparks peel off the shock front. A second group of larger,
    // incandescent fragments leaves the body only when it breaks up.
    bool fragment = seed.w > .76;
    float age = fragment ? (elapsed - 4.5 - seed.x*.95) / (.7 + seed.z*.98)
                         : fract(elapsed * (1.15+seed.z*1.38) + seed.x);
    float t = clamp(age,0.,1.);
    float angle = seed.y * 6.2831853;
    vec2 dir = vec2(cos(angle),sin(angle));
    float r = fragment ? .25 + t*(1.4+seed.w*2.9) : .89 + .22*seed.z + t*(.5+seed.w*2.);
    float z = fragment ? (seed.x-.5)*4.2 + t*(2.+6.*seed.z) : -2.2 + t*(4.2+seed.w*12.);
    vec3 p = vec3(dir*vec2(1.,.7)*r,z);
    p.y += sin(t*7.+angle)*.1*t - .16;
    vec3 velocity = vec3(dir*(fragment ? 2.8 : .6),fragment ? 4.7 : 9.);
    vec4 v = modelViewMatrix*vec4(p,1.);
    vec2 tangent = (modelViewMatrix*vec4(velocity,0.)).xy;
    tangent = normalize(tangent+vec2(.0001));
    float h = fragment ? .045+seed.z*.14 : .038+seed.z*.19;
    float w = fragment ? h*.4 : .004+seed.w*.01;
    if (fragment) {
        float spin = t*(seed.y*15.+5.);
        tangent = mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*tangent;
    }
    v.xy += (h*position.y*tangent + w*position.x*vec2(-tangent.y,tangent.x))*(1.-.7*t);
    float intensity = smoothstep(0.,.1,t)*(1.-smoothstep(.45,1.,t));
    intensity *= fragment ? 1. : heat*(1.-breakup);
    vEmission = mix(vec3(4.,1.8,.24),vec3(1.8,.045,.003),t)*intensity;
    vCorner = position.xy;
    gl_Position = projectionMatrix*v;
}
`,bt=`varying vec2 vCorner;
varying vec3 vEmission;
void main() {
    float profile = max(0.,1.-dot(vCorner,vCorner));
    gl_FragColor = vec4(vEmission*profile,1.);
}
`,xt=`// A charred front runs down the body, exposing a thin incandescent edge.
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
`;function St(e,t){let n=e.onBeforeCompile,r=e.customProgramCacheKey();e.customProgramCacheKey=()=>r+`:ablation`,e.onBeforeCompile=function(e,r){n.call(this,e,r),e.uniforms.worldToHull=t.worldToHull,e.uniforms.entryHeat=t.heat,e.uniforms.entryLoss=t.breakup,e.vertexShader=`uniform mat4 worldToHull; varying vec3 hullPoint;
`+e.vertexShader.replace(`#include <project_vertex>`,`#include <project_vertex>
 hullPoint = (worldToHull * modelMatrix * vec4(transformed,1.)).xyz;`),e.fragmentShader=`uniform float entryHeat, entryLoss; varying vec3 hullPoint;
`+e.fragmentShader.replace(`#include <opaque_fragment>`,xt+`
#include <opaque_fragment>`)}}function Ct(e,t,n,r){let i=new N(e,new h({uniforms:r,vertexShader:t,fragmentShader:n,side:2,transparent:!0,forceSinglePass:!0,depthWrite:!1,blending:2}));return i.frustumCulled=!1,i.renderOrder=4,i}function wt(e){let t=new b(2,2),n=new o().copy(t),r=new Float32Array(4*e);for(let e=0;e<r.length;e++)r[e]=Math.random();return n.setAttribute(`seed`,new ie(r,4)),n.instanceCount=e,t.dispose(),n}var Tt=[[`hood_`,[0,.78,1.4],[-.53,2.4,-2.6],[4.1,.3,1.8],0],[`bumper_F_`,[0,.42,1.94],[.26,-2.6,-1.9],[-2.3,1.1,.5],.03],[`fender_R_`,[-.82,.52,1.3],[-2.9,.31,-1.8],[.1,-3,2.4],.08],[`fender_L_`,[.82,.52,1.3],[2.1,.4,-1.65],[-.8,4,-.41],.12],[`wing_`,[0,1.1,-1.93],[.38,1.6,-3.2],[3.3,-.67,.85],.29],[`bumper_R_`,[0,.48,-1.98],[-.5,-1.5,-2.6],[.53,1.8,1.6],.42]],Et=class{constructor(e,t){this.vehicle=e,this.uniforms={worldToHull:{value:new k},heat:{value:0},elapsed:{value:0},breakup:{value:0}};let n=new Set,r=[];e.fixture.traverse(e=>{e.isMesh&&e.material.isMeshStandardMaterial&&(n.add(e.material),r.push(e))});for(let e of n)St(e,this.uniforms);this.parts=Tt.map(([t,n,i,a,o])=>{let s=new u,c=new C(...n);s.position.copy(c),e.fixture.add(s);for(let e of r)e.name.startsWith(`esta80_`+t)&&s.attach(e);return{group:s,start:c,speed:new C(...i),spin:a,delay:o}});let i=Ct(new b(1,1,80,100),_t,vt,this.uniforms),a=Ct(wt(t?480:1100),yt,bt,this.uniforms);this.effects=new u,this.effects.add(i,a),this.effects.visible=!1,e.body.add(this.effects)}update(e,t){let{burnTime:n,heat:r,breakup:i,entering:a}=e;if(!a&&!this.effects.visible)return;let{body:o,fixture:s,lights:c}=this.vehicle;if(this.effects.visible=a,this.uniforms.heat.value=r,this.uniforms.elapsed.value=n,this.uniforms.breakup.value=i,o.updateMatrix(),this.uniforms.worldToHull.value.copy(o.matrix).invert(),s.visible=i<1,i>0)for(let e of c)e.mesh.visible=!1;for(let{group:e,start:r,speed:i,spin:a,delay:o}of this.parts){let s=Math.max(0,n-ce-o)*(t?.3:1);e.position.copy(r).addScaledVector(i,s),e.rotation.set(s*a[0],s*a[1],s*a[2])}}},$=e=>document.querySelector(e),Dt=$(`#space`),Ot=matchMedia(`(pointer:coarse)`).matches||navigator.deviceMemory<=4,kt=!1;function At(e){kt=!0,console.error(e),$(`#loading`).hidden=!1,$(`#loading`).classList.remove(`fade`),$(`#status`).textContent=e.friendly||`Не удалось подготовить сцену. Проверьте поддержку WebGL 2 и перезагрузите страницу.`,$(`#reload`).hidden=!1,$(`#reload`).onclick=()=>location.reload()}async function jt(){let t=new e({canvas:Dt,powerPreference:`high-performance`,alpha:!1,antialias:!1});t.debug.onShaderError=(e,t,n,r)=>{throw Error([e.getProgramInfoLog(t),e.getShaderInfoLog(n),e.getShaderInfoLog(r)].join(`
`))},t.shadowMap.enabled=!0,t.shadowMap.type=1,Dt.addEventListener(`webglcontextlost`,e=>{e.preventDefault(),At({friendly:`Графический контекст потерян. Перезагрузите сцену.`})});let r=Ot||t.capabilities.maxTextureSize<8192,i=new c,a=new s(33,1,.024,200),o=new we(a),u=new _e,d=new et(t,r),f=new gt(i),p=0,m=()=>$(`.progress i`).style.width=5+ ++p*10+`%`,[h,g]=await Promise.all([qe(r,m),new n().loadAsync(`./public/supra.glb`).then(e=>(m(),e)),document.fonts.ready]);$(`#status`).textContent=`Подготовка освещения`,await new Promise(e=>requestAnimationFrame(e));let _=new Ye(i,t,h,d.hdr),v=new Pe(g.scene),ee=new Et(v,r);i.add(v.body),r&&_.key.shadow.mapSize.setScalar(1024);let y=0,b=1,x=1,S=0,C=0,w=0;function T(){let e=Math.max(innerWidth,1),t=Math.max(innerHeight,1),n=[r?14e5:315e4,112e4,64e5][y],i=[1.8,1,2.5][y],a=Math.min(Math.sqrt(n/(e*t)),devicePixelRatio,i);d.resize(e,t,a*(y===0?b:1)),x=e/t,S=C=w=0}let E=new ht({surface:Dt,rig:o,vehicle:v,space:_,flight:u,setQuality:e=>{y=e,b=1,T()}});window.addEventListener(`resize`,T),T();let D=new l,O=v.body;function te(e){let t=E.input.read(),n=u.entering;u.update(e,t),!n&&u.entering&&E.entryView(),n&&!u.entering&&(E.resetView(),E.hidden||E.message(`Новый полёт`)),E.updateEntry(u),O.quaternion.copy(u.rotation);let r=u.time;if(!o.reduced&&(O.position.y=Math.sin(r*.83)*.035,D.set(.018*Math.sin(r*.63),.011*Math.sin(r*.44),.034*Math.cos(r*.62)),O.rotateX(D.x),O.rotateY(D.y),O.rotateZ(D.z),u.entering)){let e=u.heat*(1-u.breakup);O.rotateX(.013*e*Math.sin(34*r)),O.rotateZ(.038*e*Math.sin(23*r))}o.update(e,u,O,x),v.update(e,u,a,t,o),ee.update(u,o.reduced),d.entry(u,e),_.update(u,o,x),f.lines.visible=!o.reduced,f.lines.visible&&f.update(e,u,a),E.hidden||E.hud.update(u,_.bearing),E.audio.update(u,o.cockpit)}if(te(0),t.setRenderTarget(d.scene),await t.compileAsync(i,a),t.setRenderTarget(null),kt)return;d.draw(i,a,0),$(`.progress i`).style.width=`100%`,E.start();let k=0,A=!1;function j(e){if(!kt)try{let t=k?(e-k)*.001:0;if(k=e,document.hidden||E.input.pollPad(Math.min(t,.1)),E.paused&&A&&!M)return;let n=E.paused||A||document.hidden||t>.45?0:Math.min(t,.1);if(A=E.paused,M=!1,te(n),d.draw(i,a,o.reduced?0:u.boost),y===0&&n>0&&(S+=n,C++,S>=2)){let e=C/S;e<39&&b>.65?(b=Math.max(.65,b-.13),T()):e>57&&b<1&&++w>=5?(b=Math.min(1,b+.1),T()):e<55&&(w=0),S=C=0}}catch(e){At(e)}}let M=!1;window.addEventListener(`resize`,()=>M=!0),$(`#panel`).addEventListener(`click`,()=>M=!0),t.setAnimationLoop(j)}jt().catch(At);