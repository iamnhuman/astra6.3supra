// The pigment gets darker when seen through a longer path in the binder.
// Only the base coat contains flakes. The varnish above stays continuous.
float faceOn = saturate(dot(normal,normalize(vViewPosition)));
float recess = 1.;
#if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
    recess = smoothstep(.35,.96,vColor.g);
#endif
vec3 pigment = paintPoint * 17.;
vec4 fleck = texture(metallicGrain,pigment);
float variation = dot(fleck.rgb-.5,vec3(.51,.32,.17));
float sparkle = smoothstep(.74,.98,fleck.a) * smoothstep(.4,.82,fleck.g);
float depthTint = mix(.60,1.,smoothstep(.02,.92,faceOn));
diffuseColor.rgb *= depthTint * mix(.70,1.,recess);
diffuseColor.rgb *= 1.+.13*variation+.095*sparkle;
roughnessFactor += .038*variation+.065*(1.-recess)-.055*sparkle;
#include <lights_physical_fragment>
material.specularColorBlended *= 1.+.27*variation+.34*sparkle;
#ifdef USE_CLEARCOAT
    // The dark, narrow creases in the baked vertex occlusion receive less
    // sky reflection. Keep the sculpted edges visible under direct light.
    material.clearcoat *= mix(.31,1.,recess);
    material.clearcoatRoughness += .055*(1.-recess);
#endif
