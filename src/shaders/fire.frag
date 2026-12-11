uniform highp sampler3D flow;
uniform float time;
varying vec4 vPlume;

void main() {
    float x=vPlume.x, t=vPlume.y, seed=vPlume.z, heat=vPlume.w;
    // Advect the noise faster than the displacement of the flame front.
    vec3 p=vec3(x*.136, t*.49-time*.92, time*.135)+seed*vec3(3.1,2.8,1.3);
    vec4 a=texture(flow,p);
    vec4 b=texture(flow,p.zxy*2.24+.122*(a.rgb-.5));
    vec4 c=texture(flow,p*5.18+.082*b.rgb);
    float eddy=(a.r-.5)*.67+(b.g-.5)*.38+(c.a-.5)*.23;
    float r=abs(x+(.18+.74*t)*eddy);
    float air=(1.-smoothstep(.68,1.,abs(x)))*smoothstep(0.,.08,t);
    float fuel=.94-1.31*t-.63*r+eddy+.13*(c.g-.5);
    float burn=smoothstep(-.12,.23,fuel);
    vec3 fire=mix(vec3(.67,.028,.002),vec3(2.42,.29,.012),smoothstep(-.12,.26,fuel));
    fire=mix(fire,vec3(4.6,1.55,.074),smoothstep(.26,.67,fuel));
    fire=mix(fire,vec3(5.7,3.65,1.24),smoothstep(.66,.96,fuel)*heat);
    float hot=air*heat*burn*(1.-smoothstep(.51,.88,t))*.91;
    float soot=air*heat*smoothstep(.25,.68,t)*(1.-smoothstep(.63,1.,t))
        *smoothstep(-.15,.58,.47-r+eddy*1.35)*.6;
    vec3 smoke=mix(vec3(.017,.015,.018),vec3(.14,.121,.107),a.b);
    // Small sparks shed from the flame in the cooler, smoky part of the wake.
    vec3 streak=vec3(x*.92,t*.81-1.43*time,seed+.02*time);
    float embers=smoothstep(.79,.95,texture(flow,streak+.043*c.rgb).a);
    embers*=air*heat*smoothstep(.23,.56,t)*(1.-smoothstep(.65,1.,t));
    vec3 emission=fire*hot+smoke*soot*(1.-hot)+vec3(3.7,.69,.046)*embers;
    gl_FragColor=vec4(emission,hot+soot*(1.-hot));
}
