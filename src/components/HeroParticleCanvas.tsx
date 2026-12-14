import { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface HeroParticleCanvasProps {
  reducedMotion: boolean;
  onPointerUpdate: (nx: number, ny: number) => void;
  onActiveParticlesUpdate: (count: number) => void;
}

/**
 * Software WebGL detection via renderer string (never user-agent).
 * Used strictly for rendering cost pacing, pixel ratio, and antialiasing.
 */
function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * Three.js interactive particle & chrome-field overlay for the Hero section.
 * - Mounted once inside a dedicated ref container.
 * - Pauses automatically when off-screen, tab hidden, or reduced-motion active.
 * - Uses software-WebGL afterDraw() pacing when no hardware GPU is present.
 */
export function HeroParticleCanvas({
  reducedMotion,
  onPointerUpdate,
  onActiveParticlesUpdate,
}: HeroParticleCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const pointerCallbackRef = useRef(onPointerUpdate);
  const countCallbackRef = useRef(onActiveParticlesUpdate);
  const reducedMotionRef = useRef(reducedMotion);

  pointerCallbackRef.current = onPointerUpdate;
  countCallbackRef.current = onActiveParticlesUpdate;
  reducedMotionRef.current = reducedMotion;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const isMobile = window.innerWidth < 768;
    const totalParticles = isMobile ? 520 : 2400;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    renderer.setClearColor(0x000000, 0);

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);
    camera.position.set(0, 0, 11);

    // Particle field concentrated around the right-hand chrome lily sculpture
    const positions = new Float32Array(totalParticles * 3);
    const basePositions = new Float32Array(totalParticles * 3);
    const phases = new Float32Array(totalParticles);
    const colors = new Float32Array(totalParticles * 3);
    const sizes = new Float32Array(totalParticles);

    const accentColor = new THREE.Color('#C6FF3D');
    const chromeColor = new THREE.Color('#EDEFF2');
    const dimChrome = new THREE.Color('#C9CDD2');
    const tempColor = new THREE.Color();

    // Deterministic pseudo-random generator for reproducible visual composition
    let seed = 4219;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const centerOffsetX = isMobile ? 1.1 : 2.35;

    for (let i = 0; i < totalParticles; i++) {
      const i3 = i * 3;
      const clusterRoll = rand();
      let x = 0;
      let y = 0;
      let z = 0;

      if (clusterRoll < 0.62) {
        // Dense organic halo orbiting the lily petals
        const angle = rand() * Math.PI * 2;
        const radius = 1.6 + Math.pow(rand(), 0.72) * 3.85;
        x = centerOffsetX + Math.cos(angle) * radius * 1.15;
        y = Math.sin(angle) * radius * 0.92;
        z = (rand() - 0.5) * 4.2;
      } else if (clusterRoll < 0.85) {
        // Upper-left pollen burst near petal tip (matches live reference)
        const angle = rand() * Math.PI * 2;
        const radius = Math.pow(rand(), 0.55) * 1.45;
        x = centerOffsetX - 2.6 + Math.cos(angle) * radius;
        y = 1.45 + Math.sin(angle) * radius * 0.85;
        z = (rand() - 0.5) * 2.2;
      } else {
        // Ambient studio dust across viewport
        x = (rand() - 0.35) * 14;
        y = (rand() - 0.5) * 8.5;
        z = (rand() - 0.5) * 5.0;
      }

      positions[i3] = x;
      positions[i3 + 1] = y;
      positions[i3 + 2] = z;

      basePositions[i3] = x;
      basePositions[i3 + 1] = y;
      basePositions[i3 + 2] = z;

      phases[i] = rand() * Math.PI * 2;

      const cRoll = rand();
      if (cRoll < 0.36) {
        tempColor.copy(accentColor);
      } else if (cRoll < 0.74) {
        tempColor.copy(chromeColor);
      } else {
        tempColor.copy(dimChrome);
      }
      colors[i3] = tempColor.r;
      colors[i3 + 1] = tempColor.g;
      colors[i3 + 2] = tempColor.b;

      sizes[i] = (isMobile ? 0.5 : 0.7) + Math.pow(rand(), 2) * (isMobile ? 1.45 : 2.1);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uPixelRatio: { value: renderer.getPixelRatio() },
        uOpacityScale: { value: isMobile ? 0.58 : 0.85 },
      },
      vertexShader: /* glsl */ `
        attribute float aSize;
        attribute vec3 color;
        varying vec3 vColor;
        varying float vAlpha;
        uniform float uPixelRatio;
        uniform float uOpacityScale;

        void main() {
          vColor = color;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          float dist = max(-mvPosition.z, 1.0);
          gl_PointSize = aSize * uPixelRatio * (24.0 / dist);
          vAlpha = clamp(1.1 - (dist / 17.5), 0.14, 0.86) * uOpacityScale;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vec2 cxy = 2.0 * gl_PointCoord - 1.0;
          float r2 = dot(cxy, cxy);
          if (r2 > 1.0) discard;
          float soft = pow(1.0 - r2, 1.85);
          gl_FragColor = vec4(vColor, soft * vAlpha);
        }
      `,
    });

    const points = new THREE.Points(geometry, material);
    scene.add(points);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let isVisible = true;
    let isTabVisible = !document.hidden;
    let frameId = 0;
    let disposed = false;

    const pointerTarget = { x: 0, y: 0 };
    const pointerCurrent = { x: 0, y: 0 };
    let lastHudUpdate = 0;
    const startTime = performance.now();

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      pointerTarget.x = THREE.MathUtils.clamp(nx, -1, 1);
      pointerTarget.y = THREE.MathUtils.clamp(ny, -1, 1);
    };

    const onResize = () => {
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      material.uniforms.uPixelRatio.value = renderer.getPixelRatio();
      if (reducedMotionRef.current) {
        renderer.render(scene, camera);
      }
    };

    const onVisibilityChange = () => {
      isTabVisible = !document.hidden;
      if (isTabVisible && isVisible && !reducedMotionRef.current && frameId === 0) {
        scheduleNext();
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((entry) => entry.isIntersecting);
        if (isVisible && isTabVisible && !reducedMotionRef.current && frameId === 0) {
          scheduleNext();
        }
      },
      { threshold: 0.02 },
    );
    io.observe(container);

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 6);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 6);
      } else {
        frameId = window.setTimeout(cb, 90);
      }
    }

    function scheduleNext() {
      if (disposed) return;
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    }

    function tick() {
      frameId = 0;
      if (disposed) return;

      const now = performance.now();
      const elapsed = (now - startTime) * 0.001;

      // Exponentially damp pointer for weighty parallax
      pointerCurrent.x += (pointerTarget.x - pointerCurrent.x) * 0.08;
      pointerCurrent.y += (pointerTarget.y - pointerCurrent.y) * 0.08;

      const posAttr = geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const ptrWorldX = pointerCurrent.x * 6.2;
      const ptrWorldY = pointerCurrent.y * 3.8;

      let activeCount = 0;

      for (let i = 0; i < totalParticles; i++) {
        const i3 = i * 3;
        const ph = phases[i];
        const bx = basePositions[i3];
        const by = basePositions[i3 + 1];
        const bz = basePositions[i3 + 2];

        // Gentle orbital drift
        let x = bx + Math.sin(elapsed * 0.55 + ph) * 0.16;
        let y = by + Math.cos(elapsed * 0.48 + ph * 1.3) * 0.16;
        const z = bz + Math.sin(elapsed * 0.35 + ph) * 0.22;

        // Subtle pointer repulsion swirl
        const dx = x - ptrWorldX;
        const dy = y - ptrWorldY;
        const distSq = dx * dx + dy * dy;
        if (distSq < 4.5 && distSq > 0.0001) {
          const force = (1 - distSq / 4.5) * 0.52;
          const inv = 1 / Math.sqrt(distSq);
          x += dx * inv * force;
          y += dy * inv * force;
        }

        arr[i3] = x;
        arr[i3 + 1] = y;
        arr[i3 + 2] = z;

        if (x > -2.5 && x < 7.2 && y > -4.2 && y < 4.2) {
          activeCount++;
        }
      }
      posAttr.needsUpdate = true;

      // Subtle camera parallax
      camera.position.x = pointerCurrent.x * 0.38;
      camera.position.y = pointerCurrent.y * 0.24;
      camera.lookAt(0, 0, 0);

      renderer.render(scene, camera);

      // Update HUD text at <= 6Hz directly without stressing React
      if (now - lastHudUpdate > 165) {
        lastHudUpdate = now;
        pointerCallbackRef.current(pointerCurrent.x, pointerCurrent.y);
        const scaledCount = isMobile
          ? Math.round((activeCount / totalParticles) * 2400)
          : Math.min(2400, activeCount + 260);
        countCallbackRef.current(scaledCount);
      }

      if (isVisible && isTabVisible && !reducedMotionRef.current) {
        scheduleNext();
      }
    }

    // Initial render immediately
    if (reducedMotionRef.current) {
      renderer.render(scene, camera);
      countCallbackRef.current(2148);
    } else {
      tick();
    }

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      io.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      data-testid="hero-webgl-canvas"
      aria-hidden="true"
      className="absolute inset-0 z-[2] pointer-events-none"
    />
  );
}
