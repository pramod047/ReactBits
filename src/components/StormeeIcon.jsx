import { useEffect, useRef } from 'react';
import { Renderer, Program, Mesh, Triangle, Vec3 } from 'ogl';
import './Orb.css';

export default function Orb({
  hue = 0,
  hoverIntensity = 0,
  rotateOnHover = true,
  forceHoverState = false,
  isAISpeaking = false,
  isUserSpeaking = false,
}) {
  const ctnDom = useRef(null);

  const vert = /* glsl */ `
    precision highp float;
    attribute vec2 position;
    attribute vec2 uv;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position, 0.0, 1.0);
    }
  `;

  const frag = /* glsl */ `
    precision highp float;

    uniform float iTime;
    uniform vec3 iResolution;
    uniform float hue;
    uniform float hover;
    uniform float rot;
    uniform float waveRot;
    uniform float hoverIntensity;
    uniform float isAISpeaking;
    uniform float isUserSpeaking;
    varying vec2 vUv;

    vec3 rgb2yiq(vec3 c) {
      float y = dot(c, vec3(0.299, 0.587, 0.114));
      float i = dot(c, vec3(0.596, -0.274, -0.322));
      float q = dot(c, vec3(0.211, -0.523, 0.312));
      return vec3(y, i, q);
    }

    vec3 yiq2rgb(vec3 c) {
      float r = c.x + 0.956 * c.y + 0.621 * c.z;
      float g = c.x - 0.272 * c.y - 0.647 * c.z;
      float b = c.x - 1.106 * c.y + 1.703 * c.z;
      return vec3(r, g, b);
    }

    vec3 adjustHue(vec3 color, float hueDeg) {
      float hueRad = hueDeg * 3.14159265 / 180.0;
      vec3 yiq = rgb2yiq(color);
      float cosA = cos(hueRad);
      float sinA = sin(hueRad);
      float i = yiq.y * cosA - yiq.z * sinA;
      float q = yiq.y * sinA + yiq.z * cosA;
      yiq.y = i;
      yiq.z = q;
      return yiq2rgb(yiq);
    }

    vec3 hash33(vec3 p3) {
      p3 = fract(p3 * vec3(0.1031, 0.11369, 0.13787));
      p3 += dot(p3, p3.yxz + 19.19);
      return -1.0 + 2.0 * fract(vec3(
        p3.x + p3.y,
        p3.x + p3.z,
        p3.y + p3.z
      ) * p3.zyx);
    }

    float snoise3(vec3 p) {
      const float K1 = 0.333333333;
      const float K2 = 0.166666667;
      vec3 i = floor(p + (p.x + p.y + p.z) * K1);
      vec3 d0 = p - (i - (i.x + i.y + i.z) * K2);
      vec3 e = step(vec3(0.0), d0 - d0.yzx);
      vec3 i1 = e * (1.0 - e.zxy);
      vec3 i2 = 1.0 - e.zxy * (1.0 - e);
      vec3 d1 = d0 - (i1 - K2);
      vec3 d2 = d0 - (i2 - K1);
      vec3 d3 = d0 - 0.5;
      vec4 h = max(0.6 - vec4(
        dot(d0, d0),
        dot(d1, d1),
        dot(d2, d2),
        dot(d3, d3)
      ), 0.0);
      vec4 n = h * h * h * h * vec4(
        dot(d0, hash33(i)),
        dot(d1, hash33(i + i1)),
        dot(d2, hash33(i + i2)),
        dot(d3, hash33(i + 1.0))
      );
      return dot(vec4(31.316), n);
    }

    vec4 extractAlpha(vec3 colorIn) {
      float a = max(max(colorIn.r, colorIn.g), colorIn.b);
      return vec4(colorIn.rgb / (a + 1e-5), a);
    }

    const vec3 baseColor1 = vec3(0.450, 0.380, 0.996); // Less red, more blue-purple
const vec3 baseColor2 = vec3(0.298, 0.760, 0.913); // Keep cyan-blue
const vec3 baseColor3 = vec3(0.162, 0.278, 0.700); // Brighter blue
    const float innerRadius = 0.6;
    const float noiseScale = 0.65;

    float light1(float intensity, float attenuation, float dist) {
      return intensity / (1.0 + dist * attenuation);
    }
    float light2(float intensity, float attenuation, float dist) {
      return intensity / (1.0 + dist * dist * attenuation);
    }

    // THREE MODES: Normal, AI Speaking, User Speaking
    float getWaveformAmplitude(float angle, float time) {
      const float numBars = 2.0;
      
      // Normal mode animation (calm)
      float f1_normal = sin(angle * numBars + time * 3.0);
      float f2_normal = sin(angle * numBars * 0.5 - time * 2.5);
      float f3_normal = sin(angle * numBars * 2.0 + time * 4.0);
      float combined_normal = f1_normal * 0.4 + f2_normal * 0.3 + f3_normal * 0.3;
      float pulse_normal = sin(time * 2.5) * 0.5 + 0.5;
      combined_normal = combined_normal * (0.7 + pulse_normal * 0.3);
      float result_normal = combined_normal * 0.5 + 0.5;
      
      // AI Speaking mode (energetic)
      float bar1 = sin(angle * 4.0 + time * 6.0) * 0.5 + 0.5;
      float bar2 = sin(angle * 6.0 - time * 4.5) * 0.5 + 0.5;
      float bar3 = sin(angle * 8.0 + time * 7.0) * 0.5 + 0.5;
      float variation = sin(angle * 2.0 + time * 3.0) * 0.5 + 0.5;
      float combined_ai = bar1 * 0.35 + bar2 * 0.35 + bar3 * 0.3;
      combined_ai = mix(combined_ai, variation, 0.3);
      float energyPulse = sin(time * 4.0) * 0.5 + 0.5;
      combined_ai = combined_ai * (0.5 + energyPulse * 0.5);
      float result_ai = pow(combined_ai, 0.8);
      
      // User Speaking mode (subtle, almost circular)
      // Very gentle breathing/pulsing effect
      float breathe = sin(time * 1.8) * 0.5 + 0.5; // Slow breathing
      float subtlePulse = sin(time * 3.2) * 0.5 + 0.5; // Gentle pulse
      
      // Minimal variation around the circle
      float subtleVariation = sin(angle * 1.0 + time * 1.5) * 0.05; // Very small
      
      // Keep it mostly at 0.5 (neutral) with tiny variations
      float result_user = 0.5 + breathe * 0.08 + subtlePulse * 0.05 + subtleVariation;
      result_user = clamp(result_user, 0.4, 0.6); // Very constrained range
      
      // Blend between the three states
      // AI speaking takes priority, then user speaking, then normal
      float aiBlend = mix(result_normal, result_ai, isAISpeaking);
      return mix(aiBlend, result_user, isUserSpeaking);
    }

// UPDATED FUNCTION: Fill with more pronounced gradient
vec3 drawWaveFill(vec2 uv, float len, float angle) {
  const float orbEdge = 0.50; 
  const float baseRadius = 0.85;
  
  float waveHeight = mix(
    mix(0.15, 0.22, isAISpeaking),
    0.08,
    isUserSpeaking
  );
  
  float amp = getWaveformAmplitude(angle, iTime);
  float waveRadius = baseRadius + (amp - 0.5) * waveHeight;
  
  if (len < orbEdge || len > waveRadius) {
    return vec3(0.0);
  }
  
  float fillProgress = (len - orbEdge) / (waveRadius - orbEdge);
  fillProgress = smoothstep(0.0, 1.0, fillProgress);
  
  // ENHANCED GRADIENT: Multiple color stops for richer gradient
  vec3 color1 = vec3(0.85, 0.88, 0.98); // Blue-tinted light (inner)
vec3 color2 = vec3(0.70, 0.75, 0.95); // Light blue (middle)  
vec3 color3 = vec3(0.55, 0.65, 0.92); // Medium blue (outer)
  
  // Create multi-stop gradient
  vec3 fillColor;
  if (fillProgress < 0.5) {
    fillColor = mix(color1, color2, fillProgress * 2.0);
  } else {
    fillColor = mix(color2, color3, (fillProgress - 0.5) * 2.0);
  }
  
  // Add angular gradient variation
  float angleGradient = sin(angle * 3.0 + iTime * 1.5) * 0.5 + 0.5;
  fillColor = mix(fillColor, color2, angleGradient * 0.3);
  
  float radialVariation = sin(angle * 8.0 + iTime * 2.0) * 0.5 + 0.5;
  radialVariation = mix(0.85, 1.0, radialVariation);
  
  float breathe = sin(iTime * 2.5) * 0.5 + 0.5;
  float breatheIntensity = mix(
    mix(0.1, 0.2, isAISpeaking),
    0.05,
    isUserSpeaking
  );
  
  float fadeIn = smoothstep(orbEdge, orbEdge + 0.15, len);
  float fadeOut = smoothstep(waveRadius, waveRadius - 0.05, len);
  float alpha = fadeIn * fadeOut;
  
  float fillOpacity = mix(0.12, 0.20, breathe * breatheIntensity);
  
  return fillColor * alpha * fillOpacity * radialVariation;
}

// NEW SECOND FILL: Different structure, less height, new colors
vec3 drawSecondaryFill(vec2 uv, float len, float angle) {
  const float orbEdge = 0.52; // Slightly different start point
  const float baseRadius = 0.82; // Slightly smaller radius
  
  // LESS HEIGHT than primary fill
  float waveHeight = mix(
    mix(0.10, 0.15, isAISpeaking), // Reduced from 0.15, 0.22
    0.05, // Reduced from 0.08
    isUserSpeaking
  );
  
  // DIFFERENT STRUCTURE: Use different frequency patterns
  float amp = sin(angle * 3.0 + iTime * 2.0) * 0.3 + 
              sin(angle * 5.0 - iTime * 3.5) * 0.2 +
              sin(angle * 7.0 + iTime * 1.5) * 0.1 + 0.5;
  amp = clamp(amp, 0.3, 0.7);
  
  float waveRadius = baseRadius + (amp - 0.5) * waveHeight;
  
  if (len < orbEdge || len > waveRadius) {
    return vec3(0.0);
  }
  
  float fillProgress = (len - orbEdge) / (waveRadius - orbEdge);
  fillProgress = smoothstep(0.0, 1.0, fillProgress);
  
  // NEW COLORS: 162, 135, 250 (purple) and 153, 247, 255 (cyan)
  vec3 colorPurple = vec3(0.635, 0.529, 0.980); // RGB(162, 135, 250)
  vec3 colorCyan = vec3(0.600, 0.969, 1.000);   // RGB(153, 247, 255)
  
  // Gradient between purple and cyan
  vec3 fillColor = mix(colorPurple, colorCyan, fillProgress);
  
  // Add some variation based on angle for interest
  float colorShift = sin(angle * 4.0 - iTime * 1.8) * 0.5 + 0.5;
  fillColor = mix(fillColor, colorCyan, colorShift * 0.2);
  
  // Different breathing pattern (opposite phase)
  float breathe = sin(iTime * 2.0 + 3.14) * 0.5 + 0.5; // Phase shifted
  
  float fadeIn = smoothstep(orbEdge, orbEdge + 0.12, len);
  float fadeOut = smoothstep(waveRadius, waveRadius - 0.08, len);
  float alpha = fadeIn * fadeOut;
  
  // LOWER OPACITY as requested
  float fillOpacity = mix(0.20, 0.30, breathe * 0.5); // Lower than primary fill
  
  return fillColor * alpha * fillOpacity;
}
  
    vec4 draw(vec2 uv, vec2 waveUv) {
      const float orbScale = 1.3;
      vec2 orbUv = uv * orbScale;
      
      vec3 color1 = adjustHue(baseColor1, hue);
      vec3 color2 = adjustHue(baseColor2, hue);
      vec3 color3 = adjustHue(baseColor3, hue);
      
      float ang = atan(orbUv.y, orbUv.x);
      float len = length(orbUv);
      float invLen = len > 0.0 ? 1.0 / len : 0.0;
      
      // User speaking: slower, subtle noise animation
      float noiseSpeed = mix(
        mix(0.5, 1.5, isAISpeaking),
        0.7, // User speaking - gentle speed
        isUserSpeaking
      );
      float n0 = snoise3(vec3(orbUv * noiseScale, iTime * noiseSpeed)) * 0.5 + 0.5;
      float r0 = mix(mix(innerRadius, 1.0, 0.4), mix(innerRadius, 1.0, 0.6), n0);
      float d0 = distance(orbUv, (r0 * invLen) * orbUv);
      float v0 = light1(1.0, 10.0, d0);
      v0 *= smoothstep(r0 * 1.05, r0, len);
      
      // User speaking: moderate color rotation
      float colorSpeed = mix(
        mix(2.0, 4.0, isAISpeaking),
        2.5, // User speaking - moderate
        isUserSpeaking
      );
      float cl = cos(ang + iTime * colorSpeed) * 0.5 + 0.5;
      
      float a = iTime * -1.0;
      vec2 pos = vec2(cos(a), sin(a)) * r0;
      float d = distance(orbUv, pos);
      
      // User speaking: moderate light intensity
      float lightIntensity = mix(
        mix(1.5, 2.5, isAISpeaking),
        1.8, // User speaking - moderate
        isUserSpeaking
      );
      float v1 = light2(lightIntensity, 5.0, d);
      v1 *= light1(1.0, 50.0, d0);
      
      float v2 = smoothstep(1.0, mix(innerRadius, 1.0, n0 * 0.5), len);
      float v3 = smoothstep(innerRadius, mix(innerRadius, 1.0, 0.5), len);
      
      vec3 col = mix(color1, color2, cl);
      col = mix(color3, col, v0);
      col = (col + v1) * v2 * v3;
      col = clamp(col, 0.0, 1.0);
      
      float orbBrightness = mix(
        mix(0.6, 0.9, isAISpeaking),
        0.7, // User speaking - moderate
        isUserSpeaking
      );
      col *= orbBrightness;

      col *= 0.55;
      
      float pulseSpeed = mix(8.0, 4.0, isUserSpeaking); // Slower when user speaks
      float pulseAmount = mix(0.1 * isAISpeaking, 0.05, isUserSpeaking); // Gentler
      float speakingPulse = sin(iTime * pulseSpeed) * pulseAmount * max(isAISpeaking, isUserSpeaking);
      col *= (1.0 + speakingPulse);
      
      float waveAng = atan(waveUv.y, waveUv.x);
      float waveLen = length(waveUv);
      
      // --- CHANGED HERE: Removed the waveform line, only kept the fill ---
      vec3 waveFill = drawWaveFill(waveUv, waveLen, waveAng);
      col += waveFill;
      
      return extractAlpha(col);
    }

    vec4 mainImage(vec2 fragCoord) {
      vec2 center = iResolution.xy * 0.5;
      float size = min(iResolution.x, iResolution.y);
      vec2 uv = (fragCoord - center) / size * 2.0;
      
      float angle = rot;
      float s = sin(angle);
      float c = cos(angle);
      vec2 orbUv = vec2(c * uv.x - s * uv.y, s * uv.x + c * uv.y);
      
      float waveAngle = waveRot;
      float ws = sin(waveAngle);
      float wc = cos(waveAngle);
      vec2 waveUv = vec2(wc * uv.x - ws * uv.y, ws * uv.x + wc * uv.y);
      
      orbUv.x += hover * hoverIntensity * 0.1 * sin(orbUv.y * 10.0 + iTime);
      orbUv.y += hover * hoverIntensity * 0.1 * sin(orbUv.x * 10.0 + iTime);
      
      waveUv.x += hover * hoverIntensity * 0.1 * sin(waveUv.y * 10.0 + iTime);
      waveUv.y += hover * hoverIntensity * 0.1 * sin(waveUv.x * 10.0 + iTime);
      
      return draw(orbUv, waveUv);
    }

    void main() {
      vec2 fragCoord = vUv * iResolution.xy;
      vec4 col = mainImage(fragCoord);
      gl_FragColor = vec4(col.rgb * col.a, col.a);
    }
  `;

  useEffect(() => {
    const container = ctnDom.current;
    if (!container) return;

    const renderer = new Renderer({ alpha: true, premultipliedAlpha: true });
    const gl = renderer.gl;
    gl.clearColor(0, 0, 0, 0);
    container.appendChild(gl.canvas);

    const geometry = new Triangle(gl);
    const program = new Program(gl, {
      vertex: vert,
      fragment: frag,
      uniforms: {
        iTime: { value: 0 },
        iResolution: {
          value: new Vec3(
            gl.canvas.width,
            gl.canvas.height,
            gl.canvas.width / gl.canvas.height
          ),
        },
        hue: { value: hue },
        hover: { value: 0 },
        rot: { value: 0 },
        waveRot: { value: 0 },
        hoverIntensity: { value: hoverIntensity },
        isAISpeaking: { value: 0 },
        isUserSpeaking: { value: 0 },
      },
    });

    const mesh = new Mesh(gl, { geometry, program });

    function resize() {
      if (!container) return;
      const dpr = window.devicePixelRatio || 1;
      const width = container.clientWidth;
      const height = container.clientHeight;
      renderer.setSize(width * dpr, height * dpr);
      gl.canvas.style.width = width + 'px';
      gl.canvas.style.height = height + 'px';
      program.uniforms.iResolution.value.set(
        gl.canvas.width,
        gl.canvas.height,
        gl.canvas.width / gl.canvas.height
      );
    }
    window.addEventListener('resize', resize);
    resize();

    let targetHover = 0;
    let lastTime = 0;
    let currentRot = 0;
    let currentWaveRot = 0;

    const rotationSpeed = 0.6;
    const waveRotationSpeed = 0.9;
    const aiSpeakingRotationMultiplier = 1.5;
    const userSpeakingRotationMultiplier = 1.2;

    const handleMouseMove = (e) => {
      const rect = container.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const width = rect.width;
      const height = rect.height;
      const size = Math.min(width, height);
      const centerX = width / 2;
      const centerY = height / 2;
      const uvX = ((x - centerX) / size) * 2.0;
      const uvY = ((y - centerY) / size) * 2.0;

      if (Math.sqrt(uvX * uvX + uvY * uvY) < 0.8) {
        targetHover = 1;
      } else {
        targetHover = 0;
      }
    };

    const handleMouseLeave = () => {
      targetHover = 0;
    };

    container.addEventListener('mousemove', handleMouseMove);
    container.addEventListener('mouseleave', handleMouseLeave);

    let rafId;
    const update = (t) => {
      rafId = requestAnimationFrame(update);
      const dt = (t - lastTime) * 0.001;
      lastTime = t;
      program.uniforms.iTime.value = t * 0.001;
      program.uniforms.hue.value = hue;
      program.uniforms.hoverIntensity.value = hoverIntensity;

      const targetAISpeaking = isAISpeaking ? 1 : 0;
      program.uniforms.isAISpeaking.value +=
        (targetAISpeaking - program.uniforms.isAISpeaking.value) * 0.15;

      const targetUserSpeaking = isUserSpeaking ? 1 : 0;
      program.uniforms.isUserSpeaking.value +=
        (targetUserSpeaking - program.uniforms.isUserSpeaking.value) * 0.15;

      const effectiveHover = forceHoverState ? 1 : targetHover;
      program.uniforms.hover.value +=
        (effectiveHover - program.uniforms.hover.value) * 0.1;

      let currentRotSpeed = rotationSpeed;
      let currentWaveRotSpeed = waveRotationSpeed;

      if (isAISpeaking) {
        currentRotSpeed *= aiSpeakingRotationMultiplier;
        currentWaveRotSpeed *= aiSpeakingRotationMultiplier;
      } else if (isUserSpeaking) {
        currentRotSpeed *= userSpeakingRotationMultiplier;
        currentWaveRotSpeed *= userSpeakingRotationMultiplier;
      }

      if (rotateOnHover && effectiveHover > 0.5) {
        currentRot += dt * currentRotSpeed;
        currentWaveRot += dt * currentWaveRotSpeed;
      }
      program.uniforms.rot.value = currentRot;
      program.uniforms.waveRot.value = currentWaveRot;

      const parentEl = container.parentElement;
      if (parentEl && !parentEl.classList.contains('orb-animate')) {
        parentEl.classList.add('orb-animate');
      }
      if (parentEl) {
        const time = t * 0.001;
        const maskSize = container.clientWidth || parentEl.clientWidth || 0;
        const baseRadius = maskSize * 0.36;

        let sizeIntensity = 0.12;
        if (isAISpeaking) sizeIntensity = 0.18;
        else if (isUserSpeaking) sizeIntensity = 0.14;

        const sizes = [
          0.48 + sizeIntensity * Math.abs(Math.sin(time * 0.9 + 0.3)),
          0.36 + (sizeIntensity + 0.02) * Math.abs(Math.sin(time * 1.3 + 1.0)),
          0.56 + (sizeIntensity - 0.02) * Math.abs(Math.sin(time * 0.7 + 2.1)),
        ];

        let opIntensity = 0.05;
        if (isAISpeaking) opIntensity = 0.08;
        else if (isUserSpeaking) opIntensity = 0.06;

        const ops = [
          0.72 + opIntensity * Math.sin(time * 0.8 + 0.1),
          0.7 + opIntensity * Math.sin(time * 1.1 + 1.3),
          0.74 + (opIntensity - 0.01) * Math.sin(time * 0.6 + 2.7),
        ];

        function drift(
          tVal,
          freqA,
          ampA,
          freqB = 0.37 * freqA,
          ampB = 0.42 * ampA
        ) {
          let speedMult = 1.0;
          if (isAISpeaking) speedMult = 1.5;
          else if (isUserSpeaking) speedMult = 1.2;

          return (
            Math.sin(tVal * freqA * speedMult) * ampA +
            Math.sin(tVal * freqB * speedMult) * ampB
          );
        }

        const offsets = [0, 1, 2].map((i) => {
          const radiusFactor = 0.32 + 0.13 * i;
          const dist = baseRadius * radiusFactor;
          const freqX = 0.9 + i * 0.22;
          const freqY = 1.05 + i * 0.18;
          const ampX = dist;
          const ampY = dist * (0.6 + 0.08 * i);

          return {
            x: drift(time + i * 1.73, freqX, ampX),
            y: drift(time + i * 2.17, freqY, ampY),
            s: sizes[i],
            o: ops[i],
          };
        });

        if (!parentEl._prevOffsets) parentEl._prevOffsets = offsets;
        const smoothFactor = 0.14;
        const smoothed = offsets.map((off, i) => {
          const prev = parentEl._prevOffsets[i] || {
            x: 0,
            y: 0,
            s: off.s,
            o: off.o,
          };
          return {
            x: prev.x + (off.x - prev.x) * smoothFactor,
            y: prev.y + (off.y - prev.y) * smoothFactor,
            s: prev.s + (off.s - prev.s) * smoothFactor,
            o: prev.o + (off.o - prev.o) * smoothFactor,
          };
        });
        parentEl._prevOffsets = smoothed;

        const minOpacity = 0.18;
        const clampOpacity = (v) => Math.min(1, Math.max(minOpacity, v));

        parentEl.style.setProperty('--gx-1', `${Math.round(smoothed[0].x)}px`);
        parentEl.style.setProperty('--gy-1', `${Math.round(smoothed[0].y)}px`);
        parentEl.style.setProperty(
          '--gsize-1',
          `${Math.round(smoothed[0].s * 120)}%`
        );
        parentEl.style.setProperty(
          '--gop-1',
          clampOpacity(smoothed[0].o).toFixed(2)
        );

        parentEl.style.setProperty('--gx-2', `${Math.round(smoothed[1].x)}px`);
        parentEl.style.setProperty('--gy-2', `${Math.round(smoothed[1].y)}px`);
        parentEl.style.setProperty(
          '--gsize-2',
          `${Math.round(smoothed[1].s * 120)}%`
        );
        parentEl.style.setProperty(
          '--gop-2',
          clampOpacity(smoothed[1].o).toFixed(2)
        );

        parentEl.style.setProperty('--gx-3', `${Math.round(smoothed[2].x)}px`);
        parentEl.style.setProperty('--gy-3', `${Math.round(smoothed[2].y)}px`);
        parentEl.style.setProperty(
          '--gsize-3',
          `${Math.round(smoothed[2].s * 120)}%`
        );
        parentEl.style.setProperty(
          '--gop-3',
          clampOpacity(smoothed[2].o).toFixed(2)
        );
        parentEl.style.setProperty(
          '--cx-1',
          `${50 + Math.sin(time * 1.3) * 18}%`
        );
        parentEl.style.setProperty(
          '--cy-1',
          `${50 + Math.cos(time * 1.9) * 18}%`
        );

        parentEl.style.setProperty(
          '--cx-2',
          `${50 + Math.sin(time * 1.6 + 1.2) * 22}%`
        );
        parentEl.style.setProperty(
          '--cy-2',
          `${50 + Math.cos(time * 1.1 + 0.7) * 22}%`
        );

        parentEl.style.setProperty(
          '--cx-3',
          `${50 + Math.sin(time * 0.9 + 2.1) * 26}%`
        );
        parentEl.style.setProperty(
          '--cy-3',
          `${50 + Math.cos(time * 1.4 + 0.4) * 26}%`
        );
      }

      renderer.render({ scene: mesh });
    };
    rafId = requestAnimationFrame(update);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      container.removeEventListener('mousemove', handleMouseMove);
      container.removeEventListener('mouseleave', handleMouseLeave);
      container.removeChild(gl.canvas);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      if (ctnDom.current?.parentElement?.classList.contains('orb-animate')) {
        ctnDom.current.parentElement.classList.remove('orb-animate');
      }
    };
  }, [
    hue,
    hoverIntensity,
    rotateOnHover,
    forceHoverState,
    isAISpeaking,
    isUserSpeaking,
  ]);

  return <div ref={ctnDom} className='orb-container' />;
}
