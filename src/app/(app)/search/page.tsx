import Link from "next/link";
import { redirect } from "next/navigation";
import { SearchBox } from "@/components/search-box";
import { Badge, Empty, Thumb } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

/** تحويل "125" أو "ch125" أو "CH-125" إلى CH-00125 */
function toCardNumber(q: string): string | null {
  const m = q.trim().toUpperCase().replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).match(/^(?:CH)?[-\s]?(\d{1,8})$/);
  return m ? "CH-" + m[1].padStart(5, "0") : null;
}

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  await requireUser();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  if (!q) redirect("/");

  const card = toCardNumber(q);
  if (card) {
    const exact = await db.patient.findUnique({ where: { cardNumber: card }, select: { id: true } });
    if (exact) redirect(`/patients/${exact.id}`);
  }

  const results = await db.patient.findMany({
    where: {
      OR: [
        { fullName: { contains: q, mode: "insensitive" } },
        { cardNumber: { contains: q, mode: "insensitive" } },
        { phone: { contains: q } },
      ],
    },
    take: 30,
    orderBy: { fullName: "asc" },
  });
  if (results.length === 1) redirect(`/patients/${results[0].id}`);

  return (
    <div className="space-y-5">
      <SearchBox defaultValue={q} />
      {results.length === 0 ? (
        <Empty>لا توجد نتائج لـ «{q}»</Empty>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {results.map((p) => (
            <Link key={p.id} href={`/patients/${p.id}`} className="card flex items-center gap-3 hover:shadow-md">
              <Thumb src={p.photoUrl} alt={p.fullName} className="h-12 w-12" />
              <div className="flex-1">
                <p className="font-extrabold">{p.fullName}</p>
                <div className="flex flex-wrap gap-1">{p.diseases.map((d) => <Badge key={d}>{d}</Badge>)}</div>
              </div>
              <span className="font-mono font-bold text-brand-700" dir="ltr">{p.cardNumber}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
