"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

type Detector = { detect: (src: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

/** مسح QR الهوية بكاميرا الموبايل (يعمل على Chrome/Edge للأندرويد والحاسبة) */
export function QrScanner({
  className = "btn-secondary",
  children = "📷 مسح QR",
}: {
  className?: string;
  children?: ReactNode;
} = {}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;

    (async () => {
      const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
      if (!BD) {
        setError("المتصفح لا يدعم المسح المباشر. استخدم كاميرا الموبايل العادية لمسح QR وسيفتح الرابط تلقائياً، أو اكتب الرقم.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (!videoRef.current) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        const detector = new BD({ formats: ["qr_code"] });
        const scan = async () => {
          if (stopped || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            const raw = codes[0]?.rawValue;
            if (raw) {
              const match = raw.match(/\/c\/([^/?#]+)/);
              const card = match ? decodeURIComponent(match[1]) : raw.trim();
              setOpen(false);
              router.push(`/search?q=${encodeURIComponent(card)}`);
              return;
            }
          } catch {}
          timer = setTimeout(scan, 300);
        };
        scan();
      } catch {
        setError("تعذر فتح الكاميرا. تأكد من إعطاء الإذن (والموقع يعمل عبر https).");
      }
    })();

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [open, router]);

  return (
    <>
      <button type="button" onClick={() => { setError(null); setOpen(true); }} className={className}>
        {children}
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => setOpen(false)}>
          <div className="w-full max-w-md rounded-2xl bg-white p-4" onClick={(e) => e.stopPropagation()}>
            <p className="mb-3 font-bold">وجّه الكاميرا نحو QR الهوية</p>
            {error ? (
              <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{error}</p>
            ) : (
              <video ref={videoRef} className="aspect-square w-full rounded-xl bg-black object-cover" playsInline muted />
            )}
            <button type="button" onClick={() => setOpen(false)} className="btn-secondary mt-3 w-full">إغلاق</button>
          </div>
        </div>
      )}
    </>
  );
}
