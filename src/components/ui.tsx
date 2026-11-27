import Link from "next/link";
import type { ReactNode } from "react";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold text-gray-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-gray-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Badge({ children, className = "bg-gray-100 text-gray-700" }: { children: ReactNode; className?: string }) {
  return <span className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-bold ${className}`}>{children}</span>;
}

export function StatCard({ label, value, href, tone = "brand" }: { label: string; value: ReactNode; href?: string; tone?: "brand" | "amber" | "red" | "sky" }) {
  const tones = {
    brand: "text-brand-700",
    amber: "text-amber-600",
    red: "text-red-600",
    sky: "text-sky-700",
  };
  const body = (
    <div className="card h-full transition hover:shadow-md">
      <p className="text-sm text-gray-500">{label}</p>
      <p className={`mt-1 text-3xl font-extrabold ${tones[tone]}`}>{value}</p>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border-2 border-dashed border-gray-200 p-8 text-center text-gray-500">{children}</div>;
}

/** صورة من مجلد الرفع أو بديل بالأحرف الأولى */
export function Thumb({ src, alt, className = "h-16 w-16" }: { src?: string | null; alt: string; className?: string }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} className={`${className} rounded-xl object-cover bg-gray-100`} loading="lazy" />;
  }
  return (
    <div className={`${className} flex items-center justify-center rounded-xl bg-brand-50 text-lg font-extrabold text-brand-700`}>
      {alt.trim().slice(0, 2)}
    </div>
  );
}
