import Link from "next/link";
import { HeroSearch } from "@/components/hero-search";
import { HomeStat, Icons, Meta } from "@/components/home-stat";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { daysAgo, endOfLocalDay, formatLongToday, greeting, startOfLocalDay } from "@/lib/format";
import { getDueReminders } from "@/lib/messaging";
import { refillInfo } from "@/lib/patient-status";

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const user = await requireUser();
  const { error } = await searchParams;
  const [activePatients, newPatients, meds, queued, failed, sentToday, due] = await Promise.all([
    db.patient.findMany({ where: { active: true }, select: { lastDispensedAt: true, refillIntervalDays: true, nextRefillAt: true } }),
    db.patient.count({ where: { active: true, createdAt: { gte: daysAgo(30) } } }),
    db.medication.count({ where: { active: true } }),
    db.message.count({ where: { status: "QUEUED" } }),
    db.message.count({ where: { status: "FAILED", createdAt: { gte: daysAgo(7) } } }),
    db.message.count({ where: { status: { in: ["SENT", "DELIVERED", "READ", "MANUAL"] }, sentAt: { gte: startOfLocalDay() } } }),
    getDueReminders(endOfLocalDay()),
  ]);

  const states = activePatients.map((p) => refillInfo(p).state);
  const overdue = states.filter((s) => s === "overdue").length;
  const dueToday = states.filter((s) => s === "today").length;
  const toDispense = overdue + dueToday;

  return (
    <div className="space-y-6">
      {error === "forbidden" && <p className="rounded-xl bg-red-50 p-3 font-semibold text-red-700">هذه الصفحة للمدير فقط.</p>}
      <HeroSearch name={user.name} greeting={greeting()} today={formatLongToday()} />

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <HomeStat
          href="/patients"
          label="المرضى النشطون"
          value={activePatients.length}
          unit="مريض"
          tone="brand"
          icon={Icons.users}
          meta={newPatients ? <Meta tone="green">+{newPatients} خلال آخر 30 يوماً</Meta> : <Meta>لا إضافات جديدة هذا الشهر</Meta>}
          cta="قائمة المرضى"
        />
        <HomeStat
          href={overdue ? "/patients?view=overdue" : "/patients?view=today"}
          label="بحاجة إلى صرف"
          value={toDispense}
          unit="مريض"
          tone={overdue ? "red" : "amber"}
          icon={Icons.pill}
          meta={
            toDispense === 0 ? (
              <Meta tone="green">لا أحد مستحق اليوم</Meta>
            ) : overdue ? (
              <Meta tone="red">منهم {overdue} متأخر عن موعده</Meta>
            ) : (
              <Meta tone="amber">{dueToday} مستحق اليوم</Meta>
            )
          }
          cta="عرض المستحقين"
        />
        <HomeStat
          href="/messages/manual"
          label="تذكيرات اليوم"
          value={due.length}
          unit="تذكير"
          tone="amber"
          icon={Icons.bell}
          meta={due.length ? <Meta tone="amber">جاهزة للإرسال الآن</Meta> : <Meta tone="green">لا تذكيرات معلّقة</Meta>}
          cta="رسائل اليوم"
        />
        <HomeStat
          href={failed ? "/messages?status=FAILED" : "/messages"}
          label="رسائل أُرسلت اليوم"
          value={sentToday}
          unit="رسالة"
          tone="sky"
          icon={Icons.chat}
          meta={
            failed ? (
              <Meta tone="red">{failed} فشلت خلال الأسبوع</Meta>
            ) : queued ? (
              <Meta tone="amber">{queued} في الانتظار</Meta>
            ) : (
              <Meta tone="green">لا رسائل عالقة</Meta>
            )
          }
          cta="سجل الرسائل"
        />
      </section>

      <section className="flex flex-wrap gap-2">
        <Link href="/patients/new" className="btn-primary">+ مريض جديد</Link>
        <Link href="/messages/campaigns" className="btn-secondary">رسالة جماعية</Link>
        <Link href="/medications" className="btn-secondary">
          مكتبة الأدوية
          <span className="rounded-md bg-gray-100 px-1.5 text-xs text-gray-600">{meds}</span>
        </Link>
      </section>
    </div>
  );
}
