import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { CARD_RADIUS, IdCardBack, IdCardFront, type CardBranding } from "@/components/id-card";
import { PrintOptions } from "@/components/print-options";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ageFromBirthYear, formatDate } from "@/lib/format";
import { getSettings } from "@/lib/settings";

export default async function CardPage({ params }: PageProps<"/patients/[id]/card">) {
  await requireUser();
  const { id } = await params;
  const [patient, settings, diseaseColors] = await Promise.all([
    db.patient.findUnique({ where: { id } }),
    getSettings(),
    db.disease.findMany({ select: { name: true, color: true } }),
  ]);
  if (!patient) notFound();

  // الـ QR يحتوي على رابط برقم الهوية فقط — لا يعرض أي بيانات بدون تسجيل دخول
  const appUrl = (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "");
  const qr = await QRCode.toDataURL(`${appUrl}/c/${patient.cardNumber}`, { margin: 0, width: 360, errorCorrectionLevel: "M", color: { dark: "#134e4a" } });

  const colors = new Map(diseaseColors.map((d) => [d.name, d.color]));
  const brand: CardBranding = {
    pharmacyName: settings.pharmacyName,
    pharmacyPhone: settings.pharmacyPhone,
    pharmacyAddress: settings.pharmacyAddress,
    pharmacyHours: settings.pharmacyHours,
    logoUrl: settings.pharmacyLogoUrl,
    showDiseases: settings.cardShowDiseases,
    backNote: settings.cardBackNote,
  };
  const card = {
    name: patient.fullName,
    cardNumber: patient.cardNumber,
    gender: patient.gender,
    age: ageFromBirthYear(patient.birthYear),
    photoUrl: patient.photoUrl,
    diseases: patient.diseases.map((name) => ({ name, color: colors.get(name) })),
    issuedAt: formatDate(patient.createdAt),
  };
  const usingDefaults = settings.pharmacyName === "صيدليتي" || !settings.pharmacyPhone;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm">
            <svg {...icon} className="h-6 w-6">
              <rect x="2.5" y="5" width="19" height="14" rx="2" />
              <circle cx="8.5" cy="11" r="2" />
              <path d="M5.5 16c.6-1.5 1.7-2.2 3-2.2s2.4.7 3 2.2M14 10h4.5M14 13.5h3" />
            </svg>
          </span>
          <div>
            <h1 className="text-2xl font-extrabold leading-tight text-gray-900">هوية المريض</h1>
            <span className="mt-1 inline-flex items-center gap-1.5 rounded-md bg-white px-2 py-0.5 text-xs font-bold text-gray-600 ring-1 ring-inset ring-gray-200">
              <svg {...icon} className="h-3.5 w-3.5 text-brand-600">
                <path d="M3 17l14-14 4 4L7 21l-4-4z" />
                <path d="M7 13l2 2M10 10l2 2M13 7l2 2" />
              </svg>
              <span dir="ltr" className="tabular-nums">85.60 × 53.98 mm</span>
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/patients/${patient.id}`} className="btn-secondary h-10">رجوع</Link>
          <PrintOptions />
        </div>
      </div>

      {/* دليل إعدادات نافذة الطباعة */}
      <div className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-3 sm:flex-row sm:items-center print:hidden">
        <div className="flex items-center gap-2.5 sm:pe-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
            <svg {...icon} className="h-[18px] w-[18px]">
              <path d="M6 9V3h12v6M6 18H4a1 1 0 01-1-1v-6a2 2 0 012-2h14a2 2 0 012 2v6a1 1 0 01-1 1h-2" />
              <rect x="6" y="14" width="12" height="7" rx="1" />
            </svg>
          </span>
          <div className="leading-tight">
            <p className="text-sm font-extrabold text-gray-900">إعدادات الطباعة</p>
            <p className="text-xs text-gray-500">اضبطها في نافذة الطباعة</p>
          </div>
        </div>
        <span className="hidden h-9 w-px bg-gray-200 sm:block" />
        <ol className="grid flex-1 gap-2 sm:grid-cols-3">
          <PrintStep n={1} name="Margins" value="None" />
          <PrintStep n={2} name="Scale" value="100" />
          <PrintStep n={3} name="Background graphics" value="✓" />
        </ol>
      </div>

      {usingDefaults && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm print:hidden">
          <p className="font-semibold text-amber-900">أكمل بيانات الصيدلية (الاسم، الهاتف، الشعار، العنوان) لتظهر على البطاقة.</p>
          <Link href="/settings#card" className="font-bold text-amber-800 underline-offset-4 hover:underline">الإعدادات ←</Link>
        </div>
      )}

      <div className="grid gap-8 py-4 lg:grid-cols-2 print:block print:p-0">
        <figure className="card-sheet space-y-2 print:space-y-0">
          <figcaption className="text-center text-xs font-bold text-gray-500 print:hidden">الوجه الأمامي</figcaption>
          <div className="mx-auto max-w-[440px] shadow-xl ring-1 ring-black/5 print:max-w-none print:shadow-none print:ring-0" style={{ borderRadius: CARD_RADIUS }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <IdCardFront brand={brand} patient={card} qr={<img src={qr} alt="QR" className="h-full w-full" />} />
          </div>
        </figure>
        <figure className="card-sheet card-back space-y-2 print:space-y-0">
          <figcaption className="text-center text-xs font-bold text-gray-500 print:hidden">الوجه الخلفي</figcaption>
          <div className="mx-auto max-w-[440px] shadow-xl ring-1 ring-black/5 print:max-w-none print:shadow-none print:ring-0" style={{ borderRadius: CARD_RADIUS }}>
            <IdCardBack brand={brand} />
          </div>
        </figure>
      </div>
    </div>
  );
}

const icon = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

/** خطوة من إعدادات نافذة الطباعة (أسماء الخيارات بالإنجليزية كما تظهر في Chrome) */
function PrintStep({ n, name, value }: { n: number; name: string; value: string }) {
  return (
    <li className="flex h-10 items-center gap-2 rounded-lg bg-gray-50 pe-1 ps-1.5 ring-1 ring-inset ring-gray-200">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white text-[11px] font-extrabold text-brand-700 ring-1 ring-inset ring-gray-200">
        {n}
      </span>
      <span className="min-w-0 flex-1 truncate text-xs font-bold text-gray-600" dir="ltr">
        {name}
      </span>
      <span className="flex h-7 min-w-9 shrink-0 items-center justify-center rounded-md bg-brand-600 px-2 text-xs font-extrabold text-white" dir="ltr">
        {value}
      </span>
    </li>
  );
}
