"use client";

import { useEffect, useRef } from "react";

export function Disco() {
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = container.current;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (!node || motion.matches || navigator.hardwareConcurrency < 4) return;
    let stopped = false;
    let destroy = () => {};
    void Promise.all([import("three"), import("three/examples/jsm/environments/RoomEnvironment.js")])
      .then(([T, { RoomEnvironment }]) => {
        if (stopped || motion.matches) return;
        const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
        renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
        const scene = new T.Scene();
        const camera = new T.PerspectiveCamera(36, 1, 0.1, 20);
        camera.position.z = 4.8;
        const environment = new RoomEnvironment();
        const pmrem = new T.PMREMGenerator(renderer);
        const texture = pmrem.fromScene(environment, 0.02);
        environment.dispose();
        pmrem.dispose();
        scene.environment = texture.texture;
        scene.environmentIntensity = 1.6;
        const geometry = new T.BoxGeometry(1, 1, 1);
        const material = new T.MeshStandardMaterial({ metalness: 0.83, roughness: 0.19 });
        // Instance the mirrored facets so even the full globe is one draw call.
        const ball = new T.InstancedMesh(geometry, material, 600);
        const tile = new T.Object3D();
        const colors = [0xffe1b2, 0xfaf1ff, 0xcb94ff, 0x7954cb, 0xff8a58, 0x684bb3, 0xa6e3ff];
        let index = 0;
        for (let row = 1; row < 20; row++) {
          const angle = (row * Math.PI) / 20,
            radius = Math.sin(angle);
          const count = Math.max(5, Math.round(radius * 40));
          for (let col = 0; col < count; col++) {
            const longitude = (col / count) * Math.PI * 2;
            tile.position.set(radius * Math.cos(longitude), Math.cos(angle), radius * Math.sin(longitude));
            tile.lookAt(tile.position.clone().multiplyScalar(2));
            tile.scale.set(0.144, 0.144, 0.04);
            tile.updateMatrix();
            ball.setMatrixAt(index, tile.matrix);
            ball.setColorAt(
              index,
              new T.Color(colors[(row * 11 + col * 5 + Math.floor(col / 3)) % colors.length]),
            );
            index++;
          }
        }
        ball.count = index;
        ball.rotation.z = 0.22;
        scene.add(ball);
        const key = new T.DirectionalLight(0xffeecc, 4.5);
        key.position.set(-2, 3, 3);
        const rim = new T.DirectionalLight(0xffabff, 6);
        rim.position.set(3, -0.5, -1);
        scene.add(key, rim, new T.HemisphereLight(0xffffff, 0x7341d3, 0.95));
        const canvas = renderer.domElement;
        node.appendChild(canvas);
        let visible = false;
        let last = 0;
        let timer = 0;
        let end = 0;
        let target = 0.22;
        const draw = (time: number) => {
          if (!visible || document.hidden || motion.matches || stopped) return;
          if (time - last > 40) {
            ball.rotation.y += Math.min(time - last, 60) * 0.00015;
            ball.rotation.z += (target - ball.rotation.z) * 0.12;
            renderer.render(scene, camera);
            node.dataset.canvas = "ready";
            last = time;
          }
          if (time < end) timer = requestAnimationFrame(draw);
        };
        const wake = () => {
          cancelAnimationFrame(timer);
          if (motion.matches) delete node.dataset.canvas;
          end = performance.now() + 8000;
          timer = requestAnimationFrame(draw);
        };
        const resize = new ResizeObserver(() => {
          const { clientWidth: w, clientHeight: h } = node;
          if (!w || !h) return;
          renderer.setSize(w, h, false);
          camera.aspect = w / h;
          camera.position.z = 4.8 / Math.min(1, camera.aspect * 1.18);
          camera.updateProjectionMatrix();
          wake();
        });
        resize.observe(node);
        const intersection = new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
          wake();
        });
        intersection.observe(node);
        const interact = (event: PointerEvent) => {
          const bounds = node.getBoundingClientRect();
          target = 0.22 + ((event.clientX - bounds.left) / bounds.width - 0.5) * 0.7;
          wake();
        };
        const lost = () => {
          visible = false;
          delete node.dataset.canvas;
        };
        canvas.addEventListener("webglcontextlost", lost);
        node.addEventListener("pointermove", interact);
        document.addEventListener("visibilitychange", wake);
        motion.addEventListener("change", wake);
        destroy = () => {
          cancelAnimationFrame(timer);
          resize.disconnect();
          intersection.disconnect();
          motion.removeEventListener("change", wake);
          document.removeEventListener("visibilitychange", wake);
          node.removeEventListener("pointermove", interact);
          canvas.removeEventListener("webglcontextlost", lost);
          texture.dispose();
          ball.dispose();
          geometry.dispose();
          material.dispose();
          renderer.dispose();
          canvas.remove();
          delete node.dataset.canvas;
        };
      })
      .catch(() => {
        /* CSS fallback remains visible without WebGL. */
      });
    return () => {
      stopped = true;
      destroy();
    };
  }, []);
  return (
    <div className="disco" ref={container} aria-hidden="true">
      <div className="disco-fallback" />
    </div>
  );
}
