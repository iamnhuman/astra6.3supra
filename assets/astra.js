import{n as e,t}from"./three-renderer-CFmMCnAf.js";import{n,t as r}from"./gltf-Cqk0zPgN.js";import{An as i,Bn as a,D as o,Dn as s,Dt as c,E as l,Fn as u,H as d,Hn as f,I as p,Kn as m,L as h,Ln as g,Mt as _,Ot as v,Q as y,R as b,Rn as x,T as S,Tt as C,V as w,Vn as T,_t as ee,ar as E,c as D,d as te,dt as O,er as k,et as A,ft as j,gt as ne,j as re,kn as ie,lt as M,o as ae,s as N,tr as P,tt as F,u as oe,ut as se,v as ce,wt as le,xn as ue,z as de}from"./three-core-BnumGwk1.js";var{clamp:fe,damp:I,degToRad:pe,smoothstep:me,radToDeg:he}=M,ge=6371,_e=4.5,ve=2e3,ye=7.66,be=16,xe=14,L=pe(78),Se=pe(74),Ce=pe(92),we=pe(62),Te=e=>fe(e||0,-1,1),Ee=class{constructor(){this.rotation=new _,this.worldRotation=new _,this.velocity=new P,this._angles=new o(0,0,0,`YXZ`),this._target=new P,this._axis=new P,this._stepRotation=new _,this.reset()}reset(){return this.diving=this.entering=!1,this.burnTime=this.heat=this.breakup=0,this.time=this.distance=0,this.altitude=420,this.speed=this._cruise=ye,this.pitch=this.roll=this.yaw=this.heading=0,this._yawSpeed=this._pitchSpeed=0,this.slip=this.boost=this.thrust=0,this.velocity.set(0,0,-7.66),this.rotation.identity(),this.worldRotation.identity(),this}toggleDive(){this.entering||(this.diving=!this.diving)}atmosphericStep(e){this.burnTime+=e;let t=this.burnTime;this.heat=me(t,0,_e),this.breakup=me(t,_e,5.8),this._yawSpeed=I(this._yawSpeed,0,4,e),this.yaw+=this._yawSpeed*e,this.pitch=I(this.pitch,-.48-.15*this.heat,1.65,e),this.roll=I(this.roll,-.22+.17*Math.sin(3*t)*this.heat,3,e),this.rotation.setFromEuler(this._angles.set(this.pitch,this.yaw,this.roll)),this.thrust=I(this.thrust,0,8,e),this.boost=I(this.boost,0,7,e),this._cruise*=Math.exp(-e*(.24+.48*this.heat)),this._target.set(0,0,-1).applyQuaternion(this.rotation).multiplyScalar(this._cruise)}update(e,t={}){if(!Number.isFinite(e)||e<=0)return this;let n=!!t.stabilize;(n||t.pitch>0||t.throttle<0)&&(this.diving=!1);let r=n?0:Te(t.turn),i=n?0:Te(t.pitch),a=n?0:Te(t.roll),o=n?0:Te(t.throttle),s=!n&&t.boost&&o>=0?1:0,c=Math.ceil(e*120),l=e/c;for(let e=0;e<c;e++){if(this.entering){if(this.atmosphericStep(l),this.burnTime>=6.999999999)return this.reset()}else{this._yawSpeed=I(this._yawSpeed,-Ce*r,n?16:8,l),this._pitchSpeed=I(this._pitchSpeed,we*i,n?16:9,l),this.yaw+=this._yawSpeed*l,this.diving?(this.pitch=I(this.pitch,-1.04,2.2,l),this._pitchSpeed=0):(this.pitch+=this._pitchSpeed*l,i||(this.pitch=I(this.pitch,0,n?5:.52,l)));let e=me(ve-this.altitude,0,35);this.pitch=fe(this.pitch,-L,L*e);let t=fe(-a*Se-r*pe(22),-Se,Se);this.roll=I(this.roll,t,n?9:5.5,l),this.rotation.setFromEuler(this._angles.set(this.pitch,this.yaw,this.roll));let c=this.diving?1:o,u=this.diving?1:s;this._cruise=n?I(this._cruise,ye,4,l):fe(this._cruise+c*(c>0?5:8)*l,0,be),this.boost=I(this.boost,u,u?6:4,l),this.thrust=I(this.thrust,u||c,11,l),this._target.set(0,0,-1).applyQuaternion(this.rotation).multiplyScalar(this._cruise+xe*this.boost)}let{x:e,y:t,z:c}=this.velocity;this.velocity.lerp(this._target,1-Math.exp(-(n&&!this.entering?7:4.2)*l));let u=(e+this.velocity.x)*l/2,d=(t+this.velocity.y)*l/2,f=(c+this.velocity.z)*l/2;this.distance+=Math.hypot(u,d,f),this.altitude=Math.min(this.altitude+d,ve),!this.entering&&this.altitude<=120&&d<0&&(this.entering=!0,this.diving=!1,this._cruise=Math.max(4,this.velocity.length()));let p=Math.hypot(u,f);p>0&&(this._axis.set(-f/p,0,u/p),this._stepRotation.setFromAxisAngle(this._axis,p/(ge+this.altitude)),this.worldRotation.premultiply(this._stepRotation))}return this.worldRotation.normalize(),this.time+=e,this.speed=this.velocity.length(),this.heading=(-he(this.yaw)%360+360)%360,this.slip=this.velocity.x*Math.cos(this.yaw)-this.velocity.z*Math.sin(this.yaw),this}},{clamp:De,damp:Oe,radToDeg:ke}=M,Ae=[{name:`Орбитальная`,yaw:.94,down:.184,bank:-.183,scale:1},{name:`Преследование`,yaw:0,down:.218,bank:0,scale:.87},{name:`Спереди`,yaw:Math.PI+.86,down:.125,bank:.095,scale:.98},{name:`Из салона`,yaw:0,down:.09,bank:0,scale:1},{name:`Кинооблёт`,yaw:1.12,down:.182,bank:-.115,scale:1.07}],je=new P,Me=new _,Ne=new o(0,0,0,`YXZ`),Pe=Math.PI*2,Fe=e=>e-Pe*Math.round(e/Pe),Ie=class{constructor(e){this.camera=e,this.seat=new P(-.347,.411,.275),this.sky=new _,this.reduced=matchMedia(`(prefers-reduced-motion: reduce)`).matches,this.index=0,this.select(0,!0)}get cockpit(){return this.index===3}select(e,t=!1){let n=t||this.cockpit||e===3||this.reduced,{yaw:r,down:i,bank:a,scale:o}=Ae[e];this.index=e,this.orbitTime=this.horizontal=this.vertical=0,this.zoom=1,n&&(this.azimuth=r,this.elevation=i,this.cant=a,this.distance=o)}drag(e,t){this.horizontal-=e*.005,this.cockpit&&(this.horizontal=De(this.horizontal,-1.33,1.33));let n=this.cockpit?.48:1.395;this.vertical=De(this.vertical+t*.004,-n,n)}dolly(e){this.zoom=De(this.zoom*Math.exp(e*86e-5),this.cockpit?.7:.66,1.95)}update(e,t,n,r){let i=this.camera,a=Ae[this.index],o=this.index===4,s=this.cockpit,c=+!this.reduced,l=t.time;this.orbitTime+=e;let u=this.orbitTime,d=c*(this.index===0?.055*Math.sin(.21*l):0),f=t.entering,p=f?1.1+.48*t.heat*c:a.yaw+this.horizontal+d+(o?.205*u:0),m=f?.077:De(a.down+this.vertical+(o?.19*Math.sin(.39*u):0),-1.36,1.36),h=f?.08:a.bank+(o?.17*Math.sin(.34*u):0),g=f?1.06+.28*t.heat+.22*t.breakup:a.scale*this.zoom*(o?1+M.lerp(.032,.14,M.smoothstep(r,1,1.3))*Math.sin(.31*u):1),_=this.reduced?40:7.5;this.azimuth+=Oe(0,Fe(p-this.azimuth),_,e),this.elevation=Oe(this.elevation,m,_,e),this.cant=Oe(this.cant,h,_,e),this.distance=Oe(this.distance,g,8,e);let v=c*t.boost;if(s)i.position.copy(this.seat).applyQuaternion(n.quaternion).add(n.position),i.quaternion.copy(n.quaternion).multiply(Me.setFromEuler(Ne.set(-this.elevation,this.azimuth,0))),this.sky.copy(i.quaternion),i.fov=De((r<1?85:65)*this.distance+v*7,45,100);else{let e=t.yaw+this.azimuth+De(t.slip*.043,-.27,.27),a=this.elevation+c*.009*Math.sin(l*.43),o=this.cant+c*.014*Math.sin(l*.24),s=this.index===1?1:.75;i.quaternion.setFromEuler(Ne.set(t.pitch*s,t.yaw,t.roll*.38)),i.quaternion.multiply(Me.setFromEuler(Ne.set(-a,e-t.yaw,o))),this.sky.copy(i.quaternion).multiply(Me.setFromEuler(Ne.set(f?-.085:-.172,0,0)));let u=Math.min(.957,r*M.lerp(.89,.543,M.smoothstep(r,.8,1.62))),d=.55+.088*v,p=Math.max(4.15,4.65/(2*Math.tan(.275)*u)*this.distance);i.position.set(0,0,p).applyQuaternion(i.quaternion),je.set(0,this.index===1?.27:-.035,.2).applyQuaternion(n.quaternion),i.position.add(je),i.fov=ke(d)}i.aspect=r,i.updateProjectionMatrix(),i.updateMatrixWorld()}},Le=`varying vec2 vUv;
void main(){
    vUv=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
`,Re=`varying vec2 vUv;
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
`,ze=new P;function R(e,t,n,r,i,a){let o=2*Math.PI*i/4,s=Math.max(a-2*i,0),c=Math.PI/4;ze.copy(t),ze[r]=0,ze.normalize();let l=.5*o/(o+s),u=1-ze.angleTo(e)/c;return Math.sign(ze[n])===1?u*l:s/(o+s)+l+l*(1-u)}var Be=class e extends ae{constructor(e=1,t=1,n=1,r=2,i=.1){let a=r*2+1;if(i=Math.min(e/2,t/2,n/2,i),super(1,1,1,a,a,a),this.type=`RoundedBoxGeometry`,this.parameters={width:e,height:t,depth:n,segments:r,radius:i},a===1)return;let o=this.toNonIndexed();this.index=null,this.attributes.position=o.attributes.position,this.attributes.normal=o.attributes.normal,this.attributes.uv=o.attributes.uv;let s=new P,c=new P,l=new P(e,t,n).divideScalar(2).subScalar(i),u=this.attributes.position.array,d=this.attributes.normal.array,f=this.attributes.uv.array,p=u.length/6,m=new P,h=.5/a;for(let r=0,a=0;r<u.length;r+=3,a+=2)switch(s.fromArray(u,r),c.copy(s),c.x-=Math.sign(c.x)*h,c.y-=Math.sign(c.y)*h,c.z-=Math.sign(c.z)*h,c.normalize(),u[r+0]=l.x*Math.sign(s.x)+c.x*i,u[r+1]=l.y*Math.sign(s.y)+c.y*i,u[r+2]=l.z*Math.sign(s.z)+c.z*i,d[r+0]=c.x,d[r+1]=c.y,d[r+2]=c.z,Math.floor(r/p)){case 0:m.set(1,0,0),f[a+0]=R(m,c,`z`,`y`,i,n),f[a+1]=1-R(m,c,`y`,`z`,i,t);break;case 1:m.set(-1,0,0),f[a+0]=1-R(m,c,`z`,`y`,i,n),f[a+1]=1-R(m,c,`y`,`z`,i,t);break;case 2:m.set(0,1,0),f[a+0]=1-R(m,c,`x`,`z`,i,e),f[a+1]=R(m,c,`z`,`x`,i,n);break;case 3:m.set(0,-1,0),f[a+0]=1-R(m,c,`x`,`z`,i,e),f[a+1]=1-R(m,c,`z`,`x`,i,n);break;case 4:m.set(0,0,1),f[a+0]=1-R(m,c,`x`,`y`,i,e),f[a+1]=1-R(m,c,`y`,`x`,i,t);break;case 5:m.set(0,0,-1),f[a+0]=R(m,c,`x`,`y`,i,e),f[a+1]=1-R(m,c,`y`,`x`,i,t)}}static fromJSON(t){return new e(t.width,t.height,t.depth,t.segments,t.radius)}},{cos:Ve,sin:z,sqrt:He,abs:Ue,PI:B}=Math,{lerp:V,clamp:We,damp:Ge}=M,Ke=B*2,H=[-1,1],qe=[-1.31,1.285],Je=-2.17,Ye=2.135,U=.78,W=-1.86,G=.137,K=(e,t)=>Array.from({length:e+1},(n,r)=>t(r/e));function Xe(e){let t=e.map(([t,n],r)=>{if(!r||r===e.length-1)return 0;let[i,a]=e[r-1],[o,s]=e[r+1],c=(n-a)/(t-i),l=(s-n)/(o-t);return c*l>0?2*c*l/(c+l):0});return n=>{let r=0;for(;r<e.length-2&&e[r+1][0]<n;)++r;let[i,a]=e[r],[o,s]=e[r+1],c=We((n-i)/(o-i),0,1);return V(a,s,c*c*(3-2*c))+c*(1-c)*(o-i)*V(t[r],-t[r+1],c)}}var Ze=Xe([[Je,.802],[-2.05,.847],[-1.48,.879],[-1.19,.879],[-.63,.854],[.12,.849],[.72,.856],[1.26,.875],[1.53,.871],[2.03,.837],[Ye,.788]]),q=Xe([[Je,.838],[-1.96,.887],[-1.5,.925],[-1.18,.922],[-.65,.882],[0,.846],[U,.799],[1.28,.77],[1.55,.748],[1.94,.687],[Ye,.627]]),Qe=Xe([[W,.9],[-1.72,.956],[-1.38,1.062],[-.95,1.218],[-.75,1.26],[-.51,1.274],[-.22,1.271],[-.085,1.251],[.055,1.198],[.47,.966],[.72,.826],[U,q(U)]]),$e=e=>Qe(e)+Math.max(0,1-(e-W)*15)*(q(W)-Qe(W)),et=e=>Ze(e)-.082,tt=e=>et(e)-.354*($e(e)-q(e)),nt=e=>.539-.035*e,J=(e,t)=>{let n=We((e-q(t)+.078)/.078,0,1);return Ze(t)-.082*(1-He(Math.max(0,1-n*n)))-.045*We((.565-e)/.43,0,1)**2-.012*We((e-.55)/.16,0,1)**2*(1-n)};function rt(e,t){let n=e/et(t),r=M.smoothstep(t,.83,1.13)*(1-M.smoothstep(t,1.7,2.06));return[e,q(t)+.025*(1-n*n)+.021*r*(1-M.smoothstep(Ue(e),.29,.388)),t]}function it(e,t){return[e*tt(t),$e(t)+(.025+.013*Math.sin(B*(t-W)/2.64))*(1-e*e),t]}function at(e,t,n){return[e*(V(et(t),tt(t),n)+.05*n*(1-n)),V(q(t),$e(t),n),t]}function ot(){let e=new p;e.name=`Supra A70`;let t=(e,t,n,r={})=>new ee({color:e,metalness:t,roughness:n,...r}),r=new ne({color:0xff590e,metalness:.41,roughness:.225,clearcoat:1,clearcoatRoughness:.086,side:2}),i=t(460810,.04,.54,{side:2}),a=t(1513243,.04,.63,{side:2}),o=t(2434605,.05,.59,{side:2}),s=t(3158586,.47,.28,{side:2}),c=t(0x989ead,.79,.3,{side:2}),l=t(0xd2d8df,.965,.125,{side:2}),d=t(1187892,.45,.094,{side:2,transparent:!0,opacity:.64,forceSinglePass:!0,depthWrite:!1}),m=(e,n,r)=>t(e,.21,.21,{emissive:n,emissiveIntensity:r,side:2}),h=m(9636116,0xff0901,1.25),g=m(3670538,0xad0007,.15),_=m(0x9e3d06,0xff4802,.69),v=m(0xe8f1ff,0xcce2ff,2.45),y=m(0xbad1ca,9174237,1.2),b=[],x=[],S=new Map;function C(t,n,r){let i=new p;return i.position.set(t,n,r),e.add(i),i}function w(e,t,n){S.has(e)||S.set(e,new Map);let r=S.get(e);r.has(t)||r.set(t,[]),n.deleteAttribute(`uv`),n.index||n.setIndex(Array.from({length:n.attributes.position.count},(e,t)=>t)),r.get(t).push(n)}function E(e,t,n,r,i,a=!1){let o=[],s=[],c=[];for(let e=0;e<=r;e++)for(let t=0;t<=n;t++){let l=i(t/n,e/r),u=e*(n+1)+t,d=c[u-n-1];if(e&&(t===0||t===n)&&l.every((e,t)=>Ue(e-o[3*d+t])<1e-7)?c.push(d):(c.push(o.length/3),o.push(...l)),!t||!e)continue;let f=c[u-n-2],p=c[u-1],m=c[u];f!==p&&s.push(f,a?p:d,a?d:p),d!==m&&s.push(d,a?p:m,a?m:p)}let l=new D;l.setAttribute(`position`,new re(o,3)),l.setIndex(s),l.computeVertexNormals(),w(e,t,l)}function O(e,t,[n,r,i],[a,o,s],c=0,l=0,u=0,d=0){w(e,t,(c?new Be(a,o,s,1,c):new ae(a,o,s)).rotateX(l).rotateY(u).rotateZ(d).translate(n,r,i))}function k(e,t,n,r,i,a=0,o=0,s=24){w(e,t,new ce(r,r,i,s).rotateX(a).rotateZ(o).translate(...n))}function A(e,t,n,r=.004,i=n.length-1,a=6){let o=new te(n.map(e=>new P(...e)));w(e,t,new f(o,i,r,a))}function ie(e,t,n,r,i,a=0,o=48){w(e,t,new T(r,i,8,o).rotateY(a).translate(...n))}let N=`shell_`,F=`cabin_`,oe=`bumper_F_`,se=`bumper_R_`,le=`wing_`,ue=`hood_`,de=.368,fe=.321,I=.358,pe=(e,t)=>[e-de*Ve(t),fe+I*z(t)],me=[];for(let e of H){let t=e>0?`fender_L_`:`fender_R_`,n=(t,n,i)=>{E(t,r,i,24,(t,r)=>{let[i,a]=n(t),o=V(a,q(i),1-(1-r)**2);return[e*J(o,i),o,i]},e>0)};for(let o of qe){let s=o>0?t:N;n(s,e=>pe(o,B*e),52);let c=e=>e<.1?[o-de,V(G,fe,e*10)]:e>.9?[o+de,V(fe,G,(e-.9)*10)]:pe(o,(e-.1)*B/.8);E(s,a,60,1,(t,n)=>{let[r,i]=c(t);return[e*V(J(i,r),.57,n),i,r]}),E(s,r,60,6,(t,n)=>{let r=We((t-.1)/.8,0,1)*B,[i,a]=c(t),o=i-.022*n*Ve(r),s=a+.022*n*z(r);return[e*(J(s,o)+.001+.0085*z(B*n)),s,o]},e>0),O(N,i,[.563*e,.383,o],[.025,.562,.8])}for(let[i,o,s]of[[Je,-1.678,se],[-.9420000000000001,.836,N],[.836,.9169999999999999,t],[1.653,Ye,oe]])n(s,e=>[V(i,o,e),G],Math.ceil((o-i)*38)),E(s,r,18,4,(t,n)=>{let r=V(i,o,t),a=V(.119,.196,n);return[e*(J(G,r)+.011+.018*z(n*B)),a,r]},e>0),E(s,a,18,1,(t,n)=>{let r=V(i,o,t);return[e*V(.52,J(G,r)+.011,n),V(G,.119,n),r]},e>0);let o=(t,n,r)=>{let i=(i,a,o,s)=>{E(t,i,48,4,(t,i)=>{let c=V(a,o,i),l=e=>de*He(1-((nt(e)+c-fe)/I)**2),u=V(n+(n===Je?0:l(n+de)),r-(r===Ye?0:l(r-de)),t),d=nt(u)+c;return[e*(J(d,u)+s+.003*z(B*i)),d,u]},e>0)};i(a,-.029,.031,.005),i(s,-.02,.018,.009),i(c,.013,.017,.015)};o(se,Je,qe[0]),o(N,...qe),o(oe,qe[1],Ye);let l=(t,n,r=.001)=>[e*(J(n,t)+r),n,t];for(let[e,t]of[[-.573,-.088],[.732,-.047]])A(N,i,K(30,n=>{let r=e+t*(1-n);return l(r,V(.188,q(r),1-(1-n)**2))}),.0031);A(N,i,K(28,e=>l(V(-.661,.686,e),.198)),.003),O(N,a,l(-.402,.765),[.015,.049,.178],.007),O(N,s,l(-.402,.771,.007),[.017,.024,.153],.007),O(oe,a,l(1.89,.539,.007),[.026,.052,.152],.009),O(oe,_,l(1.89,.539,.013),[.026,.034,.136],.008),O(se,g,l(-1.995,.709,.009),[.028,.054,.17],.011,0,e*.084),e===1&&A(N,i,[[-1.945,.782],[-1.931,.807],[-1.813,.807],[-1.803,.787],[-1.803,.677],[-1.817,.666],[-1.929,.666],[-1.945,.683],[-1.945,.782]].map(([e,t])=>l(e,t)),.0024,48);let u=e=>.593-.175*M.smoothstep(e,1.22,1.84);E(t,r,12,50,(t,n)=>{let r=V(U,Ye,n);return rt(e*V(u(r),et(r),t),r)},e>0),E(ue,r,26,50,(t,n)=>{let r=V(U,Ye,n);return rt(e*t*u(r),r)},e>0),A(ue,i,K(48,t=>{let n=V(U,Ye,t);return rt(e*u(n),n)}),.003),A(ue,r,K(40,t=>{let n=V(.856,2.005,t);return rt(e*V(.347,.287,t),n)}),.0038);for(let n of[1.74,2.061])A(t,i,K(14,t=>rt(e*V(u(n),.717,t),n)),.003)}E(se,r,36,20,(e,t)=>{let n=V(Je,W,t);return rt((2*e-1)*et(n),n)},!0),O(N,a,[0,.195,0],[1.118,.15,4.32],.045),O(N,o,[0,.205,-.034],[1.61,.116,1.805],.025),O(N,s,[0,.14,.197],[.32,.088,2.715],.039),O(N,s,[0,.131,1.42],[.549,.092,.623],.041),O(N,o,[-.194,.131,-1.698],[.612,.106,.562],.042);for(let e of qe){O(N,s,[0,.151,e],[1.096,.092,.142],.025),k(N,c,[0,.31,e],.027,1.432,0,B/2);for(let t of H)A(N,s,[[t*.511,.132,e-.173],[t*.705,.22,e],[t*.511,.132,e+.173]],.025,12,8)}for(let e=0;e<9;e++)O(N,c,[0,.084,1.245+e*.048],[.319,.009,.012]);for(let e of H){O(N,s,[.527*e,.124,0],[.075,.062,3.53],.019);for(let t of[.242,.348,.456])O(N,a,[t*e,.116,.071],[.018,.015,1.74]);O(N,c,[-.194+e*.161,.076,-1.698],[.033,.011,.505]),O(N,a,[0,.232,e*1.918],[1.53,.19,.45],.045);let t=.52+e*.056;k(N,l,[t,.181,-2.139],.054,.294,B/2,0,36),k(N,i,[t,.181,-2.288],.047,.004,B/2,0,36),ie(N,l,[t,.181,-2.287],.05,.004),x.push([t,.181,-2.288])}A(N,c,[[.219,.131,1.07],[.209,.111,.06],[.19,.111,-.89],[.454,.113,-1.47],[.525,.184,-1.89]],.041,36,12),O(N,c,[.525,.176,-1.879],[.246,.138,.44],.042);function he(e){let t=e===1,n=t?oe:se,o=t?Ye:Je,u=et(o),d=t?.141:.099,f=(t,n,r=0)=>[t*J(n,o),n,o+e*(d*(1-t**6)+r)],p=(e,r,i,a,s,c,l=32)=>{E(n,e,l,4,(e,t)=>{let n=V(a,s,t),l=V(r,i,e);return f(l/J(n,o),n,c+.0025*z(B*t))},!t)},m=(e,r,i,a)=>{E(n,e,60,8,(e,t)=>{let n=z(t*B/2);return f(2*e-1,V(r,i,n),a*z(e*B))},!t)},y=nt(o);m(r,G,y-.03,0),m(a,y-.03,y+.031,.003),m(r,y+.031,q(o),0),m(c,y+.013,y+.017,.008),E(n,s,60,1,(e,t)=>{let[n,r,i]=f(2*e-1,G);return[n,r,V(o,i,t)]},!t),E(n,r,60,8,(t,n)=>{let r=2*t-1,[i,a]=rt(r*u,o);return[i,V(a,q(o),n),o+e*d*(1-r**6)*n]},t);let x=(e,t,n=0)=>f(e/J(t,o),t,n);if(t){m(s,G,.183,.013),m(r,.183,.201,.01),p(i,-.553,.553,.204,.394,.009),p(a,-.532,.532,.228,.361,.012);for(let e=0;e<4;e++)p(s,-.528,.528,.239+e*.033,.249+e*.033,.016);for(let e of[-1,0,1])p(a,e*.341-.012,e*.341+.012,.219,.378,.022,4);p(i,-.389,.389,.506,.565,.009),p(s,-.375,.375,.525,.535,.014);for(let e of H){let t=(t,n,r,i,a,o)=>p(t,...e===1?[n,r]:[-r,-n],i,a,o,20);t(a,.413,.751,.503,.578,.01),t(_,.61,.732,.511,.567,.015),t(c,.429,.607,.511,.567,.015),t(v,.443,.602,.522,.558,.02),t(s,.564,.721,.224,.344,.008),t(c,.578,.712,.238,.322,.013),t(v,.592,.705,.249,.311,.017);for(let e=0;e<10;e++){let n=.592+.011*e;t(c,n,n+.002,.249,.311,.022)}t(c,.418,.74,.488,.495,.012)}O(n,s,x(0,.591,.016),[.064,.042,.017],.007),O(n,l,x(0,.591,.027),[.048,.025,.005],.002),O(n,h,x(0,.591,.031),[.026,.014,.003])}else{m(s,G,.242,.005),p(i,-.785,.785,.656,.815,.008),p(g,-.771,.771,.665,.803,.013),p(s,-.215,.215,.678,.786,.018),p(a,-.333,.333,.343,.539,.007),O(n,l,x(0,.444,.02),[.458,.137,.018],.005),O(n,i,x(0,.444,.032),[.441,.124,.009],.004);for(let e of H){for(let t=0;t<3;t++){let n=.67+.0445*t;p(h,e<0?-.647:.224,e<0?-.224:.647,n,n+.034,.025),p(t===2?_:g,e<0?-.753:.655,e<0?-.655:.753,n,n+.033,.025),p(g,e<0?-.653:.217,e<0?-.217:.653,n+.034,n+.041,.028)}p(c,e<0?-.301:.223,e<0?-.223:.301,.669,.747,.031);for(let t=0;t<15;t++){let n=.328+t*.021;p(g,e<0?-n-.001:n,e<0?-n:n+.001,.669,.79,.029,2)}for(let t of[.37,.551])b.push([...x(e*t,.738,.041),0xff1904,.326,-1])}let e=[[[1,1],[0,1],[0,.5],[1,.5],[1,0],[0,0]],[[0,1],[0,.13],[.13,0],[.87,0],[1,.13],[1,1]],[[0,0],[0,1],[1,1],[1,.5],[0,.5]],[[0,0],[0,1],[1,1],[1,.5],[0,.5],[.42,.5],[1,0]],[[0,0],[.4,1],[.6,1],[1,0],[.8,.47],[.2,.47]]];for(let[t,r,i,a,o]of[[.339,.068,.443,.043,c],[.265,.03,.73,.033,l]]){let s=t/6.5;e.forEach((e,c)=>{for(let l=1;l<e.length;l++){let u=e.slice(l-1,l+1).map(([e,n])=>x(t/2-s*(c*1.36+e+.12*n),i+r*(n-.5),a));A(n,o,u,r*.058,1)}})}}}he(-1),he(1);let ge=[];for(let e of H){let t=C(e*.573,.717,1.745);t.name=`pop_up_`+e,ge.push(t);let n=.548;t.rotation.x=-.548,O(t,a,[0,-.105,.16],[.271,.108,.251],.012,-.139),O(t,s,[0,-.085,.196],[.285,.158,.176],.012,n),O(t,r,[0,-.016,.15],[.296,.023,.313],.01,.184);let o=(e,t,r)=>[e,-.091+Ve(n)*t-z(n)*r,.209+z(n)*t+Ve(n)*r];O(t,i,o(0,0,.075),[.271,.154,.051],.012,n),O(t,l,o(0,0,.102),[.244,.134,.014],.006,n),O(t,v,o(0,0,.112),[.223,.119,.012],.006,n);for(let e=-6;e<=6;e++)O(t,c,o(e*.016,0,.119),[.002,.113,.002],0,n);for(let e of[-.031,.029])O(t,c,o(0,e,.12),[.214,.002,.002],0,n);b.push([e*.573,.752,2.122,0xdce7ff,.49,1])}let _e=.038,ve=-.815;for(let[e,t,n]of[[W,ve,d],[ve,_e,r],[_e,U,d]])E(N,n,36,32,(n,r)=>it(n*2-1,V(e,t,r)),!0);for(let e of[W,ve,_e,U])A(N,a,K(36,t=>it(2*t-1,e)),.0105);for(let e of[-.7,-.074])A(N,i,K(40,t=>it(2*t-1,e)),.003);for(let e=1;e<=12;e++){let t=V(W,ve,e/13);A(N,s,K(14,e=>it(1.86*e-.93,t)),75e-5,14,4)}for(let e of H){for(let[t,n,r]of[[W,-1.52,s],[-1.52,-.653,d],[-.653,-.571,s],[-.571,.575,d],[.575,U,a]])E(N,r,28,10,(r,i)=>at(e,V(t,n,r),i),e>0),A(N,a,K(10,t=>at(e,n,t)),.009);A(N,a,K(76,t=>at(e,V(W,U,t),0)),.014),A(N,c,K(76,t=>{let[n,r,i]=at(e,V(W,U,t),0);return[n+e*.013,r-.003,i]}),.0035),A(N,a,K(72,t=>at(e,V(W,U,t),1)),.031,72,10),A(N,r,K(72,t=>{let[n,r,i]=at(e,V(W,U,t),1);return[n+e*.013,r+.013,i]}),.023,72,10),A(N,a,K(36,t=>it(.947*e,V(_e,U,t))),.01),A(N,a,[[e*.732,.873,.535],[e*.819,.87,.512],[e*.904,.886,.468]],.035,9,12),O(N,s,[e*.905,.906,.473],[.188,.108,.107],.034,0,e*.29),O(N,r,[e*.916,.917,.495],[.174,.094,.096],.034,0,e*.29),O(N,l,[e*.886,.908,.421],[.156,.079,.013],.006,0,e*.31);let t=e*.302;A(N,s,[[t+.209,.826,.806],[t+.075,.878,.659],[t-.212,.896,.635]],.008),A(N,a,[[t-.228,.897,.631],[t,.886,.65],[t+.25,.864,.681]],.011)}for(let e of H)A(le,r,[[e*.796,.866,-1.765],[e*.788,.921,-1.921],[e*.77,.97,-2.072]],.049,19,12),O(le,r,[e*.728,.931,-2.047],[.106,.128,.18],.029,.24);O(le,r,[0,.987,-2.089],[1.598,.073,.18],.032,.178),O(le,r,[0,1.006,-2.169],[1.59,.037,.047],.017,.12),O(le,a,[0,1.001,-2.189],[.492,.025,.011],.004),O(le,h,[0,1.002,-2.196],[.464,.015,.006]);let ye=[[-.091,.198],[-.107,.221],[-.113,.25],[-.114,.281],[-.11,.298],[-.102,.309],[-.092,.316],[-.082,.32],[-.063,.321],[-.061,.315],[-.056,.315],[-.054,.321],[-.025,.321],[-.023,.315],[-.018,.315],[-.016,.321],[.016,.321],[.018,.315],[.023,.315],[.025,.321],[.054,.321],[.056,.315],[.061,.315],[.063,.321],[.082,.32],[.092,.316],[.102,.309],[.11,.298],[.114,.281],[.113,.25],[.107,.221],[.091,.198]];for(let e of qe){let t=C(0,fe,e);t.name=e>0?`front_axle`:`rear_axle`,me.push(t);for(let n of H){let r=(e,t=0,r=0)=>[n*(.743+e),t*Ve(r),t*z(r)],o=(e,n,i,a,o=64)=>ie(t,e,r(n),i,a,B/2,o);E(t,a,80,ye.length-1,(e,t)=>{let[n,i]=ye[Math.round(t*(ye.length-1))];return r(n,i,e*Ke)},n<0);for(let e of[.237,.245,.286,.292])o(a,.113,e,.002);for(let e=0;e<56;e++){let n=Ke*e/56;for(let e of H){let a=[[.041,.322],[.081,.321],[.095,.315],[.105,.306],[.111,.296]];E(t,i,4,1,(t,i)=>{let[o,s]=a[Math.round(t*4)];return r(e*o,s,n+.056*t+.011*i)})}}k(t,s,r(-.026),.209,.147,0,B/2,64),k(t,c,r(.052),.163,.016,0,B/2,56);for(let e of[.108,.147])o(s,.061,e,.0013,48);for(let e=0;e<28;e++){let n=Ke*e/28;for(let e of[.123,.142])k(t,i,r(.061,e,n+1.8*e),.0033,.002,0,B/2,6)}O(N,s,[n*.808,.339,e-.126],[.048,.128,.09],.019,-.14),O(N,c,[n*.834,.339,e-.135],[.007,.089,.031],.003,-.14),o(l,.106,.205,.009),o(c,.089,.195,.012),E(t,l,64,1,(e,t)=>r(V(.03,.109,t),V(.19,.201,t),Ke*e)),k(t,c,r(.078),.081,.046,0,B/2,48);for(let e=0;e<5;e++){let a=Ke*e/5,o=(e,t)=>{let n=V(.065,.199,e),i=a+.42*e+(t-.5)*V(1.03,.55,e);return r(.094+.008*z(B*t)+.006*z(B*e),n,i)};E(t,c,7,8,o,n<0);for(let e of[0,1])E(t,s,7,1,(t,r)=>{let[i,a,s]=o(t,e);return[i-.022*r*n,a,s]});E(t,l,7,1,(e,t)=>{let[r,i,a]=o(e,.923+.067*t);return[r+.001*n,i,a]}),k(t,i,r(.102,.053,a),.014,.004,0,B/2,14),k(t,l,r(.108,.053,a),.0095,.014,0,B/2,6)}o(l,.104,.034,.0026,32),k(t,s,r(.105),.031,.009,0,B/2),k(t,l,r(.11),.018,.003,0,B/2)}}let be=.354;O(F,a,[0,.316,-.255],[1.483,.1,2.083],.03),O(F,a,[0,.539,-1.281],[1.52,.526,1.119],.041),O(F,o,[0,.83,-1.303],[1.484,.051,1.077],.015);for(let e of H){let t=e*be;O(F,a,[e*.773,.533,-.041],[.086,.503,1.558],.027),O(F,o,[e*.737,.596,-.14],[.091,.241,1.114],.031),O(F,s,[e*.684,.595,.016],[.062,.051,.416],.021),O(F,c,[e*.679,.706,.229],[.023,.022,.106],.009),O(F,o,[t,.457,-.28],[.528,.132,.569],.06),O(F,o,[t,.745,-.582],[.513,.58,.154],.071,-.184),O(F,s,[t,.756,-.51],[.33,.47,.052],.024,-.184),O(F,s,[t,.511,-.231],[.332,.049,.452],.02);for(let e of H)O(F,a,[t+e*.211,.745,-.491],[.125,.476,.171],.06,-.184),O(F,a,[t+e*.212,.515,-.242],[.111,.151,.476],.052),k(F,c,[t+e*.074,1.032,-.634],.011,.124),A(F,s,[[t+e*.155,.568,-.424],[t+e*.155,.751,-.458],[t+e*.155,.965,-.495]],.006,10);O(F,o,[t,1.11,-.649],[.308,.184,.122],.055,-.19);for(let e=0;e<7;e++)O(F,a,[t,.603+.049*e,-.451-.009*e],[.28,.005,.006]);O(F,a,[e*.64,.732,.366],[.164,.087,.052],.012);for(let t=0;t<5;t++)O(F,s,[e*.64,.704+t*.014,.338],[.142,.005,.012])}O(F,o,[0,.625,.557],[1.518,.34,.406],.062),O(F,a,[0,.773,.584],[1.472,.079,.39],.037),O(F,a,[-.331,.625,.349],[.402,.181,.024],.011),O(F,s,[-.335,.681,.333],[.106,.023,.014],.006),O(F,o,[0,.453,.011],[.258,.19,1.127],.041),O(F,a,[0,.618,.316],[.265,.35,.105],.018,-.24),O(F,s,[0,.731,.28],[.236,.07,.027],.01,-.24);for(let e=0;e<6;e++)O(F,a,[0,.701+e*.011,.257+e*.0026],[.223,.005,.007]);O(F,s,[0,.619,.251],[.22,.087,.018],.007,-.24),O(F,i,[0,.631,.24],[.154,.04,.008],.003);for(let e=0;e<12;e++)O(F,y,[-.061+.011*e,.632,.234],[.006,.007+.016*Ue(z(e)),.003]);for(let e of H)k(F,c,[e*.093,.619,.234],.012,.022,B/2);O(F,a,[0,.544,.052],[.176,.034,.164],.014),k(F,l,[0,.581,.058],.012,.116),w(F,o,new u(.042,18,12).translate(0,.643,.058)),O(F,a,[0,.553,-.326],[.202,.082,.38],.03),A(F,s,[[.098,.528,-.147],[.098,.599,-.068],[.098,.636,.018]],.016,9),O(F,a,[0,1.195,.047],[.029,.072,.042],.009),O(F,s,[0,1.148,.042],[.24,.07,.032],.014),O(F,l,[0,1.148,.024],[.224,.058,.007],.003);for(let e of H)O(F,a,[e*.359,1.213,.017],[.394,.019,.122],.009,.21);O(F,o,[be,.786,.41],[.477,.184,.231],.051),O(F,i,[be,.781,.304],[.456,.15,.04],.019),O(F,s,[be,.871,.342],[.49,.022,.178],.011);let xe=[];for(let e of[-.171,-.066,.066,.171]){let t=Ue(e)>.1?.037:.062,n=be+e;k(F,i,[n,.781,.281],t,.012,B/2),ie(F,c,[n,.781,.274],t,.0028);let r=t>.04?32:12;for(let e=0;e<=r;e++){let i=V(-2.34,2.34,e/r),a=!(e%4);O(F,e>r*.82?h:y,[n+t*.846*z(i),.781+t*.846*Ve(i),.273],[a?.0024:.0013,t*(a?.189:.09),.001],0,0,0,-i)}if(t>.04){let e=C(n,.781,.267);e.name=`gauge_`+xe.length,O(e,h,[0,.018,0],[.0026,.056,.002]),xe.push(e)}else O(F,h,[n,.793,.27],[.002,.031,.003],0,0,0,e*3);k(F,s,[n,.781,.265],.006,.006,B/2,0,12)}k(F,s,[be,.69,.217],.052,.214,B/2+.328);let L=C(be,.729,.119);L.name=`steering_wheel`,L.rotation.x=.279,ie(L,a,[0,0,0],.168,.018,0,56),O(L,o,[0,0,-.012],[.158,.086,.054],.023),O(L,c,[0,0,-.04],[.041,.019,.004],.001);for(let e of H)O(L,s,[e*.113,-.004,.006],[.117,.044,.026],.012,0,0,-e*.08),O(L,o,[e*.056,-.092,.006],[.039,.14,.024],.011,0,0,e*.244);for(let[t,r]of S){let i=typeof t==`string`?e:t,a=0;for(let[o,s]of r){let r=s.length===1?s[0]:n(s),c=new j(r,o);c.name=(i===e?t:t.name+`_`)+a++,c.castShadow=c.receiveShadow=!o.transparent,i.add(c)}}function Se(e,t,n){r.color.setHex(e),r.metalness=t,r.roughness=n}let Ce=0;function we(e,t,n,r){let i=+!r.reduced;for(let n of me)n.rotation.x+=e*.29*t.speed*i;L.rotation.z=Ge(L.rotation.z,n.turn*1.23,8,e),xe[0].rotation.z=1.76-4.02*We(t.speed/30,0,1),xe[1].rotation.z=1.11-2.4*We(t.speed/30,0,1)-t.thrust*.95,d.opacity=r.cockpit?.04:.64,h.emissiveIntensity=1.25+3.45*Math.max(0,-t.thrust),Ce=r.reduced?1:Math.min(1,Ce+e*1.76);let a=M.smoothstep(Ce,0,1);for(let e of ge)e.rotation.x=-.548*a}return{root:e,paint:Se,update:we,lamps:b,exhaust:x,seat:[-.354,.414,.31]}}var st=new P(0,-.31,.95).normalize();function ct(e){let t=e.getObjectByName(`FrontAxle`),n=e.getObjectByName(`RearAxle`),r=e.getObjectByName(`Steering`),i=new Map;e.traverse(e=>{if(!e.isMesh)return;let t=e.material;e.castShadow=e.receiveShadow=!t.transparent,t.transparent&&(t.depthWrite=!1,t.forceSinglePass=!0),t.map&&(t.map.anisotropy=4),i.set(t.name,t)});let a=i.get(`A90Paint`),o=i.get(`Window`),s=i.get(`TailLED`);i.get(`Projector`).emissiveIntensity=6.5,i.get(`HeadLED`).emissiveIntensity=3.4;let c=[],l=[];for(let e of[-1,1])c.push([.584*e,.6,1.912,0xc9e8ff,.37,1],[.71*e,.595,1.818,0xb0ceff,.25,1],[.412*e,.748,-2.1,0xff0a02,.22,-1],[.615*e,.745,-2.05,0xff0901,.29,-1]),l.push([.509*e,.267,-2.14]);let u=0;return{root:e,lamps:c,exhaust:l,seat:[.41,.4,.38],paint(e,t,n){a.color.setHex(e),a.metalness=t,a.roughness=n},update(e,i,a,c){c.reduced||(t.rotation.x+=e*.29*i.speed,n.rotation.x=t.rotation.x),u=M.damp(u,a.turn*1.3,8,e),r.quaternion.setFromAxisAngle(st,u),o.opacity=c.cockpit?.025:.613,s.emissiveIntensity=1.65+4.9*Math.max(0,-i.thrust)}}}var lt=[[`Оранжевый металлик`,0xff590e,.41,.225],[`Белый перламутр`,0xeaf0f5,.3,.25],[`Титановое серебро`,0xafbad1,.82,.205],[`Рубиновый`,0xc10816,.4,.24],[`Ультрафиолет`,7351274,.56,.21],[`Графит`,2303534,.68,.25]];function ut(e,t,n){let r=document.createElement(`canvas`);return r.width=e,r.height=t,n(r.getContext(`2d`)),new oe(r)}function dt(){let e=ut(1024,256,e=>{e.fillStyle=`#090d14`,e.fillRect(0,0,1024,256),e.strokeStyle=`#919ca7`,e.lineWidth=7,e.beginPath(),e.roundRect(12,12,1e3,232,20),e.stroke(),e.font=`italic 900 180px Arial, sans-serif`,e.fillStyle=`#f4f8ff`,e.textAlign=`center`,e.letterSpacing=`19px`,e.fillText(`SUPRA`,525,193,815);for(let t of[48,976])e.fillStyle=`#79818d`,e.beginPath(),e.arc(t,128,11,0,Math.PI*2),e.fill()});e.colorSpace=s,e.anisotropy=4;let t=new ee({map:e,roughness:.29,metalness:.21,emissive:0xffffff,emissiveMap:e,emissiveIntensity:.35}),n=new j(new c(.513,.127),t);return n.position.set(0,.62,-2.218),n.rotation.y=Math.PI,n}var ft={esta80_carbon:[null,.58,.31],esta80_black2:[2105898,.22,.33],esta80_chrome:[0xcfd5df,.97,.135],esta80_rubber:[1315605,.01,.72],esta80_plastic:[1316377,.06,.38],esta80_interior:[2303276,.05,.59],esta80_boot:[1644827,.04,.66],esta80_seats:[1579294,.06,.52],esta80_glass_dark:[856605,.28,.14],esta80_glass:[1516343,.49,.072,.66],esta80_glass_clear:[1844784,.19,.111,.117],esta80_nobumper:[2565674,.38,.47],esta80_coupe:[1381913,.33,.64],esta80_chargespeed_wheel:[0xeef0fa,.88,.208],RRpbrMatteBlack:[2170919,.11,.49],RRpbrChrome:[0xc5cacf,.91,.15],mirror:[0xc1d0e3,1,.059],sdd_leather:[2170661,.09,.64],sdd_mk4_symbols:[0xffb66a,.12,.45],"Scene_-_Root.004":[2105380,.05,.65],"tormoz1.001":[6907754,.74,.54],"1disk.001":[5591898,.72,.45],headlight_matte:[856343,.11,.34],esta80_brake:[0xb70308,.54,.18],esta80_reverse:[8324105,.46,.23],esta80_blinker_l:[9441290,.42,.24],esta80_taillight:[3474440,.35,.22],esta80_chmsl:[0xa90602,.36,.18],".002":[1579292,.49,.25],".003":[723726,.09,.69],".004":[526352,.12,.51],".026":[7699592,.86,.32]},pt={"esta80_running.002":[0xff0903,4.65],esta80_brake:[0xff1201,.41],esta80_chmsl:[0xff0002,.1],esta80_running:[0xd3edff,4],esta80_light2:[0xb8d8ff,1.9],material:[0xe7f2ff,6],sdd_mk4_symbols:[0xffb485,1],sdd_mk4_gauges:[0xffeddd,1.3],"esta80_taillight.001":[0xff2606,.9]};function mt(e){e.emissiveIntensity=0;let t=ft[e.name];if(t){let[n,r,i,a]=t;n!==null&&e.color.setHex(n),e.metalness=r,e.roughness=i,a!=null&&(e.opacity=a)}e.transparent&&(e.depthWrite=!1,e.forceSinglePass=!0),(e.name===`sdd_mk4_gauges`||e.name===`sdd_mk4_symbols`)&&(e.emissiveMap=e.map);let n=pt[e.name];n&&(e.emissive.setHex(n[0]),e.emissiveIntensity=n[1]),e.map&&(e.map.anisotropy=4),e.name===`esta80`&&(e.clearcoat=1,e.clearcoatRoughness=.089,e.ior=1.53),e.name===`esta80_chargespeed_wheel`&&(e.onBeforeCompile=e=>{e.fragmentShader=e.fragmentShader.replace(`#include <map_fragment>`,`#include <map_fragment>
 diffuseColor.rgb += vec3(.055,.061,.074);`)})}var ht=new P,gt=class{constructor(e,t=`a80`){this.id=t,this.body=new p,this.fixture=new p,this.materials=new Map,this.body.add(this.fixture),this.fixture.rotation.y=Math.PI,this.fixture.position.y=-.65,t===`a80`?(this.buildModel(e),this.fixture.add(dt()),this.seat=[-.347,.411,.275]):(this.variant=t===`a70`?ot():ct(e),this.fixture.add(this.variant.root),this.seat=this.variant.seat),this.paint(0),this.buildLights()}buildModel(e){let t=[];e.updateMatrixWorld(!0),e.traverse(e=>{e.isMesh&&t.push(e)});let n=(e,t,n)=>{let r=new p;return r.position.set(e,t,n),this.fixture.add(r),r};this.steering=n(.347,.805,.132),this.wheels=[n(0,.371,1.303),n(0,.371,-1.242)],this.tacho=n(.343,.838,.365),this.speedo=n(.223,.807,.358),this.fixture.add(e),this.body.updateMatrixWorld(!0);for(let e of t){let t=e.material;if(mt(t),this.materials.set(t.name,t),e.castShadow=!t.transparent,e.receiveShadow=!t.transparent,e.name.includes(`esta80_steer`)&&this.steering.attach(e),e.name.includes(`needle_tacho`)&&this.tacho.attach(e),e.name.includes(`needle_speedo`)&&this.speedo.attach(e),[`esta80_chargespeed_wheel`,`Scene_-_Root.004`,`1disk.001`].includes(t.name)){e.geometry.computeBoundingBox();let t=e.geometry.boundingBox.getCenter(new P);this.fixture.worldToLocal(e.localToWorld(t)),this.wheels[t.z>0?0:1].attach(e)}}}paint(e){let[,t,n,r]=lt[e];if(this.color=e,this.variant)return this.variant.paint(t,n,r);let i=this.materials.get(`esta80`);i.color.setHex(t),i.metalness=n,i.roughness=r}buildLights(){this.lights=[];let e=ut(128,128,e=>{let t=e.createRadialGradient(64,64,0,64,64,64);t.addColorStop(0,`#fff`),t.addColorStop(.16,`#ffffff9e`),t.addColorStop(.49,`#ffffff28`),t.addColorStop(1,`#ffffff00`),e.fillStyle=t,e.fillRect(0,0,128,128)}),t=(t,n,r,i,a,o)=>{let s=new g(new x({map:e,color:i,transparent:!0,blending:2,depthWrite:!1}));s.position.set(t,n,r),s.scale.set(a,a,1),this.fixture.add(s),this.lights.push({mesh:s,dir:o})};if(this.variant)for(let e of this.variant.lamps)t(...e);else for(let e of[-1,1]){for(let[n,r]of[[.273,2.127],[.375,2.11],[.479,2.091],[.577,2.057]])t(n*e,.831,-r-.048,0xff1104,.262,-1);t(.427*e,.636,2.16,0xc1deff,.48,1),t(.557*e,.63,2.137,0xa0cdff,.31,1)}let n=new ce(.012,.052,1,32,12,!0),r=new i({vertexShader:Le,fragmentShader:Re,uniforms:{t:{value:0},power:{value:0}},transparent:!0,depthWrite:!1,forceSinglePass:!0,side:2,blending:2}),a=this.variant?.exhaust??[[.558,.328,-2.18]];this.plumes=a.map(([e,i,a])=>{t(e,i,a-.03,6658815,.63,0);let o=new j(n,r);return o.rotation.x=-Math.PI/2,o.position.set(e,i,a),this.fixture.add(o),{plume:o,z:a}})}updateA80(e,t,n,r){let i=+!r.reduced;for(let n of this.wheels)n.rotation.x+=e*.29*t.speed*i;this.steering.rotation.z=M.damp(this.steering.rotation.z,n.turn*1.3,8,e),this.tacho.rotation.z=M.damp(this.tacho.rotation.z,-1.8+t.speed*.09+t.thrust*.8,8,e),this.speedo.rotation.z=-1.84+t.speed*.132,this.materials.get(`esta80_glass`).opacity=r.cockpit?.04:.66,this.materials.get(`esta80_brake`).emissiveIntensity=.29+4*Math.max(0,-t.thrust),this.materials.get(`esta80_chmsl`).emissiveIntensity=.03+4.5*Math.max(0,-t.thrust)}update(e,t,n,r,i){this.variant?this.variant.update(e,t,r,i):this.updateA80(e,t,r,i),ht.copy(n.position).sub(this.body.position).normalize().applyQuaternion(this.body.quaternion.clone().invert());for(let{mesh:e,dir:n}of this.lights){let r=n?M.smoothstep(-ht.z*n,.045,.87):t.boost;e.material.opacity=r*(n<0?.264+.19*Math.max(0,-t.thrust):.42),e.visible=!i.cockpit&&e.material.opacity>.003}let a=t.boost,o=a*(1.66+(i.reduced?0:.11*Math.sin(t.time*66)));for(let{plume:e,z:n}of this.plumes)e.scale.y=o,e.position.z=n-o*.5,e.visible=a>.015,e.material.uniforms.t.value=t.time,e.material.uniforms.power.value=a}},_t=`uniform float heat;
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
#include <opaque_fragment>`)}}function Ct(e,t,n,r){let a=new j(e,new i({uniforms:r,vertexShader:t,fragmentShader:n,side:2,transparent:!0,forceSinglePass:!0,depthWrite:!1,blending:2}));return a.frustumCulled=!1,a.renderOrder=4,a}function wt(e){let t=new c(2,2),n=new d().copy(t),r=new Float32Array(4*e);for(let e=0;e<r.length;e++)r[e]=Math.random();return n.setAttribute(`seed`,new w(r,4)),n.instanceCount=e,t.dispose(),n}var Tt=[[`hood_`,[0,.78,1.4],[-.53,2.4,-2.6],[4.1,.3,1.8],0],[`bumper_F_`,[0,.42,1.94],[.26,-2.6,-1.9],[-2.3,1.1,.5],.03],[`fender_R_`,[-.82,.52,1.3],[-2.9,.31,-1.8],[.1,-3,2.4],.08],[`fender_L_`,[.82,.52,1.3],[2.1,.4,-1.65],[-.8,4,-.41],.12],[`wing_`,[0,1.1,-1.93],[.38,1.6,-3.2],[3.3,-.67,.85],.29],[`bumper_R_`,[0,.48,-1.98],[-.5,-1.5,-2.6],[.53,1.8,1.6],.42]],Et=class{constructor(e,t){this.vehicle=e,this.uniforms={worldToHull:{value:new O},heat:{value:0},elapsed:{value:0},breakup:{value:0}};let n=new Set,r=[];e.fixture.traverse(e=>{e.isMesh&&e.material.isMeshStandardMaterial&&(n.add(e.material),r.push(e))});for(let e of n)St(e,this.uniforms);this.parts=Tt.map(([t,n,i,a,o])=>{let s=new p,c=new P(...n);s.position.copy(c),e.fixture.add(s);for(let e of r)(e.name.startsWith(`esta80_`+t)||e.name.startsWith(t))&&s.attach(e);return{group:s,start:c,speed:new P(...i),spin:a,delay:o}});let i=Ct(new c(1,1,80,100),_t,vt,this.uniforms),a=Ct(wt(t?480:1100),yt,bt,this.uniforms);this.effects=new p,this.effects.add(i,a),this.effects.visible=!1,e.body.add(this.effects)}update(e,t){let{burnTime:n,heat:r,breakup:i,entering:a}=e;if(!a&&!this.effects.visible)return;let{body:o,fixture:s,lights:c}=this.vehicle;if(this.effects.visible=a,this.uniforms.heat.value=r,this.uniforms.elapsed.value=n,this.uniforms.breakup.value=i,o.updateMatrix(),this.uniforms.worldToHull.value.copy(o.matrix).invert(),s.visible=i<1,i>0)for(let e of c)e.mesh.visible=!1;for(let{group:e,start:r,speed:i,spin:a,delay:o}of this.parts){let s=Math.max(0,n-_e-o)*(t?.3:1);e.position.copy(r).addScaledVector(i,s),e.rotation.set(s*a[0],s*a[1],s*a[2])}}},Dt=class{constructor(e,t,n,i,a,o=new r){this.scene=e,this.rig=t,this.flight=n,this.small=i,this.loader=o,this.current=this.prepare(a,`a80`),this.cars=new Map([[`a80`,this.current]]),this.request=0,e.add(this.current.vehicle.body),t.seat.fromArray(this.current.vehicle.seat)}prepare(e,t){let n=new gt(e,t);return{vehicle:n,entry:new Et(n,this.small)}}async select(e){let t=++this.request;if(this.flight.entering)return!1;if(!this.cars.has(e)){let t=e===`a90`?this.loader.loadAsync(`./public/supra-a90.glb`).then(t=>this.prepare(t.scene,e)):this.prepare(null,e);this.cars.set(e,t)}let n=this.cars.get(e),r;try{r=await n}catch(r){if(n===this.cars.get(e)&&this.cars.delete(e),t!==this.request)return!1;throw r}if(t!==this.request||this.flight.entering)return!1;let i=this.current.vehicle;return r.vehicle===i||(r.vehicle.paint(i.color),this.scene.remove(i.body),this.scene.add(r.vehicle.body),this.rig.seat.fromArray(r.vehicle.seat),this.current=r),!0}},Ot=new le(-1,1,1,-1,0,1),kt=new class extends D{constructor(){super(),this.setAttribute(`position`,new re([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute(`uv`,new re([0,2,0,0,2,0],2))}},At=class{constructor(e){this._mesh=new j(kt,e)}dispose(){this._mesh.geometry.dispose()}render(e){e.render(this._mesh,Ot)}get material(){return this._mesh.material}set material(e){this._mesh.material=e}},jt=`varying vec2 vUv;
void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 1., 1.);
}
`,Mt=`#ifndef FRACTURE
varying vec2 vUv;
#endif
uniform float splitTime, splitSeed;
uniform sampler2D daylight, cityLights, terrain, clouds, oceans, milkyWay, lunar;
uniform mat3 skyBasis, earthBasis, celestialBasis;
uniform vec2 extent;
uniform vec3 sun, moon;
uniform float heightKm, clockTime, cloudPhase;
uniform bool probe, fineDetail;
uniform sampler2D regionDay, regionNight;
uniform vec2 regionSW, regionMix;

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

// Thin cloud filaments and low cumulus occupy different shells. The same
// coordinates are projected along the light direction onto the surface.
vec2 shellUv(vec3 ray, float h, float inner, float km) {
    float r = 1.+km/EARTH;
    float t = -h*ray.y - sqrt(max(0.,inner+(r-1.)*(r+1.)));
    return sphereUv(earthBasis*((vec3(0.,h,0.)+ray*t)/r));
}
float cloudBank(vec2 st) {
    float c = texture2D(clouds,st,-.32).r;
    float billow = texture2D(clouds,st*vec2(9.,7.)+vec2(.34,-.12)).r;
    float wisps = texture2D(clouds,st.yx*vec2(19.,41.)).r;
    c += c*(1.-c)*((billow-.32)*1.05+(wisps-.32)*.73);
    return smoothstep(.058,.9,c);
}

// Individual pools of amber light sit inside the satellite radiance mask.
// Integrate the subpixel street pattern back into the mean at the horizon.
vec3 cities(vec3 rgb, vec2 uv, float regional, float water) {
    float power = max(0.,rgb.r-.42*rgb.b-.003);
    float radiance = max(0.,power-.003);
    vec2 km = (uv-.5)*vec2(40030.,20015.);
    vec2 tile = mat2(.887,.462,-.462,.887)*km*.38;
    float footprint = max(length(dFdx(tile)),length(dFdy(tile)));
    float nearby = 1.-smoothstep(.18,.85,footprint);
    vec2 block = tile + .23*sin(tile.yx*.9) + .37*sin(tile.yx*.23);
    float points = pinlights(block,.82);
    vec2 street = abs(fract(block)-.5);
    float road = 1.-smoothstep(.016,.09+.19*min(footprint,1.),min(street.x,street.y));
    float network = .32 + .48*hash(floor(block)) + road*.89 + 10.*points;
    float intensity = mix(1.,network,nearby);
    vec3 tint = mix(vec3(1.,.32,.065),vec3(1.,.73,.41),smoothstep(.048,.65,power));
    // The VIIRS composite already resolves bright coastal cities.
    float coast = mix(1.-.91*water,1.,regional);
    return tint * intensity * coast * (radiance*2.34+.067*sqrt(radiance));
}

vec3 planetAt(vec3 n, vec3 ray, float h, float inner, float sunAngle) {
    vec3 local = earthBasis*n;
    vec2 uv = sphereUv(local);
    float face = clamp(-dot(ray,n),0.,1.);
    float horizon = pow(1.-face,4.);
    vec3 light = normalize(sun + vec3(.0,.315,.0));
    float noon = dot(n,light);
    float day = smoothstep(-.095,.13,noon);

    // The local maps fade into the globe over a narrow border on each side.
    vec2 detailUV = ((uv-.5)*vec2(360.,180.)-regionSW)/vec2(32.,24.);
    vec2 edge = min(detailUV,1.-detailUV);
    vec2 weight = regionMix*smoothstep(.0,.083,min(edge.x,edge.y));
    vec3 land = texture2D(daylight,uv,-.28).rgb;
    float water = texture2D(oceans,uv,-.36).r;
    vec3 city = texture2D(cityLights,uv,-.42).rgb;
    if (regionMix.x > 0.) {
        vec3 rgb = texture2D(regionDay,detailUV,-.32).rgb;
        float coast = max(rgb.g,rgb.r)-rgb.b*.44;
        float solid = smoothstep(.0008,.007,coast);
        water = mix(water,1.-solid,weight.x);
        // Blue Marble's shaded relief has much darker open water and forests.
        vec3 terrainColor = rgb*vec3(1.22,1.32,1.14)+vec3(.005,.009,.006);
        land = mix(land,terrainColor,weight.x*solid);
    }
    if (regionMix.y > 0.) city = mix(city,texture2D(regionNight,detailUV,-.4).rgb,weight.y);
    water *= 1.-smoothstep(.46,.82,min(land.r,land.g));
    vec3 east = normalize(vec3(local.z,0.,-local.x)+vec3(1.e-7,0.,0.));
    vec2 slope = (texture2D(terrain,uv).xy - 128./255.)*2.;
    vec3 rocky = normalize(local+3.5*(slope.x*east + slope.y*cross(local,east)));
    float incidence = clamp(dot(rocky,earthBasis*light),.0,1.);

    // Narrow shelves trace the shore. Long wave fronts break up the sun path.
    float deep = texture2D(oceans,uv,2.9).r;
    float shelf = smoothstep(.01,.75,1.-deep);
    vec2 swellUV = uv*vec2(12.,9.);
    float swell = texture2D(clouds,swellUV).r;
    float capillary = texture2D(clouds,uv.yx*vec2(49.,130.)+swell*.006).r;
    vec3 sea = mix(vec3(.003,.021,.084),vec3(.009,.168,.218),shelf);
    sea *= .82+.30*swell+.12*capillary;
    float glimmer = clamp(dot(reflect(ray,n),light),0.,1.);
    float glint = pow(glimmer,73.)*(.13+.31*swell)
        + pow(glimmer,480.)*(.24+.65*capillary+1.15*swell);
    vec3 albedo = mix(land*vec3(.82,.94,1.),sea,water);
    float brightness = .235+1.15*sqrt(mix(incidence,max(noon,0.),water));
    vec3 surface = albedo*brightness + solar*glint*water*(.6+.6*horizon);

    vec2 drift = vec2(cloudPhase+clockTime*.000004,0.);
    vec2 cuv = (splitTime >= 0. ? uv : shellUv(ray,h,inner,4.4))+drift;
    float density = cloudBank(cuv);
    vec3 sunLocal = earthBasis*light;
    vec2 offset = vec2(dot(sunLocal,east)/max(.14,length(local.xz)),
        2.*dot(sunLocal,cross(local,east)))/PI2;
    // The slant of the solar ray controls both the shadow offset and the
    // distance between a sunlit rim and the blue side of a cloud tower.
    vec2 lightStep = offset*(6./EARTH);
    vec2 shadowUV = uv+drift+lightStep/max(noon,.13);
    float shadow = cloudBank(shadowUV);
    float front = cloudBank(cuv+lightStep);
    float relief = density-front;
    float high = 0.;
    if (fineDetail && !probe && splitTime < 0.) {
        vec2 cirrusUV = shellUv(ray,h,inner,11.)+drift+vec2(clockTime*.000002,0.);
        float veil = texture2D(clouds,cirrusUV).r;
        float strands = texture2D(clouds,cirrusUV*vec2(12.,35.)+.012*veil).r;
        high = smoothstep(.19,.83,veil)*(.09+.31*strands);
        float crests = density-cloudBank(cuv+lightStep*.28);
        relief += .72*crests;
    }
    vec3 scattered = vec3(.16,.31,.60);
    vec3 cloudColor = mix(scattered,vec3(1.,.995,.978),sqrt(clamp(noon+.06,.0,1.)));
    cloudColor *= clamp(.71+.49*density+.53*relief,.35,1.57);
    cloudColor *= mix(vec3(1.82,.61,.29),vec3(1.),smoothstep(-.02,.26,noon));
    surface *= 1.-.61*shadow;
    surface = mix(surface,cloudColor,density*.978);
    surface = mix(surface,vec3(.84,.92,1.05)*(.58+.5*day),high);
    vec3 lights = cities(city,uv,weight.y,water);
    vec3 dark = albedo*vec3(.018,.048,.10) + (density+.7*high)*vec3(.005,.011,.024);
    dark += lights*(1.-.69*density)*(1.-high*.52);
    surface = mix(dark,surface,day);
    // Scattering near the limb is stronger in blue. Keep mid-distance
    // terrain and the thinner haze above the night side distinct.
    float haze = exp(-face*6.8);
    vec3 air = mix(vec3(.024,.19,.61),vec3(.48,.82,1.21),horizon);
    float dusk = exp(-abs(noon+.015)*15.);
    air = mix(air,vec3(1.22,.32,.11),dusk);
    surface = mix(surface,air*(.044+.98*day+.61*dusk),.85*haze);
    surface += vec3(.25,.60,1.)*horizon*(.02+.19*day);
    surface += solar * exp(-sunAngle*5.4)*(.17+.47*horizon)*day;
    return surface;
}

vec3 planet(vec3 ray, float h, float inner, float sunAngle) {
    vec3 p = vec3(0.,h,0.) + ray * (-h*ray.y - sqrt(max(0.,inner)));
    vec3 n = normalize(p);
    return planetAt(n,ray,h,inner,sunAngle);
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

#ifdef FRACTURE
varying vec3 vSource, vPoint, vSide;
varying float vCrust, vEdge;
void main() {
    float h = 1.+heightKm/EARTH;
    vec3 ray = normalize(vPoint-vec3(0.,h,0.));
    float depth = length(vSource);
    vec3 original = vSource/max(.00001,depth);
    float t = splitTime;
    float blast = max(0.,t-1.7);
    float wave = acos(clamp(original.y,-1.,1.));
    vec2 st = vSource.xz+vSource.y*vec2(.42,.17)+vec2(.017,.021)*splitSeed;
    float veins = texture2D(clouds,st*.34).r;
    float rock = texture2D(clouds,st*1.89+.08*veins).r;
    float noise = .68*veins+.32*rock;
    float arrival = .71*wave+.21*noise+.065*sin(dot(st,vec2(16.,21.)));
    float spread = smoothstep(arrival-.1,arrival+.16,t);
    float cooling = exp(-blast*.56);
    float flash = exp(-abs(t-1.78)*7.);
    vec3 lava = vec3(1.,.118,.009)+vec3(.0,.38,.055)*pow(noise,2.);
    vec3 color;
    if (vCrust > .5) {
        vec3 n = normalize(original);
        vec3 surf = planetAt(n,ray,h,0.,distance(ray,sun));
        float separation = smoothstep(1.68,3.9,t);
        surf *= mix(1.,.28+.6*max(dot(normalize(vSide),sun),0.),separation);
        float px = max(.001,fwidth(vEdge));
        float width = (.0014+.006*noise+.008*flash)*smoothstep(0.,1.3,t);
        float hot = 1.-smoothstep(width,width+px,vEdge);
        float halo = exp(-vEdge*(47.-23.*noise));
        float rim = exp(-abs(t-arrival)*7.);
        color = surf + lava*spread*cooling*(hot*(3.8+7.*flash)+halo*(.4+.95*noise));
        color += vec3(.48,.82,1.)*rim*1.9;
        color += vec3(1.,.38,.09)*flash*(.22+1.4*halo);
        color += vec3(.35,.85,1.)*6.*exp(-wave*12.)*(1.-smoothstep(.7,1.95,t));
    } else {
        // Freshly exposed rock cools from the outer rim toward the mantle.
        float a = max(.0,1.-depth);
        float plume = smoothstep(.37,.94,noise+.45*a-.043*blast);
        float crustLight = .12+.4*abs(dot(normalize(vSide),sun));
        color = vec3(.18,.079,.054)*crustLight*(.4+rock);
        color += lava * (plume*2.7+.09+1.5*a+flash*2.7)*cooling;
        color += vec3(1.,.49,.11)*smoothstep(.52,.98,a)*cooling*5.;
    }
    gl_FragColor=vec4(color,1.);
}
#else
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
    if (splitTime >= 0.) {
        // The solid planet is now rendered by the individual moving cells.
        // The outward pressure front and hot interior sit behind those cells.
        float t = max(0.,splitTime-1.7);
        float r = length(ray.xz)*h;
        float fire = exp(-abs(t-.18)*3.)*smoothstep(1.3,1.86,splitTime);
        float front = abs(r-(.47+t*1.82));
        vec3 corona = vec3(.11,.46,1.2)*exp(-abs(r-1.)*112.)*exp(-t*5.);
        corona += vec3(1.,.26,.075)*fire*exp(-front*7.)*3.;
        corona += vec3(1.,.63,.35)*smoothstep(.05,.38,t)*exp(-t*1.4-front*59.)*4.8;
        float hot = smoothstep(1.3,1.82,splitTime)*exp(-t*.77);
        corona += vec3(1.,.245,.042)*hot*(2.3*exp(-1.9*r)+5.*exp(-8.*r));
        gl_FragColor = vec4(space(ray,sunAngle)+corona,1.);
        return;
    }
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
#endif
`,Nt=[{start:[29.5,134],west:118,south:24,drift:298/360,day:`japan.jpg`},{start:[35,13],west:-3,south:28,drift:.37,day:`italy.jpg`,night:`italy-night.jpg`},{start:[39,-74],west:-90,south:30,drift:0,night:`usa-night.jpg`}],Pt=class{constructor(e,t=new a){this.loader=t,this.small=e,this.generation=0,this.uniforms={regionSW:{value:new k},regionMix:{value:new k},regionDay:{value:null},regionNight:{value:null}}}choose(e){let t=++this.generation,n=this.uniforms;return n.regionSW.value.set(e.west,e.south),n.regionMix.value.set(0,0),Promise.all([n.regionDay,n.regionNight].map(async(n,r)=>{n.value?.dispose(),n.value=null;let i=r?e.night:e.day;if(!i)return;let a;try{if(a=await this.loader.loadAsync(`./public/earth/`+i),t!==this.generation)return a.dispose();if(this.small&&a.image.width>2048){let e=document.createElement(`canvas`);e.width=2048,e.height=1536,e.getContext(`2d`).drawImage(a.image,0,0,e.width,e.height),a.image=e}a.colorSpace=s,a.anisotropy=this.small?2:8,n.value=a}catch(e){a?.dispose(),console.warn(`Недоступна региональная карта`,i,e)}}))}update(e){let{regionDay:t,regionNight:n,regionMix:r}=this.uniforms;t.value&&(r.value.x=Math.min(1,r.value.x+e*2)),n.value&&(r.value.y=Math.min(1,r.value.y+e*2))}},{degToRad:Ft}=M,It=new P(0,1,0),Lt=new P,Rt=new P,zt=new P,Bt=new P,Vt=new O,Ht=new _,Y=e=>({value:e}),Ut={daylight:[`day.jpg`,`day-4k.webp`,!0],cityLights:[`night.jpg`,null,!0],terrain:[`normal.webp`],clouds:[`clouds.webp`,`clouds-4k.webp`],oceans:[`water.webp`],milkyWay:[`stars.jpg`,`stars-4k.jpg`,!0],lunar:[`moon.jpg`,null,!0]};async function Wt(e,t){let n=new a,r={};return await Promise.all(Object.entries(Ut).map(async([i,[a,o,c]])=>{let l=await n.loadAsync(`./public/earth/`+(e&&o||a));c&&(l.colorSpace=s),l.wrapS=ue,(i===`clouds`||i===`milkyWay`)&&(l.wrapT=ue),[`daylight`,`clouds`,`cityLights`,`terrain`,`oceans`].includes(i)&&(l.anisotropy=e?2:8),r[i]=Y(l),t()})),r}function Gt(e,t){let n=Ft(t),r=Ft(e),i=new P(Math.cos(n),0,-Math.sin(n)),a=new P(Math.sin(n)*Math.cos(r),Math.sin(r),Math.cos(n)*Math.cos(r)),o=i.clone().cross(a);return new _().setFromRotationMatrix(Vt.makeBasis(i,a,o)).multiply(Ht.setFromAxisAngle(It,-.94))}var Kt=class{constructor(e,t,n,r,a=!1){this.regions=new Pt(a),this.uniforms={...this.regions.uniforms,fineDetail:Y(!a),splitTime:Y(-1),splitSeed:Y(0),...n,skyBasis:Y(new se),earthBasis:Y(new se),celestialBasis:Y(new se),extent:Y(new k),sun:Y(new P),moon:Y(new P),heightKm:Y(420),clockTime:Y(0),cloudPhase:Y(0),probe:Y(!1)},this.mat=new i({vertexShader:jt,fragmentShader:Mt,uniforms:this.uniforms,depthTest:!1,depthWrite:!1}),this.dome=new j(new c(2,2),this.mat),this.dome.frustumCulled=!1,this.dome.renderOrder=-1e3,e.add(this.dome),this.key=new S(0xffe6c5,4),this.key.castShadow=!0,Object.assign(this.key.shadow.camera,{left:-2.6,right:2.6,top:2.6,bottom:-2.6,near:2,far:16}),this.key.shadow.camera.updateProjectionMatrix(),this.key.shadow.mapSize.setScalar(2048),this.key.shadow.bias=-12e-5,this.key.shadow.normalBias=.003,this.key.shadow.radius=2,this.fill=new S(0xffeee3,1.9),this.fill.position.set(.65,.94,.77),this.rim=new S(0x9dcaff,2.2),this.rim.position.set(.6,.31,-.85),this.ambient=new b(0xdeecff,6916794,.5),e.add(this.key,this.fill,this.rim,this.ambient),this.scene=e,this.renderer=t,this.hdr=r,this.choose(0)}bakeReflection(e){if(!this.hdr){this.ambient.intensity=1.25;return}let n=new E(1024,512,{type:h,depthBuffer:!1,minFilter:F}),r=new At(this.mat);this.uniforms.probe.value=!0,e.setRenderTarget(n),r.render(e),e.setRenderTarget(null);let i=new t(e);this.environment=i.fromEquirectangular(n.texture,this.environment),this.scene.environment=this.environment.texture,this.uniforms.probe.value=!1,n.dispose(),i.dispose()}choose(e){this.location=e;let t=Nt[e];this.regions.choose(t),this.uniforms.cloudPhase.value=t.drift,this.uniforms.heightKm.value=420,this.uniforms.clockTime.value=0,this.frame=Gt(...t.start),this.solar=new P(-.998,[-.025,-.32,-1.72][e],[-.048,-.15,.54][e]).normalize(),this.lunar=new P(-.363,-.095,-.927).normalize(),this.uniforms.sun.value.copy(this.solar),this.uniforms.earthBasis.value.setFromMatrix4(Vt.makeRotationFromQuaternion(this.frame)),this.bakeReflection(this.renderer)}update(e,t,n,r=0){this.regions.update(r);let i=this.uniforms,a=Ht.copy(e.worldRotation).invert();i.celestialBasis.value.setFromMatrix4(Vt.makeRotationFromQuaternion(a).premultiply(qt.makeRotationY(2.28))),i.earthBasis.value.setFromMatrix4(Vt.makeRotationFromQuaternion(a.premultiply(this.frame))),Lt.copy(It).applyQuaternion(a),Rt.set(-Math.sin(e.yaw),0,-Math.cos(e.yaw)).applyQuaternion(a),zt.crossVectors(It,Lt).normalize(),Bt.crossVectors(Lt,zt),this.bearing=(M.radToDeg(Math.atan2(Rt.dot(zt),Rt.dot(Bt)))+360)%360,i.skyBasis.value.setFromMatrix4(Vt.makeRotationFromQuaternion(t.sky)),n<1?(this.location===0&&this.solar.set(-.916,-.034,-.402).normalize(),this.lunar.set(-.628,.085,-.774).normalize()):(this.location===0&&this.solar.set(-.998,-.025,-.048).normalize(),this.lunar.set(-.363,-.095,-.927).normalize()),i.sun.value.copy(this.solar).applyQuaternion(e.worldRotation),i.moon.value.copy(this.lunar).applyQuaternion(e.worldRotation),i.heightKm.value=e.altitude,i.clockTime.value=e.time;let o=t.cockpit?Math.tan(Ft(t.camera.fov/2)):Math.min(.92,.61+Math.max(0,1.4-n)*.27)+e.boost*.075;i.extent.value.set(o*n,o);let s=M.smoothstep(i.sun.value.y,-.75,-.05);this.key.position.copy(i.sun.value).addScaledVector(It,.41).normalize().multiplyScalar(9),this.key.intensity=4.9*s,this.fill.intensity=1.05+.98*s,this.rim.intensity=2.4-.85*s,this.rim.color.setHex(0x9dcaff),this.scene.environmentIntensity=.64+.37*s}},qt=new O,Jt=`varying vec2 vUv;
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
`,Yt=`varying vec2 vUv;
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
`;function Xt(e,t){let n={};for(let[e,r]of Object.entries(t))n[e]={value:r};return new i({vertexShader:jt,fragmentShader:e,uniforms:n,depthWrite:!1,depthTest:!1})}var Zt=class{constructor(e,t){this.renderer=e,this.hdr=e.extensions.has(`EXT_color_buffer_float`);let n=this.hdr?h:m,r=e.getContext(),i=r.getInternalformatParameter(r.RENDERBUFFER,this.hdr?r.RGBA16F:r.RGBA8,r.SAMPLES),a=(t?0:Array.from(i||[]).find(e=>e<=4))||0;this.scene=new E(1,1,{type:n,samples:a}),this.bloom=Array.from({length:4},()=>new E(1,1,{type:n,depthBuffer:!1})),this.down=Xt(Jt,{src:null,pixel:new k,threshold:!0}),this.finish=Xt(Yt,{picture:this.scene.texture,hdr:this.hdr,boost:0,blackout:0,heat:0,halo1:this.bloom[0].texture,halo2:this.bloom[1].texture,halo3:this.bloom[2].texture,halo4:this.bloom[3].texture}),this.quad=new At(this.finish)}entry(e,t){let{heat:n,blackout:r}=this.finish.uniforms;n.value=e.heat*(1-e.breakup),r.value=e.entering?M.smoothstep(e.burnTime,6.03,6.94):Math.max(0,r.value-1.8*t)}resize(e,t,n){this.renderer.setPixelRatio(n),this.renderer.setSize(e,t,!1),this.scene.setSize(Math.floor(e*n),Math.floor(t*n));let r=2;for(let i of this.bloom)i.setSize(Math.max(1,Math.floor(e*n/r)),Math.max(1,Math.floor(t*n/r))),r*=2}draw(e,t,n,r=null){let i=this.renderer;if(i.setRenderTarget(this.scene),r){i.render(r,t),i.clearDepth(),i.autoClear=!1;try{i.render(e,t)}finally{i.autoClear=!0}}else i.render(e,t);if(this.hdr){let e=this.scene;this.quad.material=this.down;for(let t of this.bloom)this.down.uniforms.pixel.value.set(1/e.width,1/e.height),this.down.uniforms.src.value=e.texture,this.down.uniforms.threshold.value=e===this.scene,i.setRenderTarget(t),this.quad.render(i),e=t}this.finish.uniforms.boost.value=n,this.quad.material=this.finish,i.setRenderTarget(null),this.quad.render(i)}},Qt=Math.PI*2,$t=[`N`,`NE`,`E`,`SE`,`S`,`SW`,`W`,`NW`];function en(e,t,n,r,i,a,o){e.strokeStyle=a,e.lineWidth=o,e.beginPath(),e.moveTo(t,n),e.lineTo(r,i),e.stroke()}function tn(e,t){let{width:n,height:r}=e.canvas;e.clearRect(0,0,n,r),e.textAlign=`center`;let i=Math.floor(t/5);for(let a=i-16;a<=i+16;a++){let i=n/2+(5*a-t)*n/146,o=(a*5%360+360)%360,s=o%15==0,c=o%45==0;en(e,i,r*.78,i,r*(c?.52:s?.59:.68),s?`#ffffffea`:`#ffffff99`,s?3.4:2.2),s&&(e.fillStyle=c?`#fff`:`#d4dfefce`,e.font=c?`bold 32px "Space Grotesk", sans-serif`:`500 25px "IBM Plex Mono", monospace`,e.fillText(c?$t[o/45]:String(o),i,r*.37))}}function nn(e,t,n){e.clearRect(0,0,300,300),e.save(),e.translate(150,150);let r=`#ff873f`;e.strokeStyle=`#ffffff55`,e.lineWidth=2,e.beginPath(),e.arc(0,0,126,0,Qt),e.stroke(),e.save(),e.rotate(t);for(let t=0;t<60;t++)en(e,0,-125,0,t%5==0?-108:-117,t%5==0?`#f2f7ff`:`#ffffff85`,t%5==0?3.4:2),e.rotate(Qt/60);e.beginPath(),e.arc(0,0,99,0,Qt),e.clip();let i=n*147,a=e.createLinearGradient(0,-85,0,92);a.addColorStop(0,`#73b7ff52`),a.addColorStop(.49,`#9ecbff48`),a.addColorStop(.5,`#0109164f`),a.addColorStop(1,`#04152a6b`),e.translate(0,i),e.fillStyle=a,e.fillRect(-100,-400,200,800),en(e,-99,0,99,0,`#ecf6ffdb`,3);for(let t=-12;t<=12;t++){if(!t)continue;let n=t%2==0?32:18;en(e,-n,t*25.65,n,t*25.65,`#ffffffa3`,2)}e.restore(),e.fillStyle=r,e.beginPath(),e.moveTo(-11,-142),e.lineTo(11,-142),e.lineTo(0,-121),e.fill(),e.beginPath(),e.arc(0,0,6.5,0,Qt),e.fill(),e.lineCap=`round`;for(let t of[-1,1])en(e,19*t,12,32*t,0,r,7),en(e,32*t,0,65*t,0,r,7);e.restore()}var rn=class{constructor(){this.compass=document.querySelector(`#tape`).getContext(`2d`),this.attitude=document.querySelector(`#attitude`).getContext(`2d`),this.speed=document.querySelector(`#speed`),this.alt=document.querySelector(`#alt`);let e=document.querySelector(`#tach`);this.ticks=Array.from({length:33},()=>e.appendChild(document.createElement(`i`))),this.last=``,document.fonts.ready.then(()=>this.last=``)}update(e,t){let n=e.speed.toFixed(2),r=String(Math.round(e.altitude));this.speed.textContent!==n&&(this.speed.textContent=n),this.alt.textContent!==r&&(this.alt.textContent=r);let i=Math.round(Math.min(e.speed,16)*1.5+Math.max(e.speed-16,0)*9/14);this.level!==i&&(this.ticks.forEach((e,t)=>{e.className=t>=i?``:t>=24||t>=i-2?`hot`:`lit`}),this.level=i);let a=[t.toFixed(1),e.roll.toFixed(3),e.pitch.toFixed(3)].join(`/`);this.last!==a&&(tn(this.compass,t),nn(this.attitude,e.roll,e.pitch),this.last=a)}},an=new Set([`KeyW`,`KeyS`,`KeyA`,`KeyD`,`KeyQ`,`KeyE`,`ArrowUp`,`ArrowDown`,`ArrowLeft`,`ArrowRight`,`Space`,`ShiftLeft`,`ShiftRight`]),on=e=>Math.max(-1,Math.min(1,e)),sn=e=>Math.sign(e)*Math.max(0,Math.abs(e)-.13)/.87;function cn(e){if(!e||e.mapping!==`standard`||!e.connected)return null;let t=t=>e.buttons[t]?.value||0,n=t=>sn(e.axes[t]||0);return{turn:n(0),pitch:-n(1),roll:t(5)-t(4),throttle:t(7)-t(6),boost:t(0)>.5,stabilize:t(1)>.5,lookX:n(2),lookY:n(3),camera:t(2)>.5,pause:t(9)>.5}}var ln=class{constructor({surface:e,rig:t,action:n,active:r}){this.rig=t,this.action=n,this.active=r,this.padIndex=null,this.pad=null,window.addEventListener(`gamepadconnected`,({gamepad:e})=>{e.mapping===`standard`&&(this.padIndex=e.index)}),window.addEventListener(`gamepaddisconnected`,({gamepad:e})=>{this.padIndex===e.index&&(this.padIndex=this.pad=null)}),this.keys=new Set,this.fingers=new Map,this.stick={x:0,y:0},this.indicators=document.querySelectorAll(`[data-key], [data-hold]`);let i=new Map,a=document.querySelector(`#stick`),o=()=>{this.keys.clear(),i.clear(),this.fingers.clear(),this.stickPointer!=null&&a.hasPointerCapture(this.stickPointer)&&a.releasePointerCapture(this.stickPointer),this.waitForNeutral=!!this.pad,this.stick={x:0,y:0},a.firstElementChild.style.transform=``,this.display()};this.clear=o,window.addEventListener(`blur`,o),window.addEventListener(`keydown`,e=>{if(!(e.ctrlKey||e.metaKey||e.altKey)){if(!r())e.code!==`KeyP`&&e.code!==`Escape`||e.repeat||(e.preventDefault(),n(`resume`));else if(an.has(e.code)){if(e.code===`Space`&&e.target.matches(`button:focus-visible`)||(e.preventDefault(),e.repeat&&!this.keys.has(e.code)))return;this.keys.add(e.code),this.display()}else e.repeat||n(e.code)}}),window.addEventListener(`keyup`,e=>{this.keys.delete(e.code),this.display()}),window.addEventListener(`pointerup`,()=>{document.activeElement instanceof HTMLButtonElement&&document.activeElement.blur()}),e.addEventListener(`contextmenu`,e=>e.preventDefault()),e.addEventListener(`pointerdown`,t=>{r()&&(e.setPointerCapture(t.pointerId),i.set(t.pointerId,t))}),e.addEventListener(`pointermove`,e=>{let n=i.get(e.pointerId);if(n){if(i.size===1)t.drag(e.clientX-n.clientX,e.clientY-n.clientY);else{let r=Array.from(i.values()).find(t=>t.pointerId!==e.pointerId),a=e=>Math.hypot(e.clientX-r.clientX,e.clientY-r.clientY);t.dolly((a(n)-a(e))*3.6)}i.set(e.pointerId,e)}}),e.addEventListener(`lostpointercapture`,e=>i.delete(e.pointerId)),e.addEventListener(`wheel`,e=>{r()&&(e.preventDefault(),t.dolly(e.deltaY*(e.deltaMode?16:1)))},{passive:!1}),e.addEventListener(`dblclick`,()=>t.select(t.index));for(let e of document.querySelectorAll(`[data-hold]`))e.addEventListener(`pointerdown`,t=>{e.setPointerCapture(t.pointerId),this.fingers.set(t.pointerId,e.dataset.hold),this.display()}),e.addEventListener(`lostpointercapture`,e=>{this.fingers.delete(e.pointerId),this.display()});let s=e=>{if(!a.hasPointerCapture(e.pointerId))return;let t=a.getBoundingClientRect(),n=t.width*.35,r=(e.clientX-t.left-t.width/2)/n,i=(t.top+t.height/2-e.clientY)/n,o=Math.max(1,Math.hypot(r,i));this.stick={x:r/o,y:i/o},a.firstElementChild.style.transform=`translate(`+n*this.stick.x+`px,`+-n*this.stick.y+`px)`};a.addEventListener(`pointerdown`,e=>{this.stickPointer=e.pointerId,a.setPointerCapture(e.pointerId),s(e)}),a.addEventListener(`pointermove`,s),a.addEventListener(`lostpointercapture`,()=>{this.stickPointer=null,this.stick={x:0,y:0},a.firstElementChild.style.transform=``})}held(e){if(this.keys.has(e))return!0;for(let t of this.fingers.values())if(t===e)return!0;return!1}display(){for(let e of this.indicators){let t=e.dataset.hold||e.dataset.key;e.classList.toggle(`pressed`,this.held(t)||t===`ShiftLeft`&&this.held(`ShiftRight`))}}pollPad(e){if(this.padIndex===null)return;let t=this.pad;this.pad=cn(navigator.getGamepads()[this.padIndex]),this.pad&&(this.pad.pause&&!t?.pause&&this.action(this.active()?`KeyP`:`resume`),this.active()&&(this.pad.camera&&!t?.camera&&this.action(`KeyC`),this.rig.drag(-this.pad.lookX*e*390,this.pad.lookY*e*340)))}read(){let e=e=>this.held(e);!this.waitForNeutral||this.pad&&(this.pad.pitch||this.pad.turn||this.pad.roll||this.pad.throttle||this.pad.boost||this.pad.stabilize)||(this.waitForNeutral=!1);let t=this.waitForNeutral?{}:this.pad||{};return{turn:on((e(`KeyD`)||e(`ArrowRight`))-(e(`KeyA`)||e(`ArrowLeft`))+this.stick.x+(t.turn||0)),pitch:on(e(`ArrowUp`)-e(`ArrowDown`)+this.stick.y+(t.pitch||0)),roll:on(e(`KeyE`)-e(`KeyQ`)+(t.roll||0)),throttle:on(e(`KeyW`)-e(`KeyS`)+(t.throttle||0)),boost:e(`ShiftLeft`)||e(`ShiftRight`)||!!t.boost,stabilize:e(`Space`)||!!t.stabilize}}},un=[[13,38,57,61,64,66],[11,42,57,61,64,71],[15,40,56,59,66,71],[12,45,56,59,64,73],[16,35,57,62,64,66],[13,45,57,61,64,66],[10,40,56,61,66,71],[15,40,57,59,64,69]];function X(e,t){let n=e.context.createGain();return n.gain.value=t,n.connect(e),n}function dn(e,t,n,r){let i=e.context.createBiquadFilter();return i.type=t,i.frequency.value=n,i.Q.value=r,i.connect(e),i}function fn(e,t){return e.createPeriodicWave(new Float32Array(t.length),Float32Array.from(t))}function pn(e){let t=e.context,n=X(e,1),r=t.createConvolver(),i=t.createBuffer(2,Math.floor(t.sampleRate*3.5),t.sampleRate);for(let e=0;e<2;e++){let n=i.getChannelData(e);for(let e=Math.floor(t.sampleRate*.045);e<n.length;e++)n[e]=(2*Math.random()-1)*(1-e/n.length)**3}return r.buffer=i,n.connect(dn(r,`highpass`,160,.65)),r.connect(X(e,.6)),n}var mn=class{constructor(){this.enabled=!1,this.paused=!1,this.spool=0}async setEnabled(e){if(this.enabled=e,clearTimeout(this.suspendTimer),!e)return this.stopBattle(),this.ctx&&this.fade(!1),!1;try{return this.ctx||(this.ctx=new AudioContext,this.build()),await this.ctx.resume(),this.fade(this.enabled&&!this.paused),this.enabled}catch{return this.ctx?.close().catch(()=>{}),this.ctx=null,this.enabled=!1,!1}}setPaused(e){this.paused!==e&&(this.paused=e,e&&this.stopBattle(),this.enabled&&this.ctx&&(e||this.ctx.resume().catch(()=>{}),this.fade(!e)))}fade(e){clearTimeout(this.suspendTimer),this.master.gain.setTargetAtTime(e?.78:0,this.ctx.currentTime,e?.16:.045),e||(this.suspendTimer=setTimeout(()=>this.ctx?.suspend().catch(()=>{}),400))}build(){let e=this.ctx;this.master=X(e.destination,0),this.battleBuffer=this.battleSeed=null,this.pad=pn(this.master),this.timbre=fn(e,[0,1,.32,.18,.072,.048,.025,.01]),this.bar=this.nextChange=0,this.lastUpdate=-1;let t=e.createBufferSource();t.buffer=e.createBuffer(1,e.sampleRate*4,e.sampleRate);let n=t.buffer.getChannelData(0);for(let e=0;e<n.length;e++)n[e]=Math.random()*2-1;t.loop=!0,this.cabin=dn(this.master,`lowpass`,3100,.65),this.drive=X(this.cabin,1),this.motor=X(this.drive,0),this.exhaust=dn(this.motor,`lowpass`,360,.7),this.crank=e.createOscillator(),this.crank.setPeriodicWave(fn(e,[0,.025,.09,.48,.09,.055,1,.045,.08,.21,.06,.06,.58,.02,.04,.09,0,.05,.26,0,0,0,0,0,.16])),this.crank.frequency.value=11,this.crank.connect(this.exhaust);let r=e.createGain();r.gain.value=420,r.connect(this.crank.detune),t.connect(dn(r,`lowpass`,17,.6)),this.rumble=X(this.drive,0),this.turbo=X(this.drive,0),this.vent=X(this.drive,0),this.turbine=dn(this.turbo,`bandpass`,650,14),this.valve=dn(this.vent,`bandpass`,1050,.8),t.connect(dn(this.rumble,`bandpass`,195,.72)),t.connect(this.turbine),t.connect(this.valve),this.buffet=X(this.cabin,0),this.hiss=X(this.cabin,0),this.impact=X(this.cabin,0),this.rush=dn(this.hiss,`bandpass`,620,1.1),t.connect(dn(this.buffet,`bandpass`,96,.82)),t.connect(this.rush),this.thump=e.createOscillator(),this.thump.frequency.value=122,this.thump.connect(this.impact),this.thump.start(),t.start(),this.crank.start()}stopBattle(){if(!this.cue)return;let{source:e,envelope:t}=this.cue,n=this.ctx.currentTime;t.gain.setTargetAtTime(0,n,.005),e.stop(n+.03),this.cue=null}battle(e,t){if(!this.enabled||this.paused||!this.ctx)return;if(e<0||e>=8.45)return this.stopBattle();if(t!==this.battleSeed){if(this.stopBattle(),this.battleSeed=t,this.battleBuffer=null,!this.battleWorker){try{this.battleWorker=new Worker(new URL(new URL(`battle-audio-dx7JQVqn.js`,import.meta.url).href,``+import.meta.url),{type:`module`})}catch(e){console.warn(`Звук боевого режима недоступен`,e);return}this.battleWorker.onerror=()=>{this.battleWorker.terminate(),this.battleWorker=null},this.battleWorker.onmessage=({data:e})=>{if(e.seed!==this.battleSeed||!this.ctx)return;let t=this.ctx.createBuffer(2,e.left.length,e.rate);t.copyToChannel(e.left,0),t.copyToChannel(e.right,1),this.battleBuffer=t}}this.battleWorker.postMessage(t)}let n=this.ctx,r=n.currentTime;if(!this.battleBuffer||this.cue&&Math.abs(r-this.cue.start-e)<.12)return;this.stopBattle();let i=n.createBufferSource(),a=X(this.master,0);i.buffer=this.battleBuffer,i.connect(a),i.onended=()=>{i.disconnect(),a.disconnect(),this.cue?.source===i&&(this.cue=null)},a.gain.setTargetAtTime(1,r,.005),i.start(r,e),this.cue={source:i,envelope:a,start:r-e}}entry({burnTime:e=0,heat:t=0,breakup:n=0},r){if(!e&&!this.entering)return;if(!e){this.entering=!1,this.spool=0;for(let e of[this.drive,this.pad])e.gain.setTargetAtTime(1,r,.16);for(let e of[this.buffet,this.hiss,this.impact])e.gain.setTargetAtTime(0,r,.02);return}this.entering=!0;let i=t*(1-n),a=.84+.11*Math.sin(17*e)+.05*Math.sin(39*e),o=e<4.5?0:Math.exp(-3.8*(e-4.5));this.drive.gain.setTargetAtTime((1-.85*t)*(1-n),r,.08),this.pad.gain.setTargetAtTime((1-.55*t)*(1-n),r,.15),this.buffet.gain.setTargetAtTime(1.2*i*a+.38*o,r,.02),this.rush.frequency.setTargetAtTime(620+1660*i*a,r,.045),this.hiss.gain.setTargetAtTime(.31*i**2*a+.26*o,r,.012),this.thump.frequency.setTargetAtTime(e<4.5?122:37+85*o**2,r,.015),this.impact.gain.setTargetAtTime(.15*o,r,.01)}chord(e){let[t,...n]=un[this.bar],r=un[(this.bar+un.length-1)%un.length];n.forEach((n,i)=>{if(this.nextChange&&r[i+1]===n)return;let a=e+t;for(let e=1;e<un.length;e++){let t=un[(this.bar+e)%un.length];if(t[i+1]!==n)break;a+=t[0]}let o=this.ctx.createStereoPanner();o.pan.value=[0,-.42,.47,-.65,.55][i],o.connect(this.pad);let s=X(o,0),c=[.055,.039,.032,.026,.019][i];s.gain.setTargetAtTime(c,e,this.nextChange?1.8:.8),s.gain.setTargetAtTime(0,a,1.65);let l=this.ctx.createOscillator();l.setPeriodicWave(this.timbre),l.frequency.value=440*2**((n-69)/12),l.detune.setValueAtTime(-4*o.pan.value,e),l.detune.linearRampToValueAtTime(4*o.pan.value,a),l.connect(s),l.start(e),l.stop(a+10)}),this.bar=(this.bar+1)%un.length,this.nextChange=e+t}update(e,t){if(!this.enabled||this.paused||!this.ctx)return;let n=this.ctx.currentTime,r=n-this.lastUpdate;if(r<.02)return;this.lastUpdate=n,this.nextChange<n+1&&this.chord(Math.max(n+.01,this.nextChange)),this.entry(e,n);let{thrust:i,boost:a,speed:o,slip:s}=e,c=Math.max(0,i),l=Math.max(0,-i),u=Math.min(1,o/16),d=.67*c+.33*a;this.spool+=(d-this.spool)*(1-Math.exp(-r*(d>this.spool?4:2.8)));let f=Math.max(0,this.spool-d),p=980+770*u+c*(2270+1100*u)+2060*a;this.crank.frequency.setTargetAtTime(p/120,n,c>.2?.16:.27),this.exhaust.frequency.setTargetAtTime(330+1350*d,n,.12),this.motor.gain.setTargetAtTime(.039+.105*d+.025*l,n,.1),this.rumble.gain.setTargetAtTime(.15+.54*d+.17*l,n,.12),this.turbine.frequency.setTargetAtTime(610+2120*this.spool,n,.07),this.turbo.gain.setTargetAtTime(.25*this.spool,n,.06),this.valve.frequency.setTargetAtTime(680+1860*this.spool,n,.06),this.vent.gain.setTargetAtTime(.055*d+.67*f+.005*Math.abs(s),n,.03),this.cabin.frequency.setTargetAtTime(t?1150:3800,n,.18)}},Z=e=>document.querySelector(e),hn=[[`Тяга и торможение`,`W`,`S`],[`Поворот`,`A`,`D`],[`Нос вверх или вниз`,`↑`,`↓`],[`Крен`,`Q`,`E`],[`Форсаж`,`Shift`],[`Автоспуск в атмосферу`,`B`],[`Стабилизация`,`Пробел`],[`Смена камеры`,`C`],[`Supra A70, A80, A90`,`1`,`2`,`3`],[`Боевой режим`,`G`],[`Огонь`,`L`],[`Обзор`,`Мышь`],[`Масштаб`,`Колесо`],[`Звук`,`M`],[`Интерфейс`,`H`],[`Сброс полёта`,`R`],[`Пауза`,`P`],[`Подсказки`,`?`]];function Q(e,t){Array.from(e.children).forEach((e,n)=>e.setAttribute(`aria-pressed`,String(n===t)))}function gn(e,t,n){e.querySelector(`use`).setAttribute(`href`,`#i-`+t),e.setAttribute(`aria-label`,n)}function _n(e,t,n){let r=document.createElement(`button`);return r.textContent=t,r.onclick=n,e.appendChild(r),r}var vn=class{constructor({surface:e,rig:t,garage:n,space:r,flight:i,battle:a,setQuality:o,redraw:s}){this.hud=new rn,this.audio=new mn,this.paused=!1,this.ready=!1,this.hidden=!1,this.entry=Z(`#entry`),this.cameraButton=Z(`#camera`),this.stage=Z(`#entryLabel`),this.track=Z(`#heatTrack div`);let c=Z(`#cameraList`),l=Z(`#panel`),u=()=>{c.hidden=!0,Z(`#camera`).setAttribute(`aria-expanded`,`false`)},d=e=>{i.entering||a.active||(t.select(e),Q(c,e),u(),this.hidden||this.message(Ae[e].name))};Ae.forEach(({name:e},t)=>_n(c,e,()=>d(t))),Q(c,0),Z(`#camera`).onclick=()=>{c.hidden=!c.hidden,Z(`#camera`).setAttribute(`aria-expanded`,String(!c.hidden))},document.addEventListener(`pointerdown`,e=>{e.target.closest(`#camera,#cameraList`)||u(),this.hidden&&this.reveal()}),document.addEventListener(`pointermove`,()=>{this.hidden&&this.reveal()});let f=async()=>{let e=!this.audio.enabled,t=await this.audio.setEnabled(e);gn(Z(`#sound`),t?`volume`:`mute`,t?`Выключить звук`:`Включить звук`),Z(`#sound`).setAttribute(`aria-pressed`,String(t)),e&&!t&&this.message(`Звук недоступен`)},p=async()=>{try{document.fullscreenElement?await document.exitFullscreen():await document.documentElement.requestFullscreen()}catch{this.message(`Полный экран недоступен`)}};document.addEventListener(`fullscreenchange`,()=>{let e=!!document.fullscreenElement,t=e?`Выйти из полного экрана`:`На весь экран`;gn(Z(`#full`),e?`exit`:`full`,t),Z(`#full`).dataset.tip=t+` · F`}),Z(`#full`).hidden=!document.fullscreenEnabled,Z(`#full`).onclick=p,Z(`#sound`).onclick=f;let m=Z(`#models`),h=Array.from(m.children),g=Z(`#modelStatus`),_=Z(`#currentCar`),v=e=>{u(),Z(`#dive`).hidden=i.entering||a.active,Z(`#combatMode`).hidden=i.entering||i.diving,Z(`#combatMode span`).textContent=a.armed?`Выключить боевой режим`:`Включить боевой режим`;for(let e of h)e.disabled=i.entering||a.active;i.entering?g.textContent=`После возврата на орбиту`:a.active?g.textContent=`После выстрела`:m.querySelector(`[aria-busy]`)||(g.textContent=_.textContent),Z(`#dive span`).textContent=i.diving?`Отменить спуск`:`Войти в атмосферу`,this.input.clear(),this.paused=!0,this.audio.setPaused(!0);for(let t of l.querySelectorAll(`section`))t.hidden=t.id!==e;l.open||l.showModal(),l.scrollTop=0,Z(`#close`).focus({preventScroll:!0})},y=()=>{l.open&&l.close(),this.paused=!1,this.audio.setPaused(document.hidden)};l.oncancel=e=>{e.preventDefault(),y()},l.onclick=e=>{let t=l.getBoundingClientRect();e.target===l&&(e.clientX<t.left||e.clientX>t.right||e.clientY<t.top||e.clientY>t.bottom)&&y()},Z(`#pause`).onclick=()=>v(`paused`),Z(`#settings`).onclick=()=>v(`options`),Z(`#help`).onclick=()=>v(`controls`),Z(`#play`).onclick=Z(`#close`).onclick=Z(`#understood`).onclick=y;for(let e of document.querySelectorAll(`[data-open]`))e.onclick=()=>v(e.dataset.open);let b=()=>{u(),this.hidden=!this.hidden,Z(`#hud`).hidden=this.hidden,Z(`#restore`).hidden=!this.hidden,this.hidden&&(this.message(matchMedia(`(pointer:coarse)`).matches?`Коснитесь экрана, чтобы вернуть приборы`:`H · Показать приборы`),this.reveal()),y()};Z(`#clean`).onclick=Z(`#restore`).onclick=b,this.resetView=()=>{u(),this.input.clear(),t.select(0,!0),Q(c,0)};let x=()=>{a.reset(),i.reset(),this.resetView(),y()};Z(`#reset`).onclick=x;let S=()=>{i.entering||a.active||(a.armed=!1,i.toggleDive(),y(),!i.diving&&!this.hidden&&this.message(`Автоспуск отключён`))};Z(`#dive`).onclick=S,this.entryView=()=>{a.armed=!1,u(),t.select(0),Q(c,0)};let C=Z(`#battle`),w=Z(`#fire`),T=Z(`#phase`),ee=Z(`#weapon`),E=Z(`#hud`),D=!1,te=``,O=()=>{i.entering||i.diving||(u(),a.armed=!a.armed,a.armed||a.reset(),this.updateBattle(),s())},k=()=>{a.armed?a.active||i.entering||i.diving||(this.input.clear(),u(),D=t.cockpit,t.cockpit&&(t.select(1,!0),Q(c,1)),a.fire(),this.updateBattle()):!i.entering&&!i.diving&&this.message(`Сначала включите боевой режим · G`)};this.updateBattle=()=>{let{time:e,armed:n,active:r}=a,o=e<0?``:e<.85?`Заряд`:e<1.2?`Выстрел`:e<2.9?`Разлом`:e<7.77?`Разрушение Земли`:`Возврат на орбиту`,s=o+` `+n+` `+i.entering+` `+i.diving+` `+a.returning;s!==te&&(te=s,D&&(a.returning||!r)&&(D=!1,t.index===1&&(t.select(3,!0),Q(c,3))),o!==T.textContent&&(T.textContent=o),C.disabled=i.entering||i.diving,C.getAttribute(`aria-pressed`)!==String(n)&&C.setAttribute(`aria-pressed`,String(n)),ee.hidden=!n,w.hidden=r,T.hidden=!r,E.classList.toggle(`firing`,r),this.cameraButton.disabled=r||i.entering)},C.onclick=O,w.onclick=k,Z(`#combatMode`).onclick=()=>{O(),y()};let A=async(e,t=!1)=>{if(i.entering||a.active)return;let r=h[e],{model:o,name:c}=r.dataset;for(let e of h)e.removeAttribute(`aria-busy`);r.setAttribute(`aria-busy`,`true`),!n.cars.has(o)&&o===`a90`&&(g.textContent=`Загрузка GR Supra…`,this.paused||this.message(g.textContent));try{if(!await n.select(o))return;Q(m,e),_.textContent=g.textContent=c,s(),t&&this.paused&&!Z(`#options`).hidden&&y(),!this.paused&&!this.hidden&&this.message(c)}catch(e){console.error(e),g.textContent=`Ошибка загрузки. Выберите ещё раз`,this.paused||this.message(g.textContent)}finally{r.removeAttribute(`aria-busy`)}};h.forEach((e,t)=>e.onclick=()=>A(t,!0)),Q(m,1);let j=e=>{n.current.vehicle.paint(e),Q(Z(`#paints`),e),Z(`#paintName`).textContent=lt[e][0]};lt.forEach(([e,t],n)=>{let r=_n(Z(`#paints`),``,()=>j(n));r.setAttribute(`aria-label`,e),r.title=e,r.style.setProperty(`--paint`,`#`+t.toString(16).padStart(6,`0`))}),j(0);for(let[e,t]of Array.from(Z(`#places`).children).entries())t.onclick=()=>{r.choose(e),Q(Z(`#places`),e),x(),this.message(t.firstChild.textContent)};Q(Z(`#places`),0);for(let[e,t]of Array.from(Z(`#quality`).children).entries())t.onclick=()=>{o(e),Q(Z(`#quality`),e)};Q(Z(`#quality`),0);for(let[e,...t]of hn){let n=document.createElement(`div`);n.textContent=e;let r=n.appendChild(document.createElement(`span`));for(let e of t)r.appendChild(document.createElement(`kbd`)).textContent=e;Z(`#keys`).appendChild(n)}let ne=e=>{if(this.ready){if(e===`resume`)return y();if(!c.hidden&&e===`Escape`)return u();switch(u(),e){case`KeyG`:O();break;case`KeyL`:k();break;case`Digit1`:case`Digit2`:case`Digit3`:A(Number(e.at(-1))-1);break;case`KeyC`:d((t.index+1)%Ae.length);break;case`KeyM`:f();break;case`KeyF`:p();break;case`KeyH`:b();break;case`KeyB`:S();break;case`KeyR`:x(),this.message(`Новый полёт`);break;case`KeyP`:case`Escape`:v(`paused`);break;case`Slash`:v(`controls`)}}};this.input=new ln({surface:e,rig:t,action:ne,active:()=>this.ready&&!this.paused}),document.addEventListener(`visibilitychange`,()=>{this.input.clear(),this.audio.setPaused(this.paused||document.hidden)})}updateEntry(e){let t=e.diving||e.altitude<160&&e.velocity.y<-.05,n=e.entering||t;if(this.entry.hidden===n&&(this.entry.hidden=!n),!n)return;let r=e.breakup>=1?`end`:e.burnTime>=4.5?`breakup`:e.entering?`heat`:`approach`;r!==this.entry.dataset.stage&&(this.entry.dataset.stage=r,this.stage.textContent={approach:`Снижение к Земле`,heat:`Вход в атмосферу`,breakup:`Разрушение кузова`,end:`Supra сгорела. Возврат на орбиту…`}[r]),this.track.style.transform=`scaleX(`+e.heat+`)`}message(e){clearTimeout(this.timer);let t=Z(`#notice`);t.textContent=e,t.classList.add(`show`),this.timer=setTimeout(()=>t.classList.remove(`show`),1700)}reveal(){clearTimeout(this.restoreTimer);let e=Z(`#restore`);e.classList.add(`reveal`),this.restoreTimer=setTimeout(()=>e.classList.remove(`reveal`),1800)}start(){this.ready=!0,Z(`#hud`).hidden=!1,Z(`#loading`).classList.add(`fade`),setTimeout(()=>Z(`#loading`).hidden=!0,500)}},yn=class{constructor(e){let t=1850;this.coords=new Float32Array(6*t),this.shades=new Float32Array(6*t),this.points=Array.from({length:t},()=>new P(Math.random()*112-56,Math.random()*112-56,Math.random()*112-56));let n=new D;n.setAttribute(`position`,new N(this.coords,3).setUsage(l)),n.setAttribute(`color`,new N(this.shades,3).setUsage(l)),this.lines=new A(n,new y({vertexColors:!0,transparent:!0,depthWrite:!1,blending:2})),this.lines.frustumCulled=!1,e.add(this.lines)}update(e,t,n){let r=.003+.019*t.boost,i=t.velocity;for(let a=0;a<this.points.length;a++){let o=this.points[a];o.addScaledVector(i,-e*.81),Math.abs(o.x)>56&&(o.x-=Math.sign(o.x)*112),Math.abs(o.y)>56&&(o.y-=Math.sign(o.y)*112),Math.abs(o.z)>56&&(o.z-=Math.sign(o.z)*112);let s=o.distanceTo(n.position),c=M.smoothstep(s,3,9)*(1-M.smoothstep(s,32,56))*(.15+t.boost*.68)*(.4+a%7*.21),l=6*a;this.coords[l]=o.x,this.coords[l+1]=o.y,this.coords[l+2]=o.z,this.coords[l+3]=o.x+i.x*r,this.coords[l+4]=o.y+i.y*r,this.coords[l+5]=o.z+i.z*r,this.shades[l]=c*.63,this.shades[l+1]=c*.82,this.shades[l+2]=c}let a=this.lines.geometry.attributes;a.position.needsUpdate=a.color.needsUpdate=!0}},bn=`uniform vec3 emitters[2];
uniform vec2 aim;
uniform float elapsed, charge, phase, motion;
varying vec2 coord;
varying float strength;
flat varying int kind;
flat varying float side;

float rand(float x) {
    return fract(sin(x*41.733+phase)*17573.33);
}

void main() {
    int id = gl_InstanceID;
    side = (id%2)==0 ? -1. : 1.;
    vec3 start = emitters[id%2];
    vec2 lens = vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
    vec2 a = start.xy/max(.1,-start.z);
    vec2 b = aim/lens;
    float progress = clamp((elapsed-.85)/.35,0.,1.);
    float power = smoothstep(.85,.92,elapsed)*(1.-smoothstep(2.35,2.65,elapsed));
    float depth = max(.1,-start.z);
    vec2 center = a;
    coord = position.xy;
    strength = charge;
    // Interpolate inverse depth along each projected segment, maintaining
    // a fine visible core all the way to its precise point on the globe.
    if (id < 2) {
        kind = 0;
        float p = uv.y*progress;
        vec2 delta = b-a;
        vec2 across = vec2(-delta.y,delta.x)/max(length(delta),1.e-5);
        center = mix(a,b,p);
        depth = 1./mix(1./depth,1./90.,p);
        center += across*position.x*(.008+.12/depth);
        coord.y = p;
        strength = power;
    } else if (id < 7) {
        kind = 1;
        float radius = (.32+.285*charge)/depth;
        if (id==4) {
            kind = 2;
            center = b;
            depth = 90.;
            float since = max(0.,elapsed-1.2);
            strength = smoothstep(1.18,1.235,elapsed)*(1.-smoothstep(2.28,2.65,elapsed));
            radius = .071+.048*(1.-exp(-since*8.));
        } else if (id>4) {
            center = mix(a,b,progress);
            depth = 1./mix(1./depth,1./90.,progress);
            strength = power*(1.-smoothstep(1.16,1.21,elapsed));
            radius = .033;
        }
        coord.x *= 2.25;
        center += coord*radius;
    } else {
        // A three-dimensional spiral collapses on the emitter during charge.
        kind = 3;
        float k = float(id);
        float t = fract(rand(k)+elapsed*(.73+.69*rand(k+33.)));
        float angle = rand(k+5.)*6.2831853 + side*t*t*2.76;
        float radius = (1.16-.97*t)*(.36+rand(k+21.)*.61);
        vec2 dir = vec2(cos(angle),sin(angle));
        vec2 normal = vec2(-dir.y,dir.x);
        depth += radius*sin(3.*angle);
        vec2 v = normalize(dir-normal*(side*t*radius*5.52));
        vec2 streak = v*position.y*(.018+.097*t*t) + vec2(-v.y,v.x)*position.x*.006;
        center += (dir*radius+streak)/depth;
        strength = sin(t*3.14159265)*(.4+rand(k+11.)*.85)*smoothstep(0.,.19,elapsed)
            *(1.-smoothstep(.81,1.19,elapsed));
    }
    vec4 clip = projectionMatrix*vec4(center*depth,-depth,1.);
    gl_Position = strength < .0001 ? vec4(2.,2.,2.,1.) : clip/clip.w;
}
`,xn=`uniform float elapsed, phase, motion;
varying vec2 coord;
varying float strength;
flat varying int kind;
flat varying float side;

const vec3 ice = vec3(.072,.58,1.);
const vec3 pearl = vec3(.8,.965,1.);
const vec3 violet = vec3(.31,.092,1.);

float bell(float v) {
    return exp(-v*v);
}

void main() {
    vec3 rgb;
    float clock = motion*elapsed;
    if(kind == 0) {
        float d = abs(coord.x);
        float along = coord.y;
        float pulse = pow(.5+.5*cos(along*25.-clock*32.+phase),7.);
        float core = .064+.029*pulse;
        float aa = min(.13,fwidth(coord.x))*.5;
        float spine = bell(d/(core+aa))*core/(core+aa);
        rgb = pearl*spine*6.3 + ice*(2.5*exp(-d*10.)+.35*exp(-d*4.));
        float twist = along*29.-clock*15.+phase+side;
        float curl = (.22+.086*sin(twist*.57))*sin(twist);
        float ripple = .051*sin(twist*3.2)+.029*sin(twist*5.1);
        float outer = .32+.11*sin(along*12.+clock*4.)+ripple;
        rgb += ice*.71*bell((coord.x-curl)/(.014+aa));
        rgb += violet*.44*bell((d-outer)/(.011+aa));
        rgb *= (1.+pulse*.6)*(1.-smoothstep(.69,1.,d));
    } else if(kind == 3) {
        rgb = mix(ice,pearl,.34)*bell(coord.x*1.7)*(1.-coord.y*coord.y)*1.8;
    } else {
        float r = length(coord);
        float angle = atan(coord.y,coord.x+.00001);
        float arc = angle*5.+clock*6.*side+phase;
        float wave = .022*sin(arc)+.011*cos(arc*3.);
        float crown = bell((r-.263-wave)*83.)*pow(.5+.5*sin(arc*.6),2.);
        float spokes = pow(abs(sin(3.*angle+.32)),37.)*exp(-r*8.);
        float flare = exp(-abs(coord.y)*99.-abs(coord.x)*2.8);
        rgb = pearl*9.*bell(r*10.) + ice*(3.6*exp(-r*5.7)+1.24*spokes);
        rgb += ice*flare*1.87 + violet*(.27*exp(-r*3.5)+crown);
        if(kind == 2) {
            float t = max(0.,elapsed-1.2);
            float shock = (1.-exp(-t*4.))*.88;
            float ring = bell((r-shock)/(.008+.033*shock))*exp(-t*4.);
            rgb *= .44+1.27*exp(-t*5.);
            rgb += ice*ring*2.6 + vec3(1.,.72,.46)*6.*bell(r*4.)*exp(-t*6.);
        }
        rgb *= 1.-smoothstep(.73,1.,length(coord/vec2(2.25,1.)));
    }
    gl_FragColor = vec4(rgb*strength*(.68+.32*motion),1.);
}
`,Sn=7,{smoothstep:Cn}=M,wn=class{constructor(e,t=!1){let n=new c(2,2),r=new d().copy(n);n.dispose(),this.count=Sn+(t?72:164),r.instanceCount=this.count,this.uniforms={emitters:{value:[new P,new P]},aim:{value:new k},elapsed:{value:0},charge:{value:0},phase:{value:0},motion:{value:1}};let a=new i({vertexShader:bn,fragmentShader:xn,uniforms:this.uniforms,transparent:!0,blending:2,side:2,forceSinglePass:!0,depthTest:!0,depthWrite:!1});this.mesh=new j(r,a),this.mesh.frustumCulled=!1,this.mesh.renderOrder=6,this.mesh.visible=!1,this.lights=[new v(5561599,0,2.2),new v(5561599,0,2.2)],e.add(this.mesh,...this.lights)}update(e,t,n,r,i,a){let o=e>=0&&e<2.65;if(this.mesh.visible=o,!o){for(let e of this.lights)e.intensity=0;return}let s=this.uniforms,c=Cn(e,0,.85),l=1-Cn(e,2.35,2.65),u=Math.exp(-(((e-.88)/.12)**2)),d=(c*.78+u*.6)*l;s.elapsed.value=e,s.charge.value=d,s.aim.value.copy(r),s.phase.value=i%65521*.001,s.motion.value=+!a,this.mesh.geometry.instanceCount=a?Sn:this.count;let{body:f}=t;f.updateWorldMatrix(!0,!1);for(let e=0;e<2;++e){let t=this.lights[e];t.position.set(e?1.08:-1.08,.245,-.36).applyMatrix4(f.matrixWorld),t.intensity=d*(a?.59:.94),s.emitters.value[e].copy(t.position).applyMatrix4(n.matrixWorldInverse)}}},Tn=Math.PI*2,En=new P(0,1,0);function Dn(e){let t=e>>>0;return()=>{t=t+0x6d2b79f5>>>0;let e=Math.imul(t^t>>>15,t|1);return e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}}function On(e){let t=30+Math.floor(14*e()),n=e()<.5?4:5,r=Tn*e(),i=.135+.083*e(),a=[];for(let o=0;o<t;o++){let s=(o-n+.6)/(t-n),c=o<n?i:Math.acos(.93-1.93*s**1.23)+(e()-.5)*.18,l=r+(o<n?Tn*o/n:2.39996323*o)+(e()-.5)*.48;a.push(new P().setFromSphericalCoords(1,c,l))}let o=a.map((e,t)=>t<n?[En]:[]),s=new P,c=new P,l=new P;for(let e=0;e<t;e++)for(let r=e+1;r<t;r++){s.subVectors(a[r],a[e]);for(let i=Math.max(r+1,n);i<t;i++){l.crossVectors(s,c.subVectors(a[i],a[e])).normalize(),l.dot(a[e])<0&&l.negate();let t=l.dot(a[e])+1e-10;if(a.some(e=>l.dot(e)>t))continue;let n=l.clone();for(let t of[e,r,i])o[t].push(n)}}let u=new Map;return a.map((e,t)=>{let n=new P().crossVectors(e,En).normalize(),r=new P().crossVectors(e,n),i=e=>Math.atan2(e.dot(r),e.dot(n)),a=o[t].sort((e,t)=>i(e)-i(t));return{site:e,links:a.map((t,n)=>{let r=a[(n+1)%a.length],i=u.get(r)?.get(t);if(i)return i.neighbor=e,{reverse:i};let o={a:t,b:r,site:e};return u.has(t)||u.set(t,new Map),u.get(t).set(r,o),o})}})}function kn({site:e,neighbor:t,a:n,b:r},i,a){let o=[n],s=new P().subVectors(e,t).normalize(),c=new P;function l(n,r,a){if(!a){o.push(r);return}let u=new P().addVectors(n,r).normalize(),d=c.crossVectors(n,r),f=.19*Math.min(d.dot(e),-d.dot(t)),p=n.distanceTo(r)*.17*(i()*2-1),m=new P;for(;m.copy(u).addScaledVector(s,p).normalize(),c.crossVectors(n,m),!(c.dot(e)>f&&c.dot(t)<-f&&(c.crossVectors(m,r),c.dot(e)>f&&c.dot(t)<-f));)if(p*=.5,Math.abs(p)<1e-9){m.copy(u);break}l(n,m,a-1),l(m,r,a-1)}return l(n,r,Math.max(0,Math.ceil(Math.log2(n.distanceTo(r)/a)))),o}function An(e,t,n,r){let i=[],a=[],o=[],s=[],c=[],l=t.length;function u(e,t,n,r){i.push(e.x,e.y,e.z),a.push(t.x,t.y,t.z),o.push(n),s.push(r)}let d=t.map((e,n)=>{let r=t[(n+1)%l].clone().sub(e);return{p:e,d:r,inverse:1/r.lengthSq()}}),f=new P;function p(e){let t=1/0;for(let{p:n,d:r,inverse:i}of d){f.subVectors(e,n);let a=Math.min(1,Math.max(0,f.dot(r)*i));t=Math.min(t,f.addScaledVector(r,-a).lengthSq())}return Math.sqrt(t)}u(e,e,1,p(e));let m=new P;for(let r=1;r<=n;r++){let i=o.length;for(let a=0;a<l;a++){let o=r===n?t[a]:m.lerpVectors(e,t[a],r/n).normalize();u(o,o,1,r===n?0:p(o));let s=i+a,d=i+(a+1)%l;r===1?c.push(0,s,d):c.push(s-l,s,d,s-l,d,d-l)}}let h=new P;function g(e,t,n){h.crossVectors(m.subVectors(t,e),f.subVectors(n,e)).normalize();let r=o.length;u(e,h,0,0),u(t,h,0,0),u(n,h,0,0),c.push(r,r+1,r+2)}let _=t;for(let n of[.08,.23,.47,.69]){let i=t.map(t=>t.clone().lerp(e,.33*n).setLength(1-n*(.91+.18*r())));for(let e=0;e<l;e++){let t=(e+1)%l;g(_[t],_[e],i[e]),g(_[t],i[e],i[t])}_=i}let v=e.clone().multiplyScalar(.055+.11*r());for(let e=0;e<l;e++)g(_[(e+1)%l],_[e],v);let y=new D,b=new re(i,3);return y.setAttribute(`position`,b),y.setAttribute(`source`,b),y.setAttribute(`normal`,new re(a,3)),y.setAttribute(`crust`,new re(o,1)),y.setAttribute(`edge`,new re(s,1)),y.setIndex(c),y}var jn=class{constructor(e,t,n=!1){this.root=new p;let r=Dn(e),i=(r()-.5)*.54,a=On(r);this.parts=a.map(({site:e,links:a})=>{let o=[];for(let e of a)e.reverse?o.push(...e.reverse.path.slice(1).reverse()):(e.path=kn(e,r,n?.084:.043),o.push(...e.path.slice(0,-1)));let s=Math.max(...o.map(t=>t.distanceTo(e))),c=An(e,o,Math.ceil(s/(n?.067:.037)),r),l=new j(c,t);this.root.add(l);let u=new P(e.x,0,e.z).normalize();u.applyAxisAngle(En,i+(r()-.5)*.3),u.multiplyScalar(Math.max(.78,Math.hypot(e.x,e.z))),u.y=e.y*(e.y>0?.31:.68),u.multiplyScalar(.85+.41*r());let d=new P(r()-.5,r()-.5,r()-.5).normalize(),f=(.36+r()*.9)*Math.min(1,.48/s);return{mesh:l,pivot:e.clone().multiplyScalar(.72),direction:u,axis:d,spin:f,delay:(1-e.y)*.14+.09*r()}})}update(e){for(let{mesh:t,pivot:n,direction:r,axis:i,spin:a,delay:o}of this.parts){let s=Math.max(0,e-1.7-o),c=s*(.049+s*(.127+.0039*s));t.quaternion.setFromAxisAngle(i,a*s*s/(s+2.3)),t.position.copy(n).applyQuaternion(t.quaternion).negate().add(n).addScaledVector(r,c)}}dispose(){for(let{mesh:e}of this.parts)e.geometry.dispose();this.root.clear(),this.parts.length=0}},Mn=`attribute vec3 source;
attribute float crust, edge;
uniform mat3 skyBasis;
uniform vec2 extent;
uniform float heightKm;
varying vec3 vSource, vPoint, vSide;
varying float vCrust, vEdge;

void main() {
    vSource = source;
    vCrust = crust;
    vEdge = edge;
    vPoint = (modelMatrix*vec4(position,1.)).xyz;
    vSide = mat3(modelMatrix)*normal;
    // Project against the same virtual camera and FOV as the orbital shader.
    vec3 eye = (vPoint-vec3(0.,1.+heightKm/6371.,0.))*skyBasis;
    float w = -eye.z;
    gl_Position = vec4(eye.xy/extent,1.002*w-.08,w);
}
`,Nn=`uniform mat3 skyBasis;
uniform vec2 extent;
uniform float heightKm, splitTime, splitSeed;
varying vec3 vLight;

float random(float p) {
    vec3 q = fract((p+splitSeed)*vec3(.1031,.1030,.0973));
    q += dot(q,q.yxz+33.33);
    return fract((q.x+q.y)*q.z);
}

void main() {
    float id = float(gl_InstanceID);
    float a = random(id)*6.283185;
    float b = random(id+15.)*2.-1.;
    vec3 dir = vec3(cos(a)*sqrt(1.-b*b),b,sin(a)*sqrt(1.-b*b));
    float start = 1.66+.79*random(id+311.);
    float age = max(0.,splitTime-start);
    float r = random(id+490.);
    float size = (.0024+.038*r*r*r*r)*smoothstep(0.,.16,age);
    float speed = (.14+1.36*random(id+98.))*(1.22-.65*r);
    float heat = random(id+19.);
    vec3 p = dir*(.91+speed*age);
    p.y *= .38;
    p.xz += vec2(-dir.z,dir.x)*sin(age*.72)*.39;
    float spin = age*(2.+7.*heat);
    vec3 chip = position*vec3(.7,1.4,.86);
    chip.xy = mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*chip.xy;
    p += chip*size;
    vec3 eye = (p-vec3(0.,1.+heightKm/6371.,0.))*skyBasis;
    float w = -eye.z;
    gl_Position = vec4(eye.xy/extent,1.002*w-.08,w);
    float side = .62+.38*dot(normal,vec3(.48,.8,-.36));
    vLight = vec3(.16,.078,.06)*side +
        vec3(1.,.22,.028)*(1.+8.*heat)*side*exp(-age*(1.7-heat))*(1.1-.76*r);
}
`,Pn=`varying vec3 vLight;
void main() {
    gl_FragColor = vec4(vLight,1.);
}
`,{smoothstep:Fn,lerp:In}=M,Ln=1.2,Rn=8.42,zn=9.6,Bn=new o(0,0,0,`YXZ`),Vn=new _,Hn=new _,Un=new O,Wn=new P,Gn=class{constructor(e,t,n){this.armed=!1,this.time=-1,this.seed=0,this.small=n,this.space=t,this.beam=new wn(e,n),this.target=new k,this.backdrop=new ie,this.chunks=null;let r=t.uniforms,a=new j(t.dome.geometry,t.mat);a.frustumCulled=!1,a.renderOrder=-1e3,this.backdrop.add(a),this.material=new i({uniforms:r,vertexShader:Mn,fragmentShader:Mt,defines:{FRACTURE:1},side:2});let o=new de(1),s=new d().copy(o);o.dispose(),s.instanceCount=n?450:1350,this.debris=new j(s,new i({uniforms:r,vertexShader:Nn,fragmentShader:Pn})),this.debris.frustumCulled=!1,this.backdrop.add(this.debris)}get active(){return this.time>=0}get returning(){return this.time>=Rn}get background(){return this.time>=Ln&&this.time<Rn?this.backdrop:null}fire(){if(!this.armed||this.active)return!1;let e=crypto.getRandomValues(new Uint32Array(1))[0];this.seed=e===this.seed?e+1>>>0:e,this.chunks=new jn(this.seed,this.material,this.small);for(let e of this.chunks.root.children)e.frustumCulled=!1;return this.backdrop.add(this.chunks.root),this.time=0,!0}reset(){this.chunks&&=(this.backdrop.remove(this.chunks.root),this.chunks.dispose(),null),this.time=-1,this.space.dome.visible=!0,this.space.uniforms.splitTime.value=-1,this.beam.update(-1)}advance(e){this.active&&(this.time+=e,this.time>=zn&&this.reset())}update(e,t,n,r){let i=this.time;if(i<0)return;let a=this.space,o=a.uniforms,s=Fn(i,7.77,Rn)*(1-Fn(i,Rn,9.5));r.finish.uniforms.blackout.value=s;let c=this.background!==null;if(a.dome.visible=!c,o.splitTime.value=c?i-Ln:-1,i>=Rn)return;let l=t.camera,u=+!t.reduced,d=t.reduced?1:Fn(i,0,.84),f=Fn(i,2.5,7.8)*u,p=this.seed%2?1:-1,m=p*(.18+.57*f),h=Math.exp(-Math.abs(i-3.02)*3.1),g=(.034*p+.016*h*Math.sin(i*42))*u;Vn.setFromEuler(Bn.set(-.31-.12*f,m,g)).premultiply(e.body.quaternion),l.quaternion.slerp(Vn,d);let _=In(l.position.distanceTo(e.body.position),Math.max(11.6,7.7/n)+f*1.6,d);l.position.set(0,d*.156*_,_).applyQuaternion(l.quaternion).add(e.body.position),l.fov=In(l.fov,32,d),l.updateProjectionMatrix(),l.updateMatrixWorld();let v=.58,y=.15,b=(.56-.075*f)*Math.min(1,n),x=Math.hypot(1,1/(v*b)),S=.025*h*u*Math.sin(i*37);Hn.setFromEuler(Bn.set(-Math.PI/2-Math.atan(v*y)+S,.64+p*.32*f,.048*p*f)),Hn.slerp(t.sky,1-d),o.skyBasis.value.setFromMatrix4(Un.makeRotationFromQuaternion(Hn)),o.extent.value.lerp(this.target.set(v*n,v),d),o.heightKm.value=In(o.heightKm.value,6371*(x-1),d),Wn.set(0,-1,0).applyQuaternion(Hn.invert()),this.target.set(-Wn.x/(Wn.z*o.extent.value.x),-Wn.y/(Wn.z*o.extent.value.y)),i<.84&&this.target.set(0,y),this.beam.update(i,e,l,this.target,this.seed,t.reduced),c&&(o.splitSeed.value=this.seed%65521*.01,this.chunks.update(i-Ln),this.debris.visible=i>2.85&&!t.reduced,a.rim.color.setHex(0xff661c),a.rim.intensity+=6.8*h+1.4*Fn(i,2.8,3.8))}},$=e=>document.querySelector(e),Kn=$(`#space`),qn=matchMedia(`(pointer:coarse)`).matches||navigator.deviceMemory<=4,Jn=!1;function Yn(e){Jn=!0,console.error(e),$(`#loading`).hidden=!1,$(`#loading`).classList.remove(`fade`),$(`#status`).textContent=e.friendly||`Не удалось подготовить сцену. Проверьте поддержку WebGL 2 и перезагрузите страницу.`,$(`#reload`).hidden=!1,$(`#reload`).onclick=()=>location.reload()}async function Xn(){let t=new e({canvas:Kn,powerPreference:`high-performance`,alpha:!1,antialias:!1});t.debug.onShaderError=(e,t,n,r)=>{throw Error([e.getProgramInfoLog(t),e.getShaderInfoLog(n),e.getShaderInfoLog(r)].join(`
`))},t.shadowMap.enabled=!0,t.shadowMap.type=1,Kn.addEventListener(`webglcontextlost`,e=>{e.preventDefault(),Yn({friendly:`Графический контекст потерян. Перезагрузите сцену.`})});let n=qn||t.capabilities.maxTextureSize<8192,i=new ie,a=new C(33,1,.024,200),s=new Ie(a),c=new Ee,l=new Zt(t,n),u=new yn(i),d=0,f=()=>$(`.progress i`).style.width=5+ ++d*10+`%`,[p,m]=await Promise.all([Wt(n,f),new r().loadAsync(`./public/supra.glb`).then(e=>(f(),e)),document.fonts.ready]);$(`#status`).textContent=`Подготовка освещения`,await new Promise(e=>requestAnimationFrame(e));let h=new Kt(i,t,p,l.hdr,n),g=new Dt(i,s,c,n,m.scene),_=new Gn(i,h,n);n&&h.key.shadow.mapSize.setScalar(1024);let v=0,y=1,b=1,x=0,S=0,w=0;function T(){let e=Math.max(innerWidth,1),t=Math.max(innerHeight,1),r=[n?14e5:315e4,112e4,64e5][v],i=[1.8,1,2.5][v],a=Math.min(Math.sqrt(r/(e*t)),devicePixelRatio,i);l.resize(e,t,a*(v===0?y:1)),b=e/t,x=S=w=0}let ee=!1,E=new vn({surface:Kn,rig:s,garage:g,space:h,flight:c,battle:_,redraw:()=>{ee=!0},setQuality:e=>{v=e,h.uniforms.fineDetail.value=e===2||e===0&&!n,y=1,T()}});window.addEventListener(`resize`,T),T();let D=new o;function te(e){let{vehicle:t,entry:n}=g.current,r=t.body,i=E.input.read(),o=c.entering;_.active?_.advance(e):c.update(e,i),!o&&c.entering&&E.entryView(),o&&!c.entering&&(E.resetView(),E.hidden||E.message(`Новый полёт`)),E.updateEntry(c),E.updateBattle(),r.quaternion.copy(c.rotation);let d=c.time;if(!s.reduced&&(r.position.y=Math.sin(d*.83)*.035,D.set(.018*Math.sin(d*.63),.011*Math.sin(d*.44),.034*Math.cos(d*.62)),r.rotateX(D.x),r.rotateY(D.y),r.rotateZ(D.z),c.entering)){let e=c.heat*(1-c.breakup);r.rotateX(.013*e*Math.sin(34*d)),r.rotateZ(.038*e*Math.sin(23*d))}s.update(e,c,r,b),l.entry(c,e),h.update(c,s,b,e),_.update(t,s,b,l),t.update(e,c,a,i,s),n.update(c,s.reduced),u.lines.visible=!s.reduced&&!_.active,u.lines.visible&&u.update(e,c,a),E.hidden||E.hud.update(c,h.bearing),E.audio.update(c,s.cockpit),E.audio.battle(_.time,_.seed)}if(te(0),t.setRenderTarget(l.scene),await t.compileAsync(i,a),t.setRenderTarget(null),Jn)return;l.draw(i,a,0),$(`.progress i`).style.width=`100%`,E.start();let O=0,k=!1;function A(e){if(!Jn)try{let t=O?(e-O)*.001:0;if(O=e,document.hidden||E.input.pollPad(Math.min(t,.1)),E.paused&&k&&!ee)return;let n=E.paused||k||document.hidden||t>.45?0:Math.min(t,.1);if(k=E.paused,ee=!1,te(n),l.draw(i,a,s.reduced||_.active?0:c.boost,_.background),v===0&&n>0&&(x+=n,S++,x>=2)){let e=S/x;e<39&&y>.65?(y=Math.max(.65,y-.13),T()):e>57&&y<1&&++w>=5?(y=Math.min(1,y+.1),T()):e<55&&(w=0),x=S=0}}catch(e){Yn(e)}}window.addEventListener(`resize`,()=>ee=!0),$(`#panel`).addEventListener(`click`,()=>ee=!0),t.setAnimationLoop(A)}Xn().catch(Yn);