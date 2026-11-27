import { db } from "./db";

import { COLOR_KEYS, type DiseaseColor } from "./disease-colors";

export { colorOf, COLOR_KEYS, DISEASE_COLORS, type DiseaseColor } from "./disease-colors";

export type DiseaseOption = { name: string; color: string };

/** الأمراض الظاهرة (لنماذج الإضافة والفلاتر) */
export async function getActiveDiseases(): Promise<DiseaseOption[]> {
  return db.disease.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { name: true, color: true },
  });
}

/** كل الأمراض مع عدد المرضى لكل مرض (لصفحة الإعدادات) */
export async function getDiseasesWithCounts() {
  const [list, counts] = await Promise.all([
    db.disease.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.$queryRaw<{ name: string; n: bigint }[]>`
      SELECT d AS name, COUNT(*) AS n FROM (SELECT unnest("diseases") AS d FROM "Patient" WHERE "active" = true) x GROUP BY d`,
  ]);
  const byName = new Map(counts.map((c) => [c.name, Number(c.n)]));
  return list.map((d) => ({ ...d, patients: byName.get(d.name) ?? 0 }));
}

/** يختار لوناً لم يُستخدم كثيراً للمرض الجديد */
export async function nextColor(): Promise<DiseaseColor> {
  const used = await db.disease.groupBy({ by: ["color"], _count: true });
  const n = new Map(used.map((u) => [u.color, u._count]));
  return COLOR_KEYS.filter((c) => c !== "slate").sort((a, b) => (n.get(a) ?? 0) - (n.get(b) ?? 0))[0];
}

export function cleanDiseaseName(raw: string) {
  return raw.replace(/\s+/g, " ").trim().slice(0, 40);
}
