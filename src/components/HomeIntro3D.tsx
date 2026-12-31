"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, Check, Copy } from "lucide-react";
import { CATEGORIES, CATEGORY_META, type StandardEntry } from "@/lib/types";
import { loadThree } from "./loadThree";

const BACKGROUND = 0x141233;
const PRIORITY_COLORS = { critical: "#fb7185", high: "#fbbf24", normal: "#818cf8" } as const;
const HELIX_GAP = 1.4;

// Scroll range (0 to 1) in which each caption is on screen.
const CAPTION_RANGES: Array<[number, number]> = [
  [-1, 0.14],
  [0.26, 0.52],
  [0.68, 0.82],
  [0.9, 2],
];

interface HomeIntro3DProps {
  entries: StandardEntry[];
  copied: boolean;
  onCopyEndpoint: () => void;
  onOpenEntry: (entry: StandardEntry) => void;
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const ease = (value: number) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};

function drawCard(entry: StandardEntry): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext("2d")!;
  const color = PRIORITY_COLORS[entry.priority];
  const font = getComputedStyle(document.body).fontFamily;

  ctx.beginPath();
  ctx.roundRect(4, 4, 504, 312, 28);
  ctx.fillStyle = "#211e52";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = color;
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.fillRect(40, 42, 64, 10);
  ctx.fillStyle = "#c7d2fe";
  ctx.font = `500 26px ${font}`;
  ctx.fillText(CATEGORY_META[entry.category].label, 40, 96);

  ctx.fillStyle = "#ffffff";
  ctx.font = `600 40px ${font}`;
  const lines: string[] = [];
  for (const word of entry.title.split(" ")) {
    const next = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
    if (lines.length && ctx.measureText(next).width <= 432) lines[lines.length - 1] = next;
    else lines.push(word);
  }
  lines.slice(0, 3).forEach((line, i) => ctx.fillText(line, 40, 160 + i * 52, 432));
  return canvas;
}

export function HomeIntro3D({ entries, copied, onCopyEndpoint, onOpenEntry }: HomeIntro3DProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const openRef = useRef(onOpenEntry);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    openRef.current = onOpenEntry;
  }, [onOpenEntry]);

  // Captions follow the scroll position, with or without the 3D scene.
  useEffect(() => {
    function onScroll() {
      const section = sectionRef.current;
      if (!section) return;
      const travel = section.offsetHeight - window.innerHeight;
      const progress = travel > 0 ? clamp(-section.getBoundingClientRect().top / travel) : 0;
      section.dataset.progress = String(progress);
      if (barRef.current) barRef.current.style.transform = `scaleX(${progress})`;
      section.querySelectorAll<HTMLElement>("[data-caption]").forEach((caption, i) => {
        const [from, to] = CAPTION_RANGES[i];
        const opacity = clamp(1 + Math.min(progress - from, to - progress) / 0.06);
        caption.style.opacity = String(opacity);
        caption.style.visibility = opacity > 0.02 ? "visible" : "hidden";
        caption.style.transform = `translateY(${(1 - opacity) * 24}px)`;
      });
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false;
    let dispose: (() => void) | undefined;

    async function start(container: HTMLDivElement) {
      const THREE = await loadThree();
      if (cancelled) return;

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      const canvas = renderer.domElement;
      canvas.setAttribute("aria-hidden", "true");
      canvas.style.touchAction = "pan-y";
      container.append(canvas);

      const scene = new THREE.Scene();
      const fog = new THREE.Fog(BACKGROUND, 14, 44);
      scene.fog = fog;
      const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
      const disposables: Array<{ dispose: () => void }> = [];
      const keep = <T extends { dispose: () => void }>(item: T) => (disposables.push(item), item);

      // Central core
      const core = new THREE.Mesh(
        keep(new THREE.IcosahedronGeometry(2.4, 1)),
        keep(new THREE.MeshBasicMaterial({ color: 0xa5b4fc, wireframe: true, transparent: true }))
      );
      scene.add(core);

      // Dust, spread along the flight path
      const dust = new Float32Array(900 * 3);
      for (let i = 0; i < dust.length; i += 3) {
        dust[i] = (Math.random() - 0.5) * 60;
        dust[i + 1] = (Math.random() - 0.5) * 40;
        dust[i + 2] = 20 - Math.random() * 110;
      }
      const dustGeometry = keep(new THREE.BufferGeometry());
      dustGeometry.setAttribute("position", new THREE.BufferAttribute(dust, 3));
      const stars = new THREE.Points(
        dustGeometry,
        keep(new THREE.PointsMaterial({ color: 0x818cf8, size: 0.09 }))
      );
      scene.add(stars);

      // One card per rule, with a position for each of the four scenes
      const cardGeometry = keep(new THREE.PlaneGeometry(2.4, 1.5));
      const domains = CATEGORIES.filter((c) => entries.some((e) => e.category === c));
      const count = entries.length;
      const seen = new Map<string, number>();
      const cards = entries.map((entry, i) => {
        const texture = keep(new THREE.CanvasTexture(drawCard(entry)));
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
        const mesh = new THREE.Mesh(
          cardGeometry,
          keep(
            new THREE.MeshBasicMaterial({
              map: texture,
              transparent: true,
              side: THREE.DoubleSide,
            })
          )
        );
        mesh.userData.entry = entry;
        scene.add(mesh);

        const y = 1 - (2 * (i + 0.5)) / count;
        const around = Math.sqrt(1 - y * y);
        const golden = i * 2.39996;
        const sphere = new THREE.Vector3(
          Math.cos(golden) * around * 8,
          y * 6.5,
          Math.sin(golden) * around * 8
        );

        const helix = new THREE.Vector3(
          Math.cos(i * 0.85) * 3.8,
          Math.sin(i * 0.85) * 2.8,
          -i * HELIX_GAP
        );

        const domain = domains.indexOf(entry.category);
        const depth = seen.get(entry.category) ?? 0;
        seen.set(entry.category, depth + 1);
        // Four columns on wide screens, two on phones.
        const grid = (columns: number, gapY: number) =>
          new THREE.Vector3(
            ((domain % columns) - (columns - 1) / 2) * 3 - depth * 0.025,
            ((Math.ceil(domains.length / columns) - 1) / 2 - Math.floor(domain / columns)) * gapY +
              depth * 0.055,
            -depth * 0.12
          );
        const stack = grid(4, 3.4);
        const narrowStack = grid(2, 2.2);

        const inner = i < count * 0.4;
        const slot = inner ? i / (count * 0.4) : (i - count * 0.4) / (count * 0.6);
        const radius = inner ? 7 : 10;
        const ring = new THREE.Vector3(
          Math.cos(slot * Math.PI * 2) * radius,
          Math.sin(slot * Math.PI * 2) * radius * 0.75,
          inner ? -2 : -5
        );
        return { mesh, sphere, helix, stack, narrowStack, ring };
      });

      let wide = false;
      let pull = 1;
      function resize() {
        const { clientWidth: width, clientHeight: height } = container;
        if (!width || !height) return;
        renderer.setSize(width, height);
        camera.aspect = width / height;
        wide = width >= 900;
        pull = Math.min(2.4, Math.max(1, 1.25 / camera.aspect));
        // Leave room for the text: scene to the right on desktop, above it on phones.
        camera.setViewOffset(
          width,
          height,
          wide ? -width * 0.17 : 0,
          wide ? 0 : height * 0.16,
          width,
          height
        );
        camera.updateProjectionMatrix();
      }

      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
      const pointer = new THREE.Vector2(9, 9);
      const raycaster = new THREE.Raycaster();
      let hovered: (typeof cards)[number]["mesh"] | undefined;
      let smooth = Number(sectionRef.current?.dataset.progress ?? 0);
      let spin = 0;
      let last = 0;
      let down: { x: number; y: number } | undefined;

      function aim(event: PointerEvent) {
        const box = canvas.getBoundingClientRect();
        pointer.set(
          ((event.clientX - box.left) / box.width) * 2 - 1,
          -((event.clientY - box.top) / box.height) * 2 + 1
        );
      }
      function pick() {
        raycaster.setFromCamera(pointer, camera);
        return raycaster.intersectObjects(cards.map((c) => c.mesh))[0]?.object as typeof hovered;
      }
      canvas.addEventListener("pointermove", aim);
      canvas.addEventListener("pointerleave", () => pointer.set(9, 9));
      canvas.addEventListener("pointerdown", (event) => {
        aim(event);
        down = { x: event.clientX, y: event.clientY };
      });
      canvas.addEventListener("pointerup", (event) => {
        if (down && Math.hypot(event.clientX - down.x, event.clientY - down.y) < 6) {
          const card = pick();
          if (card) openRef.current(card.userData.entry);
        }
        down = undefined;
      });

      const target = new THREE.Vector3();
      function frame(time: number) {
        const elapsed = Math.min(time - last, 50);
        last = time;
        const still = reducedMotion.matches;
        const progress = still ? 0 : Number(sectionRef.current?.dataset.progress ?? 0);
        smooth += (progress - smooth) * Math.min(1, elapsed * 0.008);

        const toHelix = ease(smooth / 0.25);
        const toStack = ease((smooth - 0.55) / 0.15);
        const toRing = ease((smooth - 0.84) / 0.14);
        const tunnel = toHelix * (1 - toStack);
        if (!still) {
          spin += elapsed * 0.00009;
          core.rotation.x += elapsed * 0.00012;
          core.rotation.y += elapsed * 0.00025;
        }

        for (const card of cards) {
          // The opening sphere slowly turns around the core.
          const cos = Math.cos(spin);
          const sin = Math.sin(spin);
          target.set(
            card.sphere.x * cos + card.sphere.z * sin,
            card.sphere.y,
            card.sphere.z * cos - card.sphere.x * sin
          );
          target.lerp(card.helix, toHelix).lerp(wide ? card.stack : card.narrowStack, toStack).lerp(card.ring, toRing);
          card.mesh.position.copy(target);
          const scale = card.mesh === hovered ? 1.18 : 1;
          card.mesh.scale.setScalar(card.mesh.scale.x + (scale - card.mesh.scale.x) * 0.2);
        }

        // Camera: orbit distance, then fly down the helix, then pull back.
        const travel = clamp((smooth - 0.25) / 0.3);
        const flight = 9 - travel * Math.max(0, (count - 6) * HELIX_GAP);
        let z = 20 * pull;
        z += (flight - z) * toHelix;
        z += ((wide ? 16.5 * pull : 22) - z) * toStack;
        z += (19 * pull - z) * toRing;
        const lean = still || !wide || pointer.x > 1 ? 0 : 1;
        camera.position.x += (pointer.x * lean * 0.9 - camera.position.x) * 0.05;
        camera.position.y += (pointer.y * lean * 0.6 - camera.position.y) * 0.05;
        camera.position.z = z;
        camera.rotation.set(-camera.position.y * 0.02, camera.position.x * 0.02, 0);

        const reach = tunnel > 0.5 ? 9 : z;
        fog.near = Math.max(6, reach - 3);
        fog.far = reach + 26;
        core.material.opacity = 0.85 * (1 - tunnel) * (1 - toStack * (1 - toRing));
        stars.rotation.z = smooth * 0.6;

        camera.updateMatrixWorld();
        hovered = pick();
        canvas.style.cursor = hovered ? "pointer" : "default";
        renderer.render(scene, camera);
      }

      const resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(container);
      const visibility = new IntersectionObserver(([item]) => {
        renderer.setAnimationLoop(item.isIntersecting ? frame : null);
      });
      visibility.observe(container);
      resize();

      dispose = () => {
        renderer.setAnimationLoop(null);
        resizeObserver.disconnect();
        visibility.disconnect();
        disposables.forEach((item) => item.dispose());
        renderer.dispose();
        renderer.forceContextLoss();
        canvas.remove();
      };
    }

    start(host).catch(() => {
      if (!cancelled) setFailed(true);
    });

    return () => {
      cancelled = true;
      dispose?.();
    };
  }, [entries]);

  const caption =
    "pointer-events-none absolute inset-x-5 bottom-10 max-w-lg lg:inset-x-auto lg:bottom-auto lg:left-[6vw] lg:top-1/2 lg:w-[38vw] lg:-mt-32";
  const heading = "text-3xl font-semibold tracking-[-0.035em] text-balance sm:text-5xl xl:text-6xl";
  const body = "mt-4 max-w-[46ch] text-sm leading-relaxed text-indigo-100 sm:text-base";
  const primary =
    "pointer-events-auto inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-indigo-950 transition hover:bg-indigo-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
  const secondary =
    "pointer-events-auto inline-flex items-center gap-2 rounded-full border border-white/30 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
  const copyButton = (
    <button type="button" onClick={onCopyEndpoint} className={secondary}>
      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      {copied ? "Copied" : "Copy MCP endpoint"}
    </button>
  );

  return (
    <section
      ref={sectionRef}
      aria-label="Introduction"
      className="relative h-[480vh] shrink-0 bg-[#141233] text-white motion-reduce:h-screen"
    >
      <div className="sticky top-0 h-screen overflow-hidden">
        <div ref={hostRef} className="absolute inset-0" />
        {/* Keeps the captions readable over the cards */}
        <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-[#141233] via-[#141233]/70 via-35% to-transparent to-60% lg:bg-linear-to-r lg:via-[#141233]/75 lg:via-30%" />

        <header className="absolute inset-x-0 top-0 flex items-center justify-between px-5 py-4 lg:px-[6vw]">
          <p className="text-sm font-semibold tracking-tight">Rulecraft</p>
          <a href="#library" className={`${secondary} !py-1.5 text-xs`}>
            Skip to library
          </a>
        </header>

        <div data-caption className={caption}>
          <h1 className={heading}>Write your rules once. Serve them to every AI agent.</h1>
          <p className={body}>
            Skills, roles, design standards, security policies and QA checks, delivered to your
            coding agents over MCP.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href="#library" className={primary}>
              Open library
              <ArrowDown className="h-4 w-4" />
            </a>
            {copyButton}
          </div>
          <p className="mt-5 text-xs text-indigo-300 motion-reduce:hidden">Scroll to look inside</p>
        </div>

        <div data-caption className={`${caption} motion-reduce:hidden`}>
          <h2 className={heading}>{entries.length} rules your agents can call on</h2>
          <p className={body}>
            Every card is a real rule in this workspace. Select one to read or edit it.
          </p>
        </div>

        <div data-caption className={`${caption} motion-reduce:hidden`}>
          <h2 className={heading}>Sorted by domain</h2>
          <p className={body}>
            An agent gets the rules that match its task and role, not the whole pile.
          </p>
        </div>

        <div data-caption className={`${caption} motion-reduce:hidden`}>
          <h2 className={heading}>Connect your agent</h2>
          <p className={body}>Add the read-only endpoint to your MCP client and start working.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href="#library" className={primary}>
              Open library
              <ArrowDown className="h-4 w-4" />
            </a>
            {copyButton}
          </div>
        </div>

        {failed && (
          <p role="status" className="absolute right-5 bottom-3 text-xs text-indigo-300">
            The 3D view could not load.
          </p>
        )}
        <div
          ref={barRef}
          className="absolute inset-x-0 bottom-0 h-1 origin-left scale-x-0 bg-indigo-400 motion-reduce:hidden"
        />
      </div>
    </section>
  );
}
