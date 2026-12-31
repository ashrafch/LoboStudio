import {
  Color,
  DoubleSide,
  FrontSide,
  Vector2,
  type Material,
  type WebGLProgramParametersWithUniforms,
} from "three";

/** Presentation layer over the unchanged materials: a horizontal cutting
 * plane, a highlighted storey and a paper mist that isolates one floor.
 * Everything is driven by shared uniforms, so no geometry is rebuilt. */
export const cut = {
  uCut: { value: 100 },
  uGlow: { value: 0 },
  uBand: { value: new Vector2(0, 3) },
  uBandAmount: { value: 0 },
  uMist: { value: 0 },
  uMistFrom: { value: 0 },
  uPaper: { value: new Color(0xece7db) },
  uInk: { value: new Color(0x2a2b27) },
  uAccent: { value: new Color(0xd98452) },
};
// These colours are written after the output transform: keep them in sRGB.
for (const key of ["uPaper", "uInk", "uAccent"] as const)
  cut[key].value.convertLinearToSRGB();

const header = /* glsl */ `
varying float vStoreyY;
varying vec3 vStoreyAt;
uniform float uCut, uGlow, uBandAmount, uMist, uMistFrom;
uniform vec2 uBand;
uniform vec3 uPaper, uInk, uAccent;
`;

export type CutRole = "building" | "floor" | "furniture" | "context";

export function applyCutaway(material: Material, role: CutRole) {
  const marked = material.userData as { cutaway?: CutRole };
  if (marked.cutaway) return;
  marked.cutaway = role;
  const before = material.onBeforeCompile;
  const variant = material.customProgramCacheKey();
  material.onBeforeCompile = (
    shader: WebGLProgramParametersWithUniforms,
    renderer,
  ) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, cut);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying float vStoreyY;\nvarying vec3 vStoreyAt;",
      )
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
vec4 storey = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  storey = instanceMatrix * storey;
#endif
vStoreyAt = ( modelMatrix * storey ).xyz;
vStoreyY = vStoreyAt.y;`,
      );
    const body =
      role === "context"
        ? /* glsl */ `
vec3 tone = gl_FragColor.rgb;
tone = mix( tone, mix( vec3( dot( tone, vec3( .3, .59, .11 ) ) ), uPaper, .6 ), uBandAmount * .8 );
gl_FragColor.rgb = mix( tone, uPaper, uMist );`
        : /* glsl */ `
vec3 tone = gl_FragColor.rgb;
if ( ! gl_FrontFacing && uCut < 90. ) tone = ${role === "furniture" ? "mix( uInk, uPaper, .42 )" : "uInk"};
float line = 1. - smoothstep( 0., fwidth( vStoreyY ) * 2.2 + .02, min( abs( vStoreyY - uBand.x ), abs( vStoreyY - uBand.y ) ) );
float inside = smoothstep( uBand.x - .02, uBand.x + .02, vStoreyY ) - smoothstep( uBand.y - .02, uBand.y + .02, vStoreyY );
vec3 rest = mix( vec3( dot( tone, vec3( .3, .59, .11 ) ) ), uPaper, .5 );
tone = mix( tone, mix( mix( tone, rest, .86 ), tone * 1.12 + vec3( .07, .045, .015 ), inside ), uBandAmount );
tone = mix( tone, uAccent, line * uBandAmount );
// The scan line glows on what stands up; roofs and slabs only take a hint.
float upright = 1. - smoothstep( .5, .9, abs( normalize( cross( dFdx( vStoreyAt ), dFdy( vStoreyAt ) ) + vec3( 1e-9 ) ).y ) );
tone = mix( tone, uAccent, smoothstep( uCut - .5, uCut, vStoreyY ) * uGlow * mix( .22, 1., upright ) );
${
  role === "building"
    ? `float low = max( uMistFrom - 3.4, min( 1.9, uMistFrom - .6 ) );
tone = mix( tone, uPaper, uMist * ( 1. - smoothstep( low, max( uMistFrom, low + .01 ), vStoreyY ) ) );`
    : ""
}
gl_FragColor.rgb = tone;`;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\n" + header)
      .replace(
        "#include <clipping_planes_fragment>",
        role === "context"
          ? "#include <clipping_planes_fragment>"
          : "#include <clipping_planes_fragment>\nif ( vStoreyY > uCut ) discard;",
      )
      .replace(
        "#include <dithering_fragment>",
        "#include <dithering_fragment>\n" + body,
      );
  };
  material.customProgramCacheKey = () => `cutaway-${role}-${variant}`;
  if (role !== "context" && !material.transparent) {
    // Back faces seen through the cut become the solid section of the wall.
    material.shadowSide ??= material.side === FrontSide ? FrontSide : null;
    material.side = DoubleSide;
  }
  material.needsUpdate = true;
}
