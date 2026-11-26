// Reptile skin snippets shared by the dinosaur coats: scale mosaics and dorsal banding (GLSL).
export const scales = (f, depth, band) => `
  vec2 wA = worley(P*${f.toFixed(2)}+vec3(1.7));
  float scl = smoothstep(0.0, 0.28, wA.y - wA.x);
  float scl2 = smoothstep(0.22, 0.5, vn(P*${(f * 5.2).toFixed(2)}+vec3(9.1)));
  float skin = mix(1.0, scl, 0.8*fMid) * mix(1.0, scl2, 0.5*fHi);
  gH = (skin - 1.0) * ${depth.toFixed(2)} + (vn(P*${(f * 0.8).toFixed(2)})-0.5)*0.2*fMid;
  float mott = fbm3(P*${(f * 0.18).toFixed(2)}+3.0);
  diffuseColor.rgb *= (0.62 + 0.46*skin) * (0.78 + 0.5*mott);
  ${band}
  shade = 1.0;`;

export const bands = (freq, strength, axis = 'P.x') => `
  float wob = fbm3(P*1.3)*3.0;
  float bnd = smoothstep(0.58, 0.8, 0.5+0.5*sin(${axis}*${freq.toFixed(2)} + wob)) * smoothstep(-0.2, 0.6, vObjN.y);
  diffuseColor.rgb *= 1.0 - ${strength.toFixed(2)}*bnd;`;

