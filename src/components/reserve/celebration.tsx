"use client";

import { useEffect, useRef } from "react";
import c from "./reserve.module.css";

/** The CSS ticket remains visible even if WebGL or the optional bundle fails. */
export function Celebration() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (!canvas || motion.matches || navigator.hardwareConcurrency < 4) return;

    let stopped = false;
    let frame = 0;
    let dispose: (() => void) | undefined;
    function stop() {
      stopped = true;
      cancelAnimationFrame(frame);
      dispose?.();
      dispose = undefined;
      motion.removeEventListener("change", stop);
      document.removeEventListener("visibilitychange", stop);
    }
    motion.addEventListener("change", stop);
    document.addEventListener("visibilitychange", stop);
    import("three")
      .then((T) => {
        if (stopped || document.hidden) return stop();
        const gl = canvas.getContext("webgl2", {
          alpha: true,
          powerPreference: "low-power",
        });
        if (!gl) return stop();
        const renderer = new T.WebGLRenderer({
          canvas,
          context: gl,
          alpha: true,
        });
        const w = canvas.clientWidth,
          h = canvas.clientHeight;
        renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
        renderer.setSize(w, h, false);
        const scene = new T.Scene();
        const camera = new T.OrthographicCamera(
          -w / 2,
          w / 2,
          h / 2,
          -h / 2,
          1,
          200,
        );
        camera.position.z = 100;
        const geometry = new T.BoxGeometry(4, 9, 0.6);
        const material = new T.MeshPhongMaterial({
          transparent: true,
          shininess: 65,
        });
        const pieces = new T.InstancedMesh(
          geometry,
          material,
          w < 450 ? 18 : 40,
        );
        // All pieces start outside the view and move into it together.
        pieces.frustumCulled = false;
        dispose = () => {
          canvas.hidden = true;
          pieces.dispose();
          material.dispose();
          geometry.dispose();
          renderer.dispose();
        };
        const light = new T.DirectionalLight(0xfff3cc, 3);
        light.position.set(-2, 2, 3);
        scene.add(
          pieces,
          new T.HemisphereLight(0xffffff, 0xffb36d, 1.6),
          light,
        );
        const flakes = Array.from({ length: pieces.count }, (_, i) => {
          pieces.setColorAt(
            i,
            new T.Color([0xffce38, 0xfffaf1, 0xff9065][i % 3]),
          );
          return {
            side: i % 2 ? 1 : -1,
            speed: 0.02 + Math.random() * 0.14,
            lift: h * (2 + Math.random() * 1.65),
            delay: Math.random() * 0.3,
            spin: 3 + Math.random() * 8,
          };
        });
        const piece = new T.Object3D();
        const start = performance.now();
        const animate = (now: number) => {
          const elapsed = (now - start) / 1000;
          if (elapsed >= 1.7 || gl.isContextLost()) return stop();
          material.opacity = Math.min(0.9, (1.7 - elapsed) * 2);
          flakes.forEach(({ side, speed, lift, delay, spin }, i) => {
            const t = Math.max(0, elapsed - delay);
            piece.position.set(
              side * w * (0.49 - t * speed),
              -h * 0.62 + t * lift - 2.5 * h * t * t,
              Math.sin(t * spin) * 10,
            );
            piece.rotation.set(i + t * spin, t * 6, t * side * spin);
            piece.updateMatrix();
            pieces.setMatrixAt(i, piece.matrix);
          });
          pieces.instanceMatrix.needsUpdate = true;
          renderer.render(scene, camera);
          frame = requestAnimationFrame(animate);
        };
        animate(start);
      })
      .catch(stop);
    return stop;
  }, []);
  return <canvas className={c.shower} ref={ref} aria-hidden="true" />;
}
