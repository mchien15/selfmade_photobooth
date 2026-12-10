// GLSL ES 3.0 sources for the pipeline. The smoothing idea (a = var / (var + eps), q = a*I + (1-a)*mean)
// follows GPUPixel (Apache-2.0); the YCbCr skin mask follows obs-beauty-filter (MIT). The code is written fresh.

/** Full-screen triangle from gl_VertexID. vUv has v = 0 at the bottom row of the render target. */
export const VERT = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

const HEAD = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
`

/** Crop, mirror, and blend the person over the backdrop. Alpha = person mask (1 when there is no backdrop). */
export const COMPOSE = HEAD + `
uniform sampler2D uSource;
uniform sampler2D uMask;
uniform sampler2D uBackdrop;
uniform vec4 uCrop;   // x, y, w, h as 0-1 of the source frame
uniform bool uMirror;
uniform bool uBlend;
uniform bool uDefringe;   // saved photos only
uniform vec2 uMaskTexel;  // 1 / mask size
uniform vec4 uMaskRect;   // part of the source frame the mask covers, x y w h as 0-1
// Joint bilateral upsample: the 3x3 mask taps count more where the photo's luma matches the center pixel, so the cutout edge follows the photo edge, not the mask blocks.
float cutout(vec2 s) {
  float lc = dot(texture(uSource, s).rgb, vec3(0.299, 0.587, 0.114));
  float sum = 0.0, weights = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 q = s + vec2(float(x), float(y)) * uMaskTexel;
    float d = dot(texture(uSource, q).rgb, vec3(0.299, 0.587, 0.114)) - lc;
    float w = exp(-d * d * 50.0);
    sum += texture(uMask, (q - uMaskRect.xy) / uMaskRect.zw).r * w;
    weights += w;
  }
  return sum / weights;
}
// Blur fusion (Forte, 2021): estimate the person's own colour from nearby opaque pixels, so soft edge pixels do not carry the room colour into the new backdrop.
vec3 defringe(vec2 s, vec3 c, float a) {
  vec3 fSum = vec3(0.0), bSum = vec3(0.0);
  float fw = 0.0, bw = 0.0;
  for (int y = -3; y <= 3; y++) for (int x = -3; x <= 3; x++) {
    vec2 q = s + vec2(float(x), float(y)) * uMaskTexel * 2.0;
    vec3 col = texture(uSource, q).rgb;
    float al = texture(uMask, (q - uMaskRect.xy) / uMaskRect.zw).r;
    fSum += col * al; fw += al;
    bSum += col * (1.0 - al); bw += 1.0 - al;
  }
  vec3 f = fw > 0.001 ? fSum / fw : c;
  vec3 b = bw > 0.001 ? bSum / bw : c;
  return clamp(f + a * (c - a * f - (1.0 - a) * b), 0.0, 1.0);
}
void main() {
  vec2 t = vec2(uMirror ? 1.0 - vUv.x : vUv.x, 1.0 - vUv.y);
  vec2 s = uCrop.xy + t * uCrop.zw;
  vec3 person = texture(uSource, s).rgb;
  if (!uBlend) { outColor = vec4(person, 1.0); return; }
  float m = smoothstep(0.3, 0.7, cutout(s));
  if (uDefringe) person = defringe(s, person, m);
  vec3 back = texture(uBackdrop, vec2(vUv.x, 1.0 - vUv.y)).rgb;
  outColor = vec4(mix(back, person, m), m);
}`

/** Quarter-size copy: four bilinear taps, each a 2x2 average, make a 4x4 box. */
export const REDUCE = HEAD + `
uniform sampler2D uTex;
uniform vec2 uTexel;  // 1 / source size
void main() {
  vec3 c = texture(uTex, vUv + uTexel * vec2(-1.0, -1.0)).rgb + texture(uTex, vUv + uTexel * vec2(1.0, -1.0)).rgb
         + texture(uTex, vUv + uTexel * vec2(-1.0, 1.0)).rgb + texture(uTex, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  outColor = vec4(c * 0.25, 1.0);
}`

/** 9-tap gaussian along uStep (a uv step per tap, so the radius is a ratio of image width at any size). */
export const BLUR = HEAD + `
uniform sampler2D uTex;
uniform vec2 uStep;
void main() {
  float w[5] = float[](0.2270270270, 0.1945945946, 0.1216216216, 0.0540540541, 0.0162162162);
  vec3 c = texture(uTex, vUv).rgb * w[0];
  for (int i = 1; i < 5; i++) {
    c += (texture(uTex, vUv + uStep * float(i)).rgb + texture(uTex, vUv - uStep * float(i)).rgb) * w[i];
  }
  outColor = vec4(c, 1.0);
}`

/** Holiday glow ("Den lung linh"): bright spots above `threshold`, blurred by `sigma` (ratio of image width), screened in `color`. */
export const HOLIDAY_GLOW = { threshold: 0.8, sigma: 0.02, color: [1.0, 0.851, 0.627], strength: 0.35 } as const

/** Bright-spot mask at quarter size; the blur pass then spreads it. */
export const BRIGHT = HEAD + `
uniform sampler2D uTex;
void main() {
  float l = dot(texture(uTex, vUv).rgb, vec3(0.299, 0.587, 0.114));
  outColor = vec4(vec3(smoothstep(${HOLIDAY_GLOW.threshold}, 1.0, l)), 1.0);
}`

/** Variance is stored times VAR_SCALE so it fits an 8-bit texture. */
export const VAR_SCALE = 16

export const VARIANCE = HEAD + `
uniform sampler2D uImage;
uniform sampler2D uMean;
void main() {
  vec3 d = texture(uImage, vUv).rgb - texture(uMean, vUv).rgb;
  outColor = vec4(min(d * d * ${VAR_SCALE}.0, 1.0), 1.0);
}`

export const MAIN = HEAD + `
uniform sampler2D uImage;   // rgb = composite, a = person mask
uniform sampler2D uMean;
uniform sampler2D uVar;
uniform sampler2D uLut;     // 256x1 tone curve
uniform sampler2D uGlowTex; // blurred bright-spot mask
uniform bool uHolidayGlow;
uniform bool uFlipY;        // export target is read back top row first
uniform float uSmooth;      // 0-0.65
uniform float uEps;
uniform float uSkinLift;
uniform vec2 uEdgeStep;     // uv step of the Sobel taps, 1/640 of the width
uniform float uTemp, uTint, uSat, uRedPink, uVibrance;
uniform vec3 uShadowTone, uHighlightTone;
uniform bool uMono;
uniform float uGrain, uVignette, uGlow, uHalation;
uniform float uAspect;      // width / height

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

float skinMask(vec3 c) {    // YCbCr BT.601, soft edges
  float cb = -0.1687 * c.r - 0.3313 * c.g + 0.5 * c.b + 0.5;
  float cr =  0.5 * c.r - 0.4187 * c.g - 0.0813 * c.b + 0.5;
  return smoothstep(0.272, 0.332, cb) * (1.0 - smoothstep(0.468, 0.528, cb))
       * smoothstep(0.492, 0.552, cr) * (1.0 - smoothstep(0.648, 0.708, cr));
}

float edgeAmount(vec2 uv) {  // Sobel on luma
  vec2 s = uEdgeStep;
  float tl = luma(texture(uImage, uv + s * vec2(-1.0, 1.0)).rgb), t = luma(texture(uImage, uv + s * vec2(0.0, 1.0)).rgb), tr = luma(texture(uImage, uv + s * vec2(1.0, 1.0)).rgb);
  float l = luma(texture(uImage, uv + s * vec2(-1.0, 0.0)).rgb), r = luma(texture(uImage, uv + s * vec2(1.0, 0.0)).rgb);
  float bl = luma(texture(uImage, uv + s * vec2(-1.0, -1.0)).rgb), b = luma(texture(uImage, uv + s * vec2(0.0, -1.0)).rgb), br = luma(texture(uImage, uv + s * vec2(1.0, -1.0)).rgb);
  vec2 g = vec2((tr + 2.0 * r + br) - (tl + 2.0 * l + bl), (tl + 2.0 * t + tr) - (bl + 2.0 * b + br));
  return smoothstep(0.25, 0.8, length(g));
}

vec3 curve(vec3 c) {
  vec3 p = clamp(c, 0.0, 1.0) * (255.0 / 256.0) + 0.5 / 256.0;
  return vec3(texture(uLut, vec2(p.r, 0.5)).r, texture(uLut, vec2(p.g, 0.5)).r, texture(uLut, vec2(p.b, 0.5)).r);
}

float hue(vec3 c) {
  float mx = max(c.r, max(c.g, c.b)), d = mx - min(c.r, min(c.g, c.b));
  if (d < 1e-4) return 0.0;
  float h = mx == c.r ? mod((c.g - c.b) / d, 6.0) : mx == c.g ? (c.b - c.r) / d + 2.0 : (c.r - c.g) / d + 4.0;
  return h / 6.0;
}

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main() {
  vec2 uv = vec2(vUv.x, uFlipY ? 1.0 - vUv.y : vUv.y);
  vec4 px = texture(uImage, uv);
  vec3 c = px.rgb;

  if (uSmooth > 0.0 || uSkinLift > 0.0) {
    float skin = skinMask(c) * px.a;
    if (uSmooth > 0.0) {
      vec3 mean = texture(uMean, uv).rgb;
      vec3 v = texture(uVar, uv).rgb / ${VAR_SCALE}.0;
      vec3 a = v / (v + uEps);
      c = mix(c, a * c + (1.0 - a) * mean, uSmooth * skin * (1.0 - edgeAmount(uv)));
    }
    c += c * uSkinLift * skin;
  }

  if (uMono) c = vec3(dot(c, vec3(0.45, 0.45, 0.10)));
  c = curve(c);

  c.r += uTemp * 0.004; c.b -= uTemp * 0.004;
  c.g -= uTint * 0.004;
  float L = luma(c);
  c += uShadowTone / 255.0 * (1.0 - L) * (1.0 - L) + uHighlightTone / 255.0 * L * L;

  float hd = abs(fract(hue(c) - 0.986 + 0.5) - 0.5);   // distance from 355 degrees
  float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
  float chroma = smoothstep(0.03, 0.15, mx - mn);
  float redPink = (1.0 - smoothstep(0.06, 0.09, hd)) * chroma;
  float sat = 1.0 + (uSat + uRedPink * redPink) / 100.0 + uVibrance / 100.0 * (1.0 - (mx - mn) / max(mx, 1e-3));
  L = luma(c);
  c = L + (c - L) * max(sat, 0.0);

  if (uGlow > 0.0 || uHalation > 0.0) {
    vec3 blur = texture(uMean, uv).rgb;
    float lb = luma(blur);
    c = 1.0 - (1.0 - c) * (1.0 - blur * smoothstep(0.75, 1.0, lb) * uGlow);
    c += vec3(1.0, 0.35, 0.15) * smoothstep(0.85, 1.0, lb) * uHalation;
  }

  if (uHolidayGlow) {
    vec3 tint = vec3(${HOLIDAY_GLOW.color.map((v) => v.toFixed(3)).join(', ')});
    c = 1.0 - (1.0 - c) * (1.0 - tint * texture(uGlowTex, uv).r * ${HOLIDAY_GLOW.strength.toFixed(2)});
  }

  if (uGrain > 0.0) {
    float g = hash(floor(uv * vec2(1333.0, 1333.0 / uAspect))) - 0.5;
    L = luma(c);
    c += g * (uGrain / 0.2887) * 4.0 * L * (1.0 - L);
  }
  if (uVignette > 0.0) {
    c *= 1.0 - uVignette * smoothstep(0.5, 1.0, length(uv - 0.5) * 1.414);
  }
  outColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`
