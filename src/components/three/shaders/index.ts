export const ambientGradientVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const ambientGradientFragment = /* glsl */ `
  uniform float uTime;
  uniform vec3 uPrimary;
  uniform vec3 uSecondary;
  uniform vec3 uBase;
  uniform float uOpacity;
  varying vec2 vUv;

  float softWave(vec2 p, float t) {
    return sin(p.x * 3.1 + t * 0.45) * cos(p.y * 2.6 - t * 0.35) * 0.5 + 0.5;
  }

  void main() {
    float n = softWave(vUv, uTime);
    float radial = 1.0 - smoothstep(0.1, 0.85, distance(vUv, vec2(0.5, 0.5)));
    vec3 col = mix(uBase, mix(uPrimary, uSecondary, n), radial * 0.55);
    gl_FragColor = vec4(col, radial * uOpacity);
  }
`;

export const technicalGridVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const technicalGridFragment = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 grid = abs(fract(vUv * 24.0 - 0.5) - 0.5) / fwidth(vUv * 24.0);
    float line = min(grid.x, grid.y);
    float mask = 1.0 - min(line, 1.0);
    float fade = 1.0 - smoothstep(0.15, 0.5, distance(vUv, vec2(0.5)));
    float pulse = 0.8 + 0.2 * sin(uTime * 1.2 + vUv.x * 6.0);
    gl_FragColor = vec4(uColor, mask * fade * uOpacity * pulse);
  }
`;

export const particleFlowVertex = /* glsl */ `
  uniform float uTime;
  uniform float uSize;
  attribute float aPhase;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    pos.y += sin(uTime * 0.7 + aPhase * 6.2831) * 0.14;
    pos.x += cos(uTime * 0.45 + aPhase * 6.2831) * 0.09;
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = uSize * (1.0 / max(0.8, -mvPos.z));
    vAlpha = 0.35 + 0.45 * sin(uTime * 1.1 + aPhase * 6.2831);
    gl_Position = projectionMatrix * mvPos;
  }
`;

export const particleFlowFragment = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;

  void main() {
    float d = distance(gl_PointCoord, vec2(0.5));
    if (d > 0.5) discard;
    float soft = 1.0 - smoothstep(0.1, 0.5, d);
    gl_FragColor = vec4(uColor, soft * clamp(vAlpha, 0.1, 0.85));
  }
`;

export const connectionFlowVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const connectionFlowFragment = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec2 vUv;

  void main() {
    float pulse = fract(vUv.x * 2.0 - uTime * 0.85);
    float beam = smoothstep(0.0, 0.25, pulse) * (1.0 - smoothstep(0.25, 0.65, pulse));
    vec3 col = mix(uColorA, uColorB, vUv.x);
    gl_FragColor = vec4(col, 0.2 + beam * 0.75);
  }
`;
