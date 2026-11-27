"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

type Detector = { detect: (src: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
type TorchTrack = MediaStreamTrack;

const i = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

/** رقم الهوية من محتوى الـ QR (رابط /c/<رقم> أو الرقم نفسه) */
function cardFrom(raw: string) {
  const m = raw.match(/\/c\/([^/?#]+)/);
  return (m ? decodeURIComponent(m[1]) : raw).trim();
}

/**
 * مسح QR بطاقة المريض بالكاميرا.
 * يستخدم BarcodeDetector إن توفر (Chrome/Edge/أندرويد)، وإلا مكتبة jsQR (آيفون/فايرفوكس).
 */
export function QrScanner({
  className = "btn-secondary",
  children = "مسح QR",
}: {
  className?: string;
  children?: ReactNode;
} = {}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [found, setFound] = useState<string | null>(null);
  const [torch, setTorch] = useState<{ on: boolean; track: TorchTrack } | null>(null);
  const [manual, setManual] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);

  // منع تمرير الصفحة خلف النافذة + الإغلاق بزر Esc
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;

    const done = (raw: string) => {
      const card = cardFrom(raw);
      if (!card) return false;
      stopped = true;
      setFound(card);
      navigator.vibrate?.(60);
      setTimeout(() => {
        setOpen(false);
        router.push(`/search?q=${encodeURIComponent(card)}`);
      }, 450);
      return true;
    };

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("الكاميرا غير متاحة في هذا المتصفح. اكتب رقم الهوية في الأسفل.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 1280 } } });
        const video = videoRef.current;
        if (!video || stopped) return;
        video.srcObject = stream;
        await video.play();
        setReady(true);

        const track = stream.getVideoTracks()[0] as TorchTrack;
        if ((track?.getCapabilities?.() as { torch?: boolean } | undefined)?.torch) setTorch({ on: false, track });

        const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
        if (BD) {
          const detector = new BD({ formats: ["qr_code"] });
          const scan = async () => {
            if (stopped) return;
            try {
              const codes = await detector.detect(video);
              if (codes[0]?.rawValue && done(codes[0].rawValue)) return;
            } catch {}
            timer = setTimeout(scan, 250);
          };
          scan();
        } else {
          // بديل لكل المتصفحات: قراءة الإطارات عبر canvas ومكتبة jsQR
          const { default: jsQR } = await import("jsqr");
          const canvas = document.createElement("canvas");
          const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
          const scan = () => {
            if (stopped) return;
            const w = video.videoWidth, h = video.videoHeight;
            if (w && h) {
              const size = Math.min(w, h, 720);
              canvas.width = size;
              canvas.height = size;
              // نقرأ المربع الأوسط فقط (منطقة الإطار)
              const s = Math.min(w, h);
              ctx.drawImage(video, (w - s) / 2, (h - s) / 2, s, s, 0, 0, size, size);
              const img = ctx.getImageData(0, 0, size, size);
              const code = jsQR(img.data, size, size, { inversionAttempts: "dontInvert" });
              if (code?.data && done(code.data)) return;
            }
            timer = setTimeout(scan, 200);
          };
          scan();
        }
      } catch {
        setError("تعذّر فتح الكاميرا. اسمح للموقع باستخدام الكاميرا من إعدادات المتصفح، أو اكتب رقم الهوية في الأسفل.");
      }
    })();

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [open, router]);

  const toggleTorch = async () => {
    if (!torch) return;
    const on = !torch.on;
    try {
      await torch.track.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] });
      setTorch({ ...torch, on });
    } catch {}
  };

  const start = () => {
    setError(null);
    setReady(false);
    setFound(null);
    setTorch(null);
    setManual("");
    setOpen(true);
  };

  const overlay = (
    <div className="fixed inset-0 z-[100] flex flex-col bg-gray-950 text-white" role="dialog" aria-modal="true" aria-label="مسح QR الهوية">
      {/* الشريط العلوي */}
      <div className="flex items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10">
            <svg {...i} className="h-5 w-5"><path d="M4 7V5a1 1 0 011-1h2M17 4h2a1 1 0 011 1v2M20 17v2a1 1 0 01-1 1h-2M7 20H5a1 1 0 01-1-1v-2" /><path d="M8 8h3v3H8zM13 13h3v3h-3zM13 8h3M8 13v3" /></svg>
          </span>
          <div>
            <p className="font-extrabold leading-tight">مسح بطاقة المريض</p>
            <p className="text-xs text-white/60">يُفتح ملف المريض تلقائياً</p>
          </div>
        </div>
        <button type="button" onClick={() => setOpen(false)} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20" aria-label="إغلاق">
          <svg {...i} className="h-5 w-5"><path d="M18 6L6 18M6 6l12 12" /></svg>
        </button>
      </div>

      {/* منطقة الكاميرا */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
        {!error && <video ref={videoRef} className="absolute inset-0 h-full w-full object-cover" playsInline muted />}

        {!error && (
          <>
            {/* تعتيم حول الإطار */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className={`relative aspect-square w-[72vw] max-w-[320px] rounded-2xl shadow-[0_0_0_100vmax_rgba(3,7,18,0.62)] transition ${found ? "bg-emerald-400/25" : ""}`}>
                {/* الزوايا */}
                {[
                  "start-0 top-0 border-s-4 border-t-4 rounded-ss-2xl",
                  "end-0 top-0 border-e-4 border-t-4 rounded-se-2xl",
                  "start-0 bottom-0 border-s-4 border-b-4 rounded-es-2xl",
                  "end-0 bottom-0 border-e-4 border-b-4 rounded-ee-2xl",
                ].map((c) => (
                  <span key={c} className={`absolute h-10 w-10 ${c} ${found ? "border-emerald-400" : "border-brand-400"} transition-colors`} />
                ))}
                {/* خط المسح */}
                {ready && !found && <span className="qr-scan-line absolute inset-x-4 h-0.5 rounded-full bg-brand-400 shadow-[0_0_12px_2px_rgba(45,212,191,0.8)]" />}
                {found && (
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 shadow-lg">
                      <svg {...i} strokeWidth={3} className="h-8 w-8"><path d="M20 6L9 17l-5-5" /></svg>
                    </span>
                  </span>
                )}
              </div>
            </div>

            {!ready && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white/70">
                <span className="h-8 w-8 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                <p className="text-sm">جارٍ تشغيل الكاميرا...</p>
              </div>
            )}
          </>
        )}

        {error && (
          <div className="mx-6 max-w-sm rounded-2xl bg-white/10 p-5 text-center ring-1 ring-white/15">
            <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-400/20 text-amber-300">
              <svg {...i} className="h-6 w-6"><path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" /><path d="M1 1l22 22" /></svg>
            </span>
            <p className="text-sm leading-6 text-white/85">{error}</p>
          </div>
        )}
      </div>

      {/* الأسفل: تعليمات + إدخال يدوي */}
      <div className="space-y-3 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {!error && (
          <div className="flex items-center justify-center gap-3">
            <p className="text-center text-sm text-white/80">{found ? `تم العثور على ${found}` : "ضع رمز QR الموجود على البطاقة داخل الإطار"}</p>
            {torch && (
              <button
                type="button"
                onClick={toggleTorch}
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition ${torch.on ? "bg-amber-300 text-gray-900" : "bg-white/10 text-white hover:bg-white/20"}`}
                aria-label={torch.on ? "إطفاء الإضاءة" : "تشغيل الإضاءة"}
              >
                <svg {...i} className="h-5 w-5"><path d="M18 6l-6 16-6-16h12zM7 2h10v4H7z" /></svg>
              </button>
            )}
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const v = manual.trim();
            if (!v) return;
            setOpen(false);
            router.push(`/search?q=${encodeURIComponent(v)}`);
          }}
          className="mx-auto flex max-w-md gap-2"
        >
          <input
            value={manual}
            onChange={(e) => setManual(e.target.value)}
            inputMode="numeric"
            placeholder="أو اكتب رقم الهوية"
            className="h-12 min-w-0 flex-1 rounded-xl bg-white/10 px-4 text-base text-white outline-none ring-1 ring-white/15 placeholder:text-white/40 focus:ring-2 focus:ring-brand-400"
          />
          <button type="submit" className="h-12 shrink-0 rounded-xl bg-brand-500 px-5 text-sm font-bold text-white transition hover:bg-brand-600">فتح</button>
        </form>
      </div>
    </div>
  );

  return (
    <>
      <button type="button" onClick={start} className={className}>
        {children}
      </button>
      {open && typeof document !== "undefined" && createPortal(overlay, document.body)}
    </>
  );
}
