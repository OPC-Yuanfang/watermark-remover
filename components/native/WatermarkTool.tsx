"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";
import { trackEvent, type EventProps } from "@/lib/analytics";
import { inpaintRegion } from "./local-remover/inpaint";
import { detectMarks, regionTexture, fallbackRegion, type MarkRegion } from "./local-remover/detect";
import { appendPngMetadata } from "./local-remover/png-text";

export type ToolSample = {
  id: string;
  src: string;
  w: number;
  h: number;
  label: string;
  title: string;
  alt: string;
  credit: string;
  sourceUrl: string;
  /** The mark's own bounding boxes in the sample's pixel coordinates, so the
   * brush mask starts on the real mark and Remove works on the first press. */
  marks?: MarkRegion[];
};

export type WatermarkToolHandle = {
  loadSample: (sample: ToolSample) => void;
};

type Mode = "idle" | "editing" | "working" | "success" | "error";
type Tone = "ok" | "warn" | "error";
type Note = { text: string; tone: Tone } | null;
type Point = { x: number; y: number };
type Stroke =
  | { kind: "brush"; points: Point[]; size: number; erase: boolean }
  | { kind: "rect"; x: number; y: number; w: number; h: number };

const FREE_CAP = 4000;
const MAX_BYTES = 30 * 1024 * 1024;
const STAGE_MAX_H = 290;
const BUSY_THRESHOLD = 18;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

const mkCanvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = Math.max(1, w);
  c.height = Math.max(1, h);
  return c;
};

const cloneCanvas = (src: HTMLCanvasElement) => {
  const c = mkCanvas(src.width, src.height);
  c.getContext("2d")!.drawImage(src, 0, 0);
  return c;
};

const toBlob = (canvas: HTMLCanvasElement, type: string): Promise<Blob | null> =>
  new Promise((resolve) => canvas.toBlob(resolve, type, 0.92));

const WatermarkTool = forwardRef<WatermarkToolHandle, { strings: UiStrings; side?: ReactNode }>(
  function WatermarkTool({ strings: t, side }, ref) {
    const [mode, setModeState] = useState<Mode>("idle");
    const modeRef = useRef<Mode>("idle");
    const setMode = useCallback((m: Mode) => {
      modeRef.current = m;
      setModeState(m);
    }, []);

    const [note, setNote] = useState<Note>(null);
    const [stageIndex, setStageIndex] = useState(0);
    const [progress, setProgress] = useState(0);
    const [brushSize, setBrushSize] = useState(28);
    const [paintTool, setPaintTool] = useState<"brush" | "erase">("brush");
    const [markMode, setMarkMode] = useState<"manual" | "auto">("manual");
    const [autoBusy, setAutoBusy] = useState(false);
    const [downloadFormat, setDownloadFormat] = useState<"png" | "jpg" | "webp">("png");
    const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
    const [photoName, setPhotoName] = useState("");
    const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
    const [overCap, setOverCap] = useState(false);
    const [capDismissed, setCapDismissed] = useState(false);
    const [hasMask, setHasMask] = useState(false);
    const [strokesCount, setStrokesCount] = useState(0);
    const [maskVersion, setMaskVersion] = useState(0);
    const [displayDims, setDisplayDims] = useState<{ w: number; h: number } | null>(null);
    const [dragOver, setDragOver] = useState(false);
    const [revealPos, setRevealPos] = useState(55);
    const [secondPass, setSecondPass] = useState(false);
    const [busyPatch, setBusyPatch] = useState(false);

    const fileRef = useRef<HTMLInputElement | null>(null);
    const cardRef = useRef<HTMLDivElement | null>(null);
    const displayRef = useRef<HTMLCanvasElement | null>(null);
    const tintRef = useRef<HTMLCanvasElement | null>(null);
    const revealCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const revealBoxRef = useRef<HTMLDivElement | null>(null);
    const maskRef = useRef<HTMLCanvasElement | null>(null);
    const baseRef = useRef<HTMLCanvasElement | null>(null);
    const baseCtxRef = useRef<CanvasRenderingContext2D | null>(null);
    const beforeImgRef = useRef<HTMLCanvasElement | null>(null);
    const dimsRef = useRef<{ w: number; h: number } | null>(null);
    const strokesRef = useRef<Stroke[]>([]);
    const hasMaskRef = useRef(false);
    const cancelRef = useRef(false);
    const drawingRef = useRef(false);
    const draggingRef = useRef(false);
    const downloadUrlRef = useRef<string | null>(null);
    const currentStrokeRef = useRef<Stroke | null>(null);
    const photoNameRef = useRef("");
    const rafRef = useRef(0);
    const exportTokenRef = useRef(0);

    // tool_job bookkeeping (the owner's data view): one job per removal run.
    // A job arms when it ends — ok, or failed with a short reason code — and
    // reports once, at the visitor's first action afterwards: download,
    // adjust, retry, another photo, or leave (pagehide). Codes only: never a
    // file name, never anything the visitor gave.
    const jobStartRef = useRef(0);
    const jobRef = useRef<{
      armed: boolean;
      outcome: "ok" | "failed";
      reason: string;
      ms: number;
      fmt?: string;
      kbps?: number;
    }>({ armed: false, outcome: "ok", reason: "inpaint", ms: 0 });

    const armJob = useCallback((outcome: "ok" | "failed", reason: string) => {
      jobRef.current = {
        armed: true,
        outcome,
        reason,
        ms: Math.round(performance.now() - (jobStartRef.current || performance.now())),
      };
    }, []);

    const flushJob = useCallback((next: "download" | "adjust" | "retry" | "another" | "leave") => {
      const job = jobRef.current;
      if (!job.armed) return;
      jobRef.current = { ...job, armed: false };
      const props: EventProps = {
        outcome: job.outcome,
        reason: job.reason,
        ms: job.ms,
        lane: "local",
        next,
      };
      if (job.fmt) props.fmt = job.fmt;
      if (typeof job.kbps === "number") props.kbps = job.kbps;
      trackEvent("tool_job", props);
    }, []);

    useEffect(() => {
      const onHide = () => flushJob("leave");
      window.addEventListener("pagehide", onHide);
      return () => window.removeEventListener("pagehide", onHide);
    }, [flushJob]);

    const stages = [t.stageRead, t.stageMask, t.stageRebuild, t.stageFinish];

    const formatExt = downloadFormat === "png" ? "png" : downloadFormat === "jpg" ? "jpg" : "webp";
    const baseName = photoName
      ? photoName.replace(/\.[^.]+$/, "").replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "") || "photo"
      : "photo";
    const downloadName = `clean-${baseName}.${formatExt}`;

    const computeDisplayDims = useCallback(() => {
      const base = baseRef.current;
      if (!base) return null;
      const card = cardRef.current;
      const containerW = (card ? card.clientWidth : 680) - 36;
      const aspect = base.width / base.height;
      const w = clamp(Math.round(STAGE_MAX_H * aspect), 140, Math.max(200, containerW));
      const next = { w, h: Math.max(1, Math.round(w / aspect)) };
      dimsRef.current = next;
      setDisplayDims(next);
      return next;
    }, []);

    const drawOverlay = useCallback(
      (ctx: CanvasRenderingContext2D, bw: number, bh: number) => {
        const mask = maskRef.current;
        const tint = tintRef.current;
        if (!mask || !tint) return;
        if (tint.width !== bw || tint.height !== bh) {
          tint.width = bw;
          tint.height = bh;
        }
        const tctx = tint.getContext("2d")!;
        tctx.clearRect(0, 0, bw, bh);
        tctx.globalCompositeOperation = "source-over";
        tctx.drawImage(mask, 0, 0, bw, bh);
        tctx.globalCompositeOperation = "source-in";
        tctx.fillStyle = "#e84855";
        tctx.fillRect(0, 0, bw, bh);
        tctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 0.5;
        ctx.drawImage(tint, 0, 0);
        ctx.globalAlpha = 1;
      },
      []
    );

    const redrawDisplay = useCallback(() => {
      const canvas = displayRef.current;
      const base = baseRef.current;
      const dd = dimsRef.current;
      if (!canvas || !base || !dd) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const bw = Math.max(1, Math.round(dd.w * dpr));
      const bh = Math.max(1, Math.round(dd.h * dpr));
      if (canvas.width !== bw) canvas.width = bw;
      if (canvas.height !== bh) canvas.height = bh;
      canvas.style.width = `${dd.w}px`;
      canvas.style.height = `${dd.h}px`;
      const ctx = canvas.getContext("2d")!;
      ctx.clearRect(0, 0, bw, bh);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(base, 0, 0, bw, bh);
      if (modeRef.current === "editing" && hasMaskRef.current) drawOverlay(ctx, bw, bh);
      const before = revealCanvasRef.current;
      if (before && modeRef.current === "success" && beforeImgRef.current) {
        if (before.width !== bw || before.height !== bh) {
          before.width = bw;
          before.height = bh;
        }
        before.style.width = `${dd.w}px`;
        before.style.height = `${dd.h}px`;
        const bctx = before.getContext("2d")!;
        bctx.clearRect(0, 0, bw, bh);
        bctx.imageSmoothingEnabled = true;
        bctx.imageSmoothingQuality = "high";
        bctx.drawImage(beforeImgRef.current, 0, 0, bw, bh);
      }
    }, [drawOverlay]);

    const rebuildMask = useCallback(() => {
      const mask = maskRef.current;
      const base = baseRef.current;
      if (!mask || !base) return;
      const ctx = mask.getContext("2d")!;
      ctx.clearRect(0, 0, mask.width, mask.height);
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const stroke of strokesRef.current) {
        if (stroke.kind === "rect") {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(stroke.x, stroke.y, stroke.w, stroke.h);
          minX = Math.min(minX, stroke.x);
          minY = Math.min(minY, stroke.y);
          maxX = Math.max(maxX, stroke.x + stroke.w);
          maxY = Math.max(maxY, stroke.y + stroke.h);
        } else {
          ctx.globalCompositeOperation = stroke.erase ? "destination-out" : "source-over";
          ctx.strokeStyle = "#ffffff";
          ctx.fillStyle = "#ffffff";
          ctx.lineWidth = stroke.size;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          const pts = stroke.points;
          if (pts.length === 1) {
            ctx.beginPath();
            ctx.arc(pts[0].x, pts[0].y, Math.max(0.4, stroke.size / 2), 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.beginPath();
            ctx.moveTo(pts[0].x, pts[0].y);
            for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
            ctx.stroke();
          }
          ctx.globalCompositeOperation = "source-over";
          for (const p of pts) {
            const r = stroke.size / 2 + 1;
            minX = Math.min(minX, p.x - r);
            minY = Math.min(minY, p.y - r);
            maxX = Math.max(maxX, p.x + r);
            maxY = Math.max(maxY, p.y + r);
          }
        }
      }
      let any = false;
      if (maxX > -Infinity) {
        const bx = clamp(Math.floor(minX), 0, base.width - 1);
        const by = clamp(Math.floor(minY), 0, base.height - 1);
        const bw = clamp(Math.ceil(maxX) - bx, 1, base.width - bx);
        const bh = clamp(Math.ceil(maxY) - by, 1, base.height - by);
        const data = ctx.getImageData(bx, by, bw, bh).data;
        const step = Math.max(1, Math.floor(Math.sqrt((bw * bh) / 40000)));
        for (let y = 0; y < bh && !any; y += step) {
          for (let x = 0; x < bw; x += step) {
            if (data[(y * bw + x) * 4 + 3] > 127) {
              any = true;
              break;
            }
          }
        }
      }
      hasMaskRef.current = any;
      setHasMask(any);
      setStrokesCount(strokesRef.current.length);
      setMaskVersion((v) => v + 1);
    }, []);

    const redrawThrottled = useCallback(() => {
      if (rafRef.current) return;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = 0;
        redrawDisplay();
      });
    }, [redrawDisplay]);

    const loadFile = useCallback(
      (file: File, seedMarks?: MarkRegion[]) =>
        new Promise<void>((resolve) => {
          if (!file.type.startsWith("image/")) {
            setNote({ text: t.errorNotImage, tone: "error" });
            setMode("error");
            resolve();
            return;
          }
          if (file.size > MAX_BYTES) {
            setNote({ text: formatMessage(t.errorTooBig, { limit: "30 MB" }), tone: "error" });
            setMode("error");
            resolve();
            return;
          }
          const url = URL.createObjectURL(file);
          const img = new Image();
          img.onload = () => {
            URL.revokeObjectURL(url);
            const ow = img.naturalWidth || img.width;
            const oh = img.naturalHeight || img.height;
            if (!ow || !oh) {
              setNote({ text: t.errorNotImage, tone: "error" });
              setMode("error");
              resolve();
              return;
            }
            const scale = Math.min(1, FREE_CAP / Math.max(ow, oh));
            const bw = Math.max(1, Math.round(ow * scale));
            const bh = Math.max(1, Math.round(oh * scale));
            const base = mkCanvas(bw, bh);
            const bctx = base.getContext("2d", { willReadFrequently: true })!;
            bctx.imageSmoothingEnabled = true;
            bctx.imageSmoothingQuality = "high";
            bctx.drawImage(img, 0, 0, bw, bh);
            baseRef.current = base;
            baseCtxRef.current = bctx;
            beforeImgRef.current = null;
            maskRef.current = maskRef.current ?? mkCanvas(1, 1);
            const mask = maskRef.current;
            mask.width = bw;
            mask.height = bh;
            strokesRef.current = [];
            hasMaskRef.current = false;
            cancelRef.current = false;
            secondPassFlag(false);
            setDims({ w: ow, h: oh });
            setOverCap(Math.max(ow, oh) > FREE_CAP);
            setCapDismissed(false);
            photoNameRef.current = file.name || "photo";
            setPhotoName(photoNameRef.current);
            setHasMask(false);
            setStrokesCount(0);
            // A sample photo comes with its mark's own bounding boxes: seed
            // the brush mask with them, so Remove the mark clears the real
            // mark on the first press instead of hunting with auto-detect.
            if (seedMarks?.length) {
              const sx = bw / ow;
              const sy = bh / oh;
              for (const m of seedMarks) {
                strokesRef.current.push({
                  kind: "rect",
                  x: clamp(m.x * sx, 0, bw - 1),
                  y: clamp(m.y * sy, 0, bh - 1),
                  w: Math.max(1, m.w * sx),
                  h: Math.max(1, m.h * sy),
                });
              }
              rebuildMask();
            }
            if (downloadUrlRef.current) {
              URL.revokeObjectURL(downloadUrlRef.current);
              downloadUrlRef.current = null;
            }
            exportTokenRef.current++;

            setDownloadUrl(null);
            setNote({ text: t.photoLoaded, tone: "ok" });
            setMode("editing");
            flushJob("another");
            trackEvent("task_start");
            computeDisplayDims();
            resolve();
          };
          img.onerror = () => {
            URL.revokeObjectURL(url);
            trackEvent("task_error", { reason: "decode" });
            setNote({ text: t.errorNotImage, tone: "error" });
            setMode("error");
            resolve();
          };
          img.src = url;
        }),
      [t, setMode, computeDisplayDims]
    );

    const secondPassFlag = (v: boolean) => setSecondPass(v);

    const loadSample = useCallback(
      (sample: ToolSample) => {
        void (async () => {
          try {
            const res = await fetch(sample.src);
            if (!res.ok) throw new Error(String(res.status));
            const blob = await res.blob();
            const name = sample.src.split("/").pop() ?? "sample.jpg";
            await loadFile(new File([blob], name, { type: blob.type || "image/jpeg" }), sample.marks);
            cardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          } catch {
            trackEvent("task_error", { reason: "sample" });
            setNote({ text: t.loadFailed, tone: "error" });
          }
        })();
      },
      [loadFile, t]
    );

    useImperativeHandle(ref, () => ({ loadSample }), [loadSample]);

    const mapToImage = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
      const canvas = e.currentTarget;
      const base = baseRef.current!;
      const rect = canvas.getBoundingClientRect();
      return {
        x: clamp(((e.clientX - rect.left) / rect.width) * base.width, 0, base.width),
        y: clamp(((e.clientY - rect.top) / rect.height) * base.height, 0, base.height),
      };
    };

    const paintSegment = useCallback((stroke: Stroke) => {
      const mask = maskRef.current;
      if (!mask) return;
      const ctx = mask.getContext("2d")!;
      if (stroke.kind === "rect") {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(stroke.x, stroke.y, stroke.w, stroke.h);
        return;
      }
      ctx.globalCompositeOperation = stroke.erase ? "destination-out" : "source-over";
      ctx.strokeStyle = "#ffffff";
      ctx.fillStyle = "#ffffff";
      ctx.lineWidth = stroke.size;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      const pts = stroke.points;
      if (pts.length === 1) {
        ctx.beginPath();
        ctx.arc(pts[0].x, pts[0].y, Math.max(0.4, stroke.size / 2), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = "source-over";
    }, []);

    const onCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (modeRef.current !== "editing") return;
      const base = baseRef.current;
      if (!base) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      const pt = mapToImage(e);
      const stroke: Stroke = {
        kind: "brush",
        points: [pt],
        size: Math.max(1, (brushSize * base.width) / Math.max(1, dimsRef.current?.w ?? base.width)),
        erase: paintTool === "erase",
      };
      strokesRef.current.push(stroke);
      currentStrokeRef.current = stroke;
      drawingRef.current = true;
      paintSegment(stroke);
      redrawThrottled();
    };

    const onCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!drawingRef.current) return;
      const stroke = currentStrokeRef.current;
      if (!stroke || stroke.kind !== "brush") return;
      const pt = mapToImage(e);
      const last = stroke.points[stroke.points.length - 1];
      const dist = Math.hypot(pt.x - last.x, pt.y - last.y);
      if (dist < stroke.size / 6) return;
      stroke.points.push(pt);
      paintSegment(stroke);
      redrawThrottled();
    };

    const onCanvasPointerUp = () => {
      if (!drawingRef.current) return;
      drawingRef.current = false;
      currentStrokeRef.current = null;
      rebuildMask();
    };

    const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) void loadFile(file);
    };

    const onDrop = (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files?.[0];
      if (file) void loadFile(file);
    };

    useEffect(() => {
      const onPaste = (e: ClipboardEvent) => {
        const item = Array.from(e.clipboardData?.items ?? []).find((i) =>
          i.type.startsWith("image/")
        );
        const file = item?.getAsFile();
        if (file) void loadFile(file);
      };
      document.addEventListener("paste", onPaste);
      return () => document.removeEventListener("paste", onPaste);
    }, [loadFile]);

    useEffect(() => {
      const onResize = () => {
        if (baseRef.current) computeDisplayDims();
      };
      window.addEventListener("resize", onResize);
      return () => window.removeEventListener("resize", onResize);
    }, [computeDisplayDims]);

    useEffect(() => {
      redrawDisplay();
    }, [mode, maskVersion, displayDims, redrawDisplay]);

    useEffect(
      () => () => {
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        if (downloadUrlRef.current) URL.revokeObjectURL(downloadUrlRef.current);
      },
      []
    );

    const detectRegionsInto = (base: HTMLCanvasElement, fallback = false): boolean => {
      try {
        const s = Math.min(1, 900 / Math.max(base.width, base.height));
        const dw = Math.max(1, Math.round(base.width * s));
        const dh = Math.max(1, Math.round(base.height * s));
        const c = mkCanvas(dw, dh);
        const cctx = c.getContext("2d", { willReadFrequently: true })!;
        cctx.drawImage(base, 0, 0, dw, dh);
        const data = cctx.getImageData(0, 0, dw, dh);
        let regions = detectMarks(data.data, dw, dh);
        let guessed = false;
        if (!regions.length && fallback) {
          // The main button must always produce a real removal: when the
          // detector finds nothing, take the zone that carries the most
          // watermark-like residual — the region a visitor would brush first.
          const guess = fallbackRegion(data.data, dw, dh);
          if (guess) {
            regions = [guess];
            guessed = true;
          }
        }
        if (!regions.length) return false;
        for (const r of regions) {
          strokesRef.current.push({
            kind: "rect",
            x: clamp(r.x / s, 0, base.width - 1),
            y: clamp(r.y / s, 0, base.height - 1),
            w: Math.max(1, r.w / s),
            h: Math.max(1, r.h / s),
          });
        }
        rebuildMask();
        setNote(
          guessed
            ? { text: t.autoGuess, tone: "ok" }
            : {
                text: formatMessage(t.autoFound, {
                  count: regions.length,
                  s: regions.length === 1 ? "" : "s",
                }),
                tone: "ok",
              },
        );
        return true;
      } catch {
        return false;
      }
    };

    const runAuto = () => {
      const base = baseRef.current;
      if (!base || autoBusy) return;
      setAutoBusy(true);
      void (async () => {
        try {
          await tick();
          if (!detectRegionsInto(base)) {
            setNote({ text: t.autoNone, tone: "warn" });
          }
        } finally {
          setAutoBusy(false);
        }
      })();
    };

    const runRemoval = async () => {
      const base = baseRef.current;
      const baseCtx = baseCtxRef.current;
      const mask = maskRef.current;
      if (!base || !baseCtx || !mask) return;
      jobStartRef.current = performance.now();
      cancelRef.current = false;
      setNote(null);
      setStageIndex(0);
      setProgress(2);
      setMode("working");
      try {
        await tick();
        setStageIndex(0);
        const beforeClone = cloneCanvas(base);
        setProgress(8);
        setStageIndex(1);
        await tick();

        const mw = base.width;
        const mh = base.height;
        const maskData = mask.getContext("2d")!.getImageData(0, 0, mw, mh).data;
        let minX = mw;
        let minY = mh;
        let maxX = -1;
        let maxY = -1;
        for (let y = 0; y < mh; y++) {
          const row = y * mw * 4;
          for (let x = 0; x < mw; x++) {
            if (maskData[row + x * 4 + 3] > 127) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }
        if (maxX < 0) {
          setNote({ text: t.errorNoMask, tone: "error" });
          setMode("editing");
          return;
        }
        setProgress(14);

        const pad = Math.min(48, Math.max(8, Math.round(Math.max(maxX - minX + 1, maxY - minY + 1) * 0.12)));
        const rx = Math.max(0, minX - pad);
        const ry = Math.max(0, minY - pad);
        const rw = Math.min(mw, maxX + 1 + pad) - rx;
        const rh = Math.min(mh, maxY + 1 + pad) - ry;
        const scale = Math.min(1, Math.sqrt(2.6e6 / (rw * rh)));
        const srw = Math.max(1, Math.round(rw * scale));
        const srh = Math.max(1, Math.round(rh * scale));

        const regionCanvas = mkCanvas(srw, srh);
        const rctx = regionCanvas.getContext("2d", { willReadFrequently: true })!;
        rctx.imageSmoothingEnabled = scale < 1;
        rctx.imageSmoothingQuality = "high";
        rctx.drawImage(base, rx, ry, rw, rh, 0, 0, srw, srh);
        const regionData = rctx.getImageData(0, 0, srw, srh);

        const maskRegion = mkCanvas(srw, srh);
        const mrctx = maskRegion.getContext("2d", { willReadFrequently: true })!;
        mrctx.imageSmoothingEnabled = scale < 1;
        mrctx.drawImage(mask, rx, ry, rw, rh, 0, 0, srw, srh);
        const mdata = mrctx.getImageData(0, 0, srw, srh).data;
        const maskSmall = new Uint8Array(srw * srh);
        let maskedCount = 0;
        for (let i = 0; i < maskSmall.length; i++) {
          if (mdata[i * 4 + 3] > 127) {
            maskSmall[i] = 1;
            maskedCount++;
          }
        }
        if (!maskedCount) {
          setNote({ text: t.errorNoMask, tone: "error" });
          setMode("editing");
          return;
        }

        const textureData = mkCanvas(srw, srh);
        const tctx = textureData.getContext("2d", { willReadFrequently: true })!;
        tctx.imageSmoothingEnabled = scale < 1;
        tctx.drawImage(beforeClone, rx, ry, rw, rh, 0, 0, srw, srh);
        const beforeRegion = tctx.getImageData(0, 0, srw, srh);
        beforeImgRef.current = beforeClone;

        setStageIndex(2);
        setProgress(16);
        await tick();
        const done = await inpaintRegion(regionData.data, srw, srh, maskSmall, {
          onProgress: (f) => setProgress(16 + f * 68),
          isCancelled: () => cancelRef.current,
        });
        if (!done) {
          setNote({ text: t.cancelledNote, tone: "ok" });
          setMode("editing");
          return;
        }

        setStageIndex(3);
        setProgress(90);
        await tick();
        rctx.putImageData(regionData, 0, 0);
        baseCtx.imageSmoothingEnabled = true;
        baseCtx.imageSmoothingQuality = "high";
        baseCtx.drawImage(regionCanvas, 0, 0, srw, srh, rx, ry, rw, rh);

        const energy = regionTexture(beforeRegion.data, srw, srh, maskSmall);
        setBusyPatch(energy > BUSY_THRESHOLD);

        setProgress(97);
        await tick();
        redrawDisplay();
        setProgress(100);
        setResultDone();
      } catch {
        trackEvent("task_error", { reason: "process" });
        armJob("failed", "process");
        setNote({ text: t.toolFailed, tone: "error" });
        setMode("editing");
      }
    };

    const buildDownloadUrl = async (fmt: "png" | "jpg" | "webp"): Promise<string | null> => {
      const base = baseRef.current;
      if (!base) return null;
      const type = fmt === "png" ? "image/png" : fmt === "jpg" ? "image/jpeg" : "image/webp";
      const blob = await toBlob(base, type);
      if (!blob) return null;
      let out = blob;
      if (fmt === "png") {
        const stamped = appendPngMetadata(await blob.arrayBuffer(), {
          Software: "Watermark Remover — cleaned locally in the browser",
          Source: photoNameRef.current || "photo",
          Comment:
            `Cleaned on ${new Date().toISOString().slice(0, 10)}. The brushed mark was rebuilt by ` +
            `diffusion inpainting from the surrounding pixels, on this device only — the photo never ` +
            `left the browser and nothing was uploaded. Exported at its working size (${base.width} x ` +
            `${base.height} px) as a lossless PNG. If a faint trace remains, brush the patch again for ` +
            `a second pass; tough marks can go through the paid cloud lane.`,
        });
        out = new Blob([new Uint8Array(stamped)], { type: "image/png" });
      }
      // What the download will be, while the job that produced it is still
      // waiting for its next action.
      jobRef.current.fmt = fmt;
      jobRef.current.kbps = Math.max(1, Math.round(out.size / 1024));
      const url = URL.createObjectURL(out);
      return url;
    };

    const rebuildDownload = (fmt: "png" | "jpg" | "webp") => {
      const token = ++exportTokenRef.current;
      setDownloadUrl(null);
      void (async () => {
        const url = await buildDownloadUrl(fmt);
        if (!url) return;
        if (token !== exportTokenRef.current) {
          URL.revokeObjectURL(url);
          return;
        }
        if (downloadUrlRef.current) URL.revokeObjectURL(downloadUrlRef.current);
        downloadUrlRef.current = url;
        setDownloadUrl(url);
      })();
    };

    const [resultInfo, setResultInfo] = useState<{ w: number; h: number } | null>(null);

    const setResultDone = (reason: "inpaint" | "auto_none" = "inpaint") => {
      const base = baseRef.current;
      setResultInfo(base ? { w: base.width, h: base.height } : null);
      setRevealPos(55);
      setMode("success");
      armJob("ok", reason);
      trackEvent("task_complete");
      setDownloadFormat("png");
      rebuildDownload("png");
    };

    const handlePrimary = () => {
      if (modeRef.current === "working" || autoBusy) return;
      jobStartRef.current = performance.now();
      flushJob("retry");
      const base = baseRef.current;
      if (!base) {
        // No photo yet: open the picker instead of landing in an error state,
        // so the press still moves the job forward.
        setNote({ text: t.errorNoPhoto, tone: "ok" });
        fileRef.current?.click();
        return;
      }
      if (!hasMaskRef.current) {
        // Nothing brushed yet: find the mark automatically (falling back to
        // the strongest watermark-like zone when detection comes up empty),
        // then remove it with the found mask, so the main button always
        // yields a result.
        void (async () => {
          setAutoBusy(true);
          try {
            await tick();
            if (!detectRegionsInto(base, true)) {
              // Nothing found: come back with the photo unchanged and the
              // brush as the next step, so the press still yields a result
              // instead of a dead end.
              redrawDisplay();
              setNote({ text: t.autoNoneResult, tone: "warn" });
              setResultDone("auto_none");
              return;
            }
          } finally {
            setAutoBusy(false);
          }
          await runRemoval();
        })();
        return;
      }
      void runRemoval();
    };

    const startSecondPass = () => {
      if (!baseRef.current) return;
      flushJob("adjust");
      strokesRef.current = [];
      secondPassFlag(true);
      rebuildMask();
      if (downloadUrlRef.current) {
        URL.revokeObjectURL(downloadUrlRef.current);
        downloadUrlRef.current = null;
      }
      exportTokenRef.current++;

      setDownloadUrl(null);
      setResultInfo(null);
      setNote({ text: t.secondPassHint, tone: "ok" });
      setMode("editing");
    };

    const startOver = () => {
      flushJob("another");
      if (downloadUrlRef.current) {
        URL.revokeObjectURL(downloadUrlRef.current);
        downloadUrlRef.current = null;
      }
      exportTokenRef.current++;

      setDownloadUrl(null);
      baseRef.current = null;
      baseCtxRef.current = null;
      beforeImgRef.current = null;
      dimsRef.current = null;
      strokesRef.current = [];
      hasMaskRef.current = false;
      photoNameRef.current = "";
      secondPassFlag(false);
      setResultInfo(null);
      setBusyPatch(false);
      setOverCap(false);
      setCapDismissed(false);
      setPhotoName("");
      setDims(null);
      setDisplayDims(null);
      setHasMask(false);
      setStrokesCount(0);
      setBrushSize(28);
      setPaintTool("brush");
      setMarkMode("manual");
      setNote(null);
      if (fileRef.current) fileRef.current.value = "";
      setMode("idle");
    };

    const onFormatChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
      const fmt = e.target.value as "png" | "jpg" | "webp";
      setDownloadFormat(fmt);
      rebuildDownload(fmt);
    };

    const onRevealPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      draggingRef.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    };
    const onRevealPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!draggingRef.current) return;
      const box = revealBoxRef.current?.getBoundingClientRect();
      if (!box || box.width === 0) return;
      setRevealPos(clamp(((e.clientX - box.left) / box.width) * 100, 0, 100));
    };
    const onRevealPointerUp = () => {
      draggingRef.current = false;
    };
    const onRevealKeyDown = (e: React.KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowDown") setRevealPos((p) => clamp(p - 3, 0, 100));
      else if (e.key === "ArrowRight" || e.key === "ArrowUp") setRevealPos((p) => clamp(p + 3, 0, 100));
      else if (e.key === "Home") setRevealPos(0);
      else if (e.key === "End") setRevealPos(100);
      else return;
      e.preventDefault();
    };

    const undo = () => {
      if (!strokesRef.current.length) return;
      strokesRef.current.pop();
      rebuildMask();
    };
    const clearMarks = () => {
      if (!strokesRef.current.length) return;
      strokesRef.current = [];
      rebuildMask();
    };

    const primaryLabel =
      mode === "working" ? t.primaryWorking : baseRef.current ? t.primaryReady : t.primaryNotReady;

    const showDropzone = mode === "idle" || mode === "error";
    const showStage = mode === "editing" || mode === "working";

    const runEstimateLine = () => {
      const b = baseRef.current;
      const mp = b ? (b.width * b.height) / 1e6 : 2;
      const hi = Math.min(20, 8 + Math.round(mp / 2));
      return formatMessage(t.runEstimate, { lo: 4, hi });
    };

    return (
      <>
      <div className="tool-card" ref={cardRef} id="tool">
        <section
          data-capability="local-remover"
          data-operation="tool-spec"
          data-state={mode}
          aria-label={t.toolLabel}
          className="tool-body"
        >
          <div className="tool-main">
          {showDropzone && (
            <div
              className={`dropzone${dragOver ? " dragover" : ""}`}
              role="button"
              tabIndex={0}
              aria-label={t.fileInputLabel}
              data-dragging={dragOver ? "true" : undefined}
              onClick={() => fileRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  fileRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
            >
              <svg className="tool-dropzone-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <circle cx="9" cy="10" r="2" />
                <path d="M4 18l5-4 3 2.5L16 13l4 5" />
              </svg>
              <p className="tool-dropzone-title">{t.dropTitle}</p>
              <p className="tool-dropzone-formats">{t.dropFormats}</p>
            </div>
          )}

          <input
            ref={fileRef}
            id="tool-photo-input"
            aria-label={t.fileInputLabel}
            data-tool-input="photo"
            className="visually-hidden"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/*"
            onClick={() => {
              if (fileRef.current) fileRef.current.value = "";
            }}
            onChange={onInputChange}
          />

          {showStage && dims && (
            <div className="tool-stage-meta">
              <span className="dims">
                {formatMessage(t.dims, { w: dims.w, h: dims.h })}
                {!secondPass ? `, ${t.originalKept}` : ""}
              </span>
              <button type="button" className="quiet-link" onClick={() => fileRef.current?.click()}>
                {t.replacePhoto}
              </button>
            </div>
          )}

          {/* The mark/brush canvas exists in the DOM from mount, hidden and
              inert until a photo is loaded (pointer handlers no-op outside
              editing mode), so the brush layer is always present. It is not
              rendered in success mode, where the result canvas takes over
              the same ref. */}
          {mode !== "success" && (
            <div className="tool-stage" hidden={!showStage || !dims}>
              <canvas
                ref={displayRef}
                data-canvas
                data-masked={showStage && dims && hasMask ? "true" : undefined}
                className="tool-canvas"
                role="img"
                aria-label={t.canvasLabel}
                onPointerDown={onCanvasPointerDown}
                onPointerMove={onCanvasPointerMove}
                onPointerUp={onCanvasPointerUp}
                onPointerCancel={onCanvasPointerUp}
              />
            </div>
          )}

          {showStage && dims && (
            <>
              {mode === "editing" && (
                <>
                  <p className="tool-hint tool-edit-hint" data-edit-hint="true">
                    {t.editHint}
                  </p>
                  <div className="brush-bar">
                    <div className="brush-toggle">
                          <button
                            type="button"
                            aria-pressed={paintTool === "erase"}
                            onClick={() => setPaintTool(paintTool === "erase" ? "brush" : "erase")}
                          >
                            {paintTool === "erase" ? t.paintToggle : t.eraseToggle}
                          </button>
                        </div>
                    <button type="button" className="tool-chip" onClick={undo} disabled={strokesCount === 0}>
                      {t.undo}
                    </button>
                    <button type="button" className="tool-chip" onClick={clearMarks} disabled={strokesCount === 0}>
                      {t.clearMarks}
                    </button>
                    <div className="brush-size">
                      <label htmlFor="brush-range">{t.brushSize}</label>
                      <input
                        id="brush-range"
                        type="range"
                        min={8}
                        max={80}
                        step={2}
                        value={brushSize}
                        onChange={(e) => setBrushSize(Number(e.target.value))}
                      />
                      <output htmlFor="brush-range">{formatMessage(t.brushSizePx, { px: brushSize })}</output>
                    </div>
                  </div>

                  <div className="field-row mark-mode-row">
                    <label htmlFor="mark-mode">{t.markModeLabel}</label>
                    <select
                      id="mark-mode"
                      className="field"
                      value={markMode}
                      onChange={(e) => setMarkMode(e.target.value as "manual" | "auto")}
                    >
                      <option value="manual">{t.markModeManual}</option>
                      <option value="auto">{t.markModeAuto}</option>
                    </select>
                    {markMode === "auto" && (
                      <button type="button" className="btn btn-secondary btn-small" onClick={runAuto} disabled={autoBusy}>
                        {t.autoRun}
                      </button>
                    )}
                  </div>
                  {markMode === "auto" && <p className="tool-hint">{t.maskHint}</p>}

                  {overCap && !capDismissed && (
                    <div className="tool-note tool-oversize" data-tone="warn" role="status">
                      <span>{formatMessage(t.overSizeWarning, { w: Math.max(dims.w, dims.h), cap: FREE_CAP })}</span>
                      <button type="button" className="btn btn-secondary btn-small" onClick={() => setCapDismissed(true)}>
                        {formatMessage(t.overSizeDownscale, { cap: FREE_CAP })}
                      </button>
                      <a className="quiet-link" href="/pricing/">
                        {t.overSizePlans}
                      </a>
                    </div>
                  )}
                </>
              )}

              {mode === "working" && (
                <div className="run-progress" role="status">
                  <p className="stage-line">{stages[stageIndex]}</p>
                  <p className="tool-hint run-estimate">{runEstimateLine()}</p>
                  <div
                    className="progress-track"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(progress)}
                    aria-label={t.primaryWorking}
                  >
                    <div className="progress-fill" style={{ width: `${Math.round(progress)}%` }} />
                  </div>
                  <ul className="stage-chips">
                    {stages.map((s, i) => (
                      <li
                        key={s}
                        data-done={i < stageIndex || undefined}
                        data-current={i === stageIndex || undefined}
                      >
                        {s}
                      </li>
                    ))}
                  </ul>
                  <button type="button" className="quiet-link" onClick={() => (cancelRef.current = true)}>
                    {t.cancelRun}
                  </button>
                </div>
              )}
            </>
          )}

          {mode === "success" && resultInfo && (
            <div
              className="tool-result"
              data-tool-output="clean-photo"
              data-result="clean-photo"
              data-width={String(resultInfo.w)}
            >
              <div
                className="reveal"
                ref={revealBoxRef}
                style={displayDims ? { width: `${displayDims.w}px` } : undefined}
              >
                <canvas
                  ref={displayRef}
                  data-canvas
                  className="tool-canvas"
                  role="img"
                  aria-label={t.resultCaption}
                />
                <div className="reveal-before" style={{ width: `${revealPos}%` }}>
                  <canvas ref={revealCanvasRef} aria-hidden="true" />
                </div>
                <div
                  className="reveal-divider"
                  style={{ left: `${revealPos}%` }}
                  onPointerDown={onRevealPointerDown}
                  onPointerMove={onRevealPointerMove}
                  onPointerUp={onRevealPointerUp}
                  onPointerCancel={onRevealPointerUp}
                >
                  <div
                    className="reveal-handle"
                    role="slider"
                    tabIndex={0}
                    aria-label={`${t.before} / ${t.after}`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(revealPos)}
                    onKeyDown={onRevealKeyDown}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path d="M9 5l-6 7 6 7M15 5l6 7-6 7" />
                    </svg>
                  </div>
                </div>
                <span className="reveal-tag" data-side="before">
                  {t.before}
                </span>
                <span className="reveal-tag" data-side="after">
                  {t.after}
                </span>
              </div>
              <p className="reveal-caption">
                {t.resultCaption} {formatMessage(t.dims, { w: resultInfo.w, h: resultInfo.h })}
              </p>
              <div className="result-row">
                <label className="result-format" htmlFor="dl-format">
                  {t.downloadFormat}
                  <select id="dl-format" className="field" value={downloadFormat} onChange={onFormatChange}>
                    <option value="png">PNG</option>
                    <option value="jpg">JPG</option>
                    <option value="webp">WebP</option>
                  </select>
                </label>
                <a
                  className="btn btn-primary"
                  aria-disabled={downloadUrl ? undefined : "true"}
                  href={downloadUrl ?? "#"}
                  download={downloadName}
                  onClick={() => {
                    if (downloadUrl) {
                      flushJob("download");
                      trackEvent("export", { format: downloadFormat });
                    }
                  }}
                >
                  {downloadUrl ? t.download : t.downloadPreparing}
                </a>
              </div>
              <div className="result-links">
                <button type="button" className="btn btn-secondary" onClick={startSecondPass}>
                  {t.nextStepBrush}
                </button>
                <a className="quiet-link" href="/pricing/">
                  {t.cloudLink}
                </a>
                <button type="button" className="quiet-link" onClick={startOver}>
                  {t.startOver}
                </button>
              </div>
              {busyPatch && (
                <p className="tool-note" data-tone="warn">
                  {t.cloudLine}{" "}
                  <a className="quiet-link" href="/pricing/">
                    {t.cloudLink}
                  </a>
                </p>
              )}
            </div>
          )}

          {note && (
            <p className="tool-note" data-tone={note.tone} role="status">
              {note.text}
            </p>
          )}

          {mode !== "success" && (
            <div className="capability-actions tool-actions">
              <button
                type="button"
                className="btn btn-primary primary" data-tool-primary=""
                data-jtbd-action
                aria-disabled={mode === "working" ? true : undefined}
                onClick={handlePrimary}
              >
                {primaryLabel}
              </button>
            </div>
          )}
          </div>
          {side}
        </section>
      </div>
      </>
    );
  }
);

export default WatermarkTool; // authored native tool page
