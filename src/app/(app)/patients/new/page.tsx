import type { Metadata } from "next";
import Link from "next/link";
import { PatientForm } from "@/components/patient-form";

export const metadata: Metadata = { title: "مريض جديد" };

export default function NewPatientPage() {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6" aria-hidden>
              <circle cx="10" cy="8" r="4" />
              <path d="M3 21c0-4 3.1-7 7-7 1.6 0 3 .5 4.2 1.3M19 15v6M16 18h6" />
            </svg>
          </span>
          <div>
            <h1 className="text-2xl font-extrabold leading-tight text-gray-900">إضافة مريض جديد</h1>
            <p className="mt-0.5 text-sm text-gray-500">يُنشأ رقم هوية خاص بالمريض تلقائياً عند الحفظ، وتصبح الهوية جاهزة للطباعة.</p>
          </div>
        </div>
        <Link href="/patients" className="btn-secondary h-10">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden>
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
          رجوع للمرضى
        </Link>
      </div>
      <PatientForm />
    </div>
  );
}
