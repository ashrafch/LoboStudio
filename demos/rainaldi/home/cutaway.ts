import {
  Color,
  DoubleSide,
  FrontSide,
  Vector2,
  Vector4,
  type Material,
  type Texture,
  type WebGLProgramParametersWithUniforms,
} from "three";

/** Presentation layer over the unchanged materials: the section of the open
 * floor, the lid that leaves above it, a highlighted storey, a paper mist and
 * the 360° view of a room projected from its standing point.
 * Everything is driven by shared uniforms, so no geometry is rebuilt. */
export const cut = {
  uCut: { value: 100 },
  /** Everything above this height is the lid; uLid is how much of it is gone. */
  uLidFrom: { value: 100 },
  uLid: { value: 0 },
  uPanoA: { value: null as Texture | null },
  uPanoB: { value: null as Texture | null },
  uPanoAtA: { value: new Vector4(0, 0, 0, 1) },
  uPanoAtB: { value: new Vector4(0, 0, 0, 1) },
  uPano: { value: new Vector2() },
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
uniform float uCut, uLid, uLidFrom, uGlow, uBandAmount, uMist, uMistFrom;
uniform vec2 uBand;
uniform vec3 uPaper, uInk, uAccent;
`;

/** North sits in the middle of the picture, as room-panos.py renders it. */
export const panoHeader = /* glsl */ `
uniform sampler2D uPanoA, uPanoB;
uniform vec4 uPanoAtA, uPanoAtB; // standing point, and -1 for a mirrored flat
uniform vec2 uPano;
vec4 panoAt( sampler2D view, vec4 at ) {
  vec3 d = normalize( vStoreyAt - at.xyz );
  d.z *= at.w;
  float turn = atan( d.x, - d.z ) / 6.28318530718;
  vec2 uv = vec2( turn + .5, asin( clamp( d.y, -1., 1. ) ) / 3.14159265359 + .5 );
  // The seam at the back must not collapse to the smallest mip level.
  vec2 dx = dFdx( uv ), dy = dFdy( uv );
  dx.x -= floor( dx.x + .5 ); dy.x -= floor( dy.x + .5 );
  return textureGrad( view, uv, dx, dy );
}
`;
export const panoBody = /* glsl */ `
if ( uPano.x + uPano.y > 0. ) {
  vec3 seen = vec3( 0. );
  if ( uPano.x > 0. ) seen += panoAt( uPanoA, uPanoAtA ).rgb * uPano.x;
  if ( uPano.y > 0. ) seen += panoAt( uPanoB, uPanoAtB ).rgb * uPano.y;
  float all = uPano.x + uPano.y;
  gl_FragColor = vec4( mix( gl_FragColor.rgb, seen / all, min( all, 1. ) ), mix( gl_FragColor.a, 1., min( all, 1. ) ) );
}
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
// The setting stays a step quieter than the building.
tone = mix( vec3( dot( tone, vec3( .3, .59, .11 ) ) ), tone, .78 );
tone = mix( tone, mix( vec3( dot( tone, vec3( .3, .59, .11 ) ) ), uPaper, .6 ), uBandAmount * .8 );
gl_FragColor.rgb = mix( tone, uPaper, uMist );
${panoBody}`
        : /* glsl */ `
vec3 tone = gl_FragColor.rgb;
if ( ! gl_FrontFacing && vStoreyY < uLidFrom && uCut < 90. ) tone = ${role === "furniture" ? "mix( uInk, uPaper, .42 )" : "uInk"};
// 1 on the footprint, 0 on the plot's boundary walls.
float own = 1. - smoothstep( 0., .3, max( abs( vStoreyAt.x - .4 ) - 8.8, abs( vStoreyAt.z + 1.55 ) - 12.7 ) );
float line = own * ( 1. - smoothstep( 0., fwidth( vStoreyY ) * 2.2 + .02, min( abs( vStoreyY - uBand.x ), abs( vStoreyY - uBand.y ) ) ) );
float inside = own * ( smoothstep( uBand.x - .02, uBand.x + .02, vStoreyY ) - smoothstep( uBand.y - .02, uBand.y + .02, vStoreyY ) );
vec3 rest = mix( vec3( dot( tone, vec3( .3, .59, .11 ) ) ), uPaper, .5 );
tone = mix( tone, mix( mix( tone, rest, .86 ), tone * 1.12 + vec3( .07, .045, .015 ), inside ), uBandAmount );
tone = mix( tone, uAccent, line * uBandAmount );
// The scan line glows on what stands up; roofs and slabs only take a hint.
float upright = 1. - smoothstep( .5, .9, abs( normalize( cross( dFdx( vStoreyAt ), dFdy( vStoreyAt ) ) + vec3( 1e-9 ) ).y ) );
tone = mix( tone, uAccent, smoothstep( uCut - .4, uCut, vStoreyY ) * step( vStoreyY, uLidFrom ) * uGlow * mix( .22, 1., upright ) );
${
  role === "building"
    ? `float low = max( uMistFrom - 3.4, min( 1.9, uMistFrom - .6 ) );
tone = mix( tone, uPaper, uMist * ( 1. - smoothstep( low, max( uMistFrom, low + .01 ), vStoreyY ) ) );
tone = mix( tone, uPaper, uMist * ( 1. - own ) );`
    : ""
}
if ( vStoreyY > uLidFrom ) tone = mix( tone, uPaper, uLid * .7 );
gl_FragColor.rgb = tone;
${panoBody}`;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\n" + header + panoHeader)
      .replace(
        "#include <clipping_planes_fragment>",
        role === "context"
          ? "#include <clipping_planes_fragment>"
          : `#include <clipping_planes_fragment>
if ( vStoreyY > uCut && vStoreyY < uLidFrom ) discard;
if ( vStoreyY > uLidFrom && uLid > 0. && fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) ) < uLid ) discard;`,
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
