"use client";

export function PrintButton({ label = "طباعة" }: { label?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="btn-primary">
      🖨 {label}
    </button>
  );
}
