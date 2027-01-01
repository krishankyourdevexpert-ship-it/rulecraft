"use client";

import { useEffect, useRef, useState } from "react";
import { CATEGORIES, CATEGORY_META, type Category, type StandardEntry } from "@/lib/types";
import { loadThree } from "./loadThree";

const PRIORITY_COLORS = { critical: 0xfb7185, high: 0xfbbf24, normal: 0x818cf8 } as const;
const RING_RADIUS = 4.4;
const SLAB_STEP = 0.2;
const MAX_STACK_HEIGHT = 3.2;

interface RuleStack3DProps {
  entries: StandardEntry[];
  selected: Category | "all";
  onSelect: (category: Category | "all") => void;
}

type Scene = {
  update: (entries: StandardEntry[], selected: Category | "all") => void;
  dispose: () => void;
};

export function RuleStack3D({ entries, selected, onSelect }: RuleStack3DProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const labelRefs = useRef(new Map<Category, HTMLButtonElement>());
  const sceneRef = useRef<Scene | null>(null);
  const dataRef = useRef({ entries, selected, onSelect });
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    dataRef.current = { entries, selected, onSelect };
    sceneRef.current?.update(entries, selected);
  }, [entries, selected, onSelect]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false;

    async function start(container: HTMLDivElement) {
      const THREE = await loadThree();
      if (cancelled) return;

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.domElement.setAttribute("aria-hidden", "true");
      renderer.domElement.style.touchAction = "pan-y";
      container.prepend(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
      scene.add(new THREE.AmbientLight(0xffffff, 1.4));
      const sun = new THREE.DirectionalLight(0xffffff, 1.8);
      sun.position.set(4, 9, 6);
      scene.add(sun);

      const world = new THREE.Group();
      scene.add(world);

      const slabGeometry = new THREE.BoxGeometry(1.05, 0.14, 1.05);
      const coreGeometry = new THREE.IcosahedronGeometry(0.85, 0);
      const coreMaterial = new THREE.MeshBasicMaterial({ color: 0xc7d2fe, wireframe: true });
      const core = new THREE.Mesh(coreGeometry, coreMaterial);
      core.position.y = 1;
      world.add(core);

      const anchors = CATEGORIES.map((category, index) => {
        const angle = (index / CATEGORIES.length) * Math.PI * 2;
        return {
          category,
          x: Math.cos(angle) * RING_RADIUS,
          z: Math.sin(angle) * RING_RADIUS,
          top: 0,
        };
      });

      // Spokes from the core to each stack.
      const spokeGeometry = new THREE.BufferGeometry().setFromPoints(
        anchors.flatMap((a) => [new THREE.Vector3(0, 0, 0), new THREE.Vector3(a.x, 0, a.z)])
      );
      const spokeMaterial = new THREE.LineBasicMaterial({
        color: 0x6366f1,
        transparent: true,
        opacity: 0.45,
      });
      world.add(new THREE.LineSegments(spokeGeometry, spokeMaterial));

      const slabs = new THREE.Group();
      world.add(slabs);
      const materials = new Map<string, InstanceType<typeof THREE.MeshLambertMaterial>>();
      function material(color: number, opacity: number) {
        const key = `${color}-${opacity}`;
        let found = materials.get(key);
        if (!found) {
          found = new THREE.MeshLambertMaterial({ color, opacity, transparent: opacity < 1 });
          materials.set(key, found);
        }
        return found;
      }

      function update(nextEntries: StandardEntry[], nextSelected: Category | "all") {
        slabs.clear();
        // Squeeze the slabs when the tallest stack would leave the frame.
        const tallest = Math.max(
          1,
          ...anchors.map((a) => nextEntries.filter((e) => e.category === a.category).length)
        );
        const step = Math.min(SLAB_STEP, MAX_STACK_HEIGHT / tallest);
        for (const anchor of anchors) {
          const own = nextEntries.filter((e) => e.category === anchor.category);
          const dimmed = nextSelected !== "all" && nextSelected !== anchor.category;
          own.forEach((entry, level) => {
            const opacity = dimmed ? 0.18 : entry.enabled ? 1 : 0.35;
            const slab = new THREE.Mesh(
              slabGeometry,
              material(PRIORITY_COLORS[entry.priority], opacity)
            );
            slab.scale.y = step / SLAB_STEP;
            slab.position.set(anchor.x, step * (level + 0.5), anchor.z);
            slab.userData.category = anchor.category;
            slabs.add(slab);
          });
          anchor.top = own.length * step;
        }
      }

      function resize() {
        const { clientWidth: width, clientHeight: height } = container;
        if (!width || !height) return;
        renderer.setSize(width, height);
        camera.aspect = width / height;
        // Pull back on narrow screens so the whole ring stays in frame.
        const distance = Math.max(15.5, 21 / camera.aspect);
        camera.position.set(0, distance * 0.55, distance * 0.84);
        camera.lookAt(0, 1.2, 0);
        camera.updateProjectionMatrix();
      }

      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      const point = new THREE.Vector3();
      let rotation = 0.4;
      let dragFrom: number | null = null;
      let dragged = 0;
      let hovering = false;

      function categoryAt(event: PointerEvent): Category | undefined {
        const box = renderer.domElement.getBoundingClientRect();
        pointer.set(
          ((event.clientX - box.left) / box.width) * 2 - 1,
          -((event.clientY - box.top) / box.height) * 2 + 1
        );
        raycaster.setFromCamera(pointer, camera);
        return raycaster.intersectObjects(slabs.children)[0]?.object.userData.category;
      }
      const onDown = (event: PointerEvent) => {
        dragFrom = event.clientX;
        dragged = 0;
        renderer.domElement.setPointerCapture(event.pointerId);
      };
      const onMove = (event: PointerEvent) => {
        if (dragFrom === null) {
          renderer.domElement.style.cursor = categoryAt(event) ? "pointer" : "grab";
          return;
        }
        const delta = event.clientX - dragFrom;
        rotation += delta * 0.008;
        dragged += Math.abs(delta);
        dragFrom = event.clientX;
      };
      const onUp = (event: PointerEvent) => {
        const category = dragged < 5 ? categoryAt(event) : undefined;
        dragFrom = null;
        if (category) {
          const { selected: current, onSelect: select } = dataRef.current;
          select(current === category ? "all" : category);
        }
      };
      const onEnter = () => (hovering = true);
      const onLeave = () => (hovering = false);
      const canvas = renderer.domElement;
      canvas.addEventListener("pointerdown", onDown);
      canvas.addEventListener("pointermove", onMove);
      canvas.addEventListener("pointerup", onUp);
      canvas.addEventListener("pointercancel", () => (dragFrom = null));
      container.addEventListener("pointerenter", onEnter);
      container.addEventListener("pointerleave", onLeave);

      let last = 0;
      function frame(time: number) {
        const elapsed = Math.min(time - last, 50);
        last = time;
        const paused =
          hovering || reducedMotion.matches || container.contains(document.activeElement);
        if (!paused) {
          rotation += elapsed * 0.00012;
          core.rotation.y += elapsed * 0.0004;
        }
        world.rotation.y = rotation;
        world.updateMatrixWorld();
        for (const anchor of anchors) {
          const label = labelRefs.current.get(anchor.category);
          if (!label) continue;
          point.set(anchor.x, anchor.top + 0.55, anchor.z).applyMatrix4(world.matrixWorld);
          point.project(camera);
          const x = ((point.x + 1) / 2) * container.clientWidth;
          const y = ((1 - point.y) / 2) * container.clientHeight;
          label.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px)`;
        }
        renderer.render(scene, camera);
      }

      const resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(container);
      // Stop drawing while the view is off screen.
      const visibility = new IntersectionObserver(([item]) => {
        renderer.setAnimationLoop(item.isIntersecting ? frame : null);
      });
      visibility.observe(container);

      resize();
      update(dataRef.current.entries, dataRef.current.selected);
      sceneRef.current = {
        update,
        dispose() {
          renderer.setAnimationLoop(null);
          resizeObserver.disconnect();
          visibility.disconnect();
          container.removeEventListener("pointerenter", onEnter);
          container.removeEventListener("pointerleave", onLeave);
          slabGeometry.dispose();
          coreGeometry.dispose();
          coreMaterial.dispose();
          spokeGeometry.dispose();
          spokeMaterial.dispose();
          materials.forEach((m) => m.dispose());
          renderer.dispose();
          canvas.remove();
        },
      };
      setStatus("ready");
    }

    start(host).catch(() => {
      if (!cancelled) setStatus("error");
    });

    return () => {
      cancelled = true;
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  return (
    <figure className="rule-stage flex min-w-0 flex-col rounded-xl text-white">
      <div ref={hostRef} className="relative h-[300px] overflow-hidden sm:h-[380px]">
        {status !== "ready" && (
          <p
            role="status"
            className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-indigo-200"
          >
            {status === "loading"
              ? "Loading 3D view..."
              : "The 3D view could not load. Use the domain list to filter rules."}
          </p>
        )}
        {CATEGORIES.map((category) => (
          <button
            key={category}
            ref={(node) => {
              if (node) labelRefs.current.set(category, node);
              else labelRefs.current.delete(category);
            }}
            type="button"
            hidden={status !== "ready"}
            aria-pressed={selected === category}
            onClick={() => onSelect(selected === category ? "all" : category)}
            className={`absolute top-0 left-0 rounded-md px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:outline-white sm:text-[11px] ${
              selected === category
                ? "bg-white text-indigo-950"
                : "bg-indigo-950/80 text-indigo-100 hover:bg-indigo-800"
            }`}
          >
            {category === "industry-standards" ? "Standards" : CATEGORY_META[category].label}
            <span className="ml-1 font-mono tabular-nums opacity-70">
              {entries.filter((e) => e.category === category).length}
            </span>
          </button>
        ))}
      </div>
      <figcaption className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-white/10 px-4 py-2.5 text-[11px] text-indigo-200">
        <span>One block per rule. Drag to turn, select a stack to filter.</span>
        <span className="flex items-center gap-3">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-rose-400" />
            Critical
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-amber-400" />
            High
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-indigo-400" />
            Normal
          </span>
        </span>
      </figcaption>
    </figure>
  );
}
