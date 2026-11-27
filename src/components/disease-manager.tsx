import {
  addDiseaseAction,
  deleteDiseaseAction,
  moveDiseaseAction,
  toggleDiseaseAction,
  updateDiseaseAction,
} from "@/app/actions/diseases";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { colorOf, COLOR_KEYS, DISEASE_COLORS, getDiseasesWithCounts } from "@/lib/diseases";

const i = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

/** قسم إدارة الأمراض المزمنة في صفحة الإعدادات */
export async function DiseaseManager() {
  const list = await getDiseasesWithCounts();
  const visible = list.filter((d) => d.active).length;

  return (
    <section className="card overflow-hidden p-0 sm:p-0">
      {/* الرأس */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 bg-gradient-to-l from-brand-50/70 to-white p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm">
            <svg {...i} className="h-5 w-5">
              <path d="M19.5 12.6L12 20l-7.5-7.4A4.6 4.6 0 0112 6.6a4.6 4.6 0 017.5 6z" />
              <path d="M8 12h2l1-2 2 4 1-2h2" />
            </svg>
          </span>
          <div>
            <h2 className="font-extrabold text-gray-900">الأمراض المزمنة</h2>
            <p className="text-xs text-gray-500">
              {visible} ظاهر · {list.length - visible} مخفي — تظهر في نموذج المريض والفلاتر والحملات
            </p>
          </div>
        </div>

        <ActionForm action={addDiseaseAction} resetOnSuccess className="w-full sm:w-auto">
          <div className="flex items-center gap-1 rounded-lg border border-gray-300 bg-white p-1 focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-200">
            <input name="name" required minLength={2} maxLength={40} placeholder="اسم مرض جديد" className="h-9 min-w-0 flex-1 bg-transparent px-2.5 text-sm outline-none sm:w-52" />
            <SubmitButton className="btn h-9 bg-brand-600 px-3.5 py-0 text-white hover:bg-brand-700" pendingText="...">
              <svg {...i} className="h-4 w-4"><path d="M12 5v14M5 12h14" /></svg>
              إضافة
            </SubmitButton>
          </div>
        </ActionForm>
      </div>

      {/* القائمة */}
      <ul className="divide-y divide-gray-100">
        {list.map((d, idx) => {
          const c = colorOf(d.color);
          return (
            <li key={d.id} className={`flex items-start ${d.active ? "" : "bg-gray-50/70"}`}>
              {/* الترتيب — خارج الصف القابل للنقر */}
              <div className="flex shrink-0 flex-col py-3.5 ps-3 sm:ps-4">
                <MoveButton id={d.id} dir="up" disabled={idx === 0} />
                <MoveButton id={d.id} dir="down" disabled={idx === list.length - 1} />
              </div>
              <details className="group min-w-0 flex-1">
                <summary className="flex cursor-pointer list-none items-center gap-3 py-3 pe-4 ps-2 transition hover:bg-gray-50 sm:pe-5 [&::-webkit-details-marker]:hidden">
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-extrabold text-white ${c.solid} ${d.active ? "" : "opacity-40"}`}>
                    {d.name.trim().charAt(0)}
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className={`truncate font-bold ${d.active ? "text-gray-900" : "text-gray-400 line-through decoration-gray-300"}`}>{d.name}</p>
                    <p className="text-xs text-gray-500">{d.patients ? `${d.patients} مريض` : "غير مستخدم"}</p>
                  </div>

                  {!d.active && <span className="rounded-md bg-gray-200 px-2 py-0.5 text-xs font-bold text-gray-600">مخفي</span>}

                  <span className="flex h-8 items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2.5 text-xs font-bold text-gray-600 transition group-open:border-brand-200 group-open:bg-brand-50 group-open:text-brand-700">
                    <svg {...i} className="h-3.5 w-3.5"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4 12.5-12.5z" /></svg>
                    تعديل
                  </span>
                </summary>

                {/* لوحة التعديل */}
                <div className="space-y-4 border-t border-dashed border-gray-200 bg-gray-50/60 py-4 pe-4 ps-2 sm:pe-5 sm:ps-14">
                  <ActionForm action={updateDiseaseAction} className="space-y-3">
                    <input type="hidden" name="id" value={d.id} />
                    <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                      <div>
                        <label className="label">الاسم</label>
                        <input name="name" defaultValue={d.name} required minLength={2} maxLength={40} className="input h-10 py-0" />
                      </div>
                      <div>
                        <span className="label">اللون</span>
                        <div className="flex flex-wrap gap-1.5">
                          {COLOR_KEYS.map((k) => (
                            <label key={k} className="cursor-pointer" title={k}>
                              <input type="radio" name="color" value={k} defaultChecked={d.color === k} className="peer sr-only" />
                              <span className={`block h-7 w-7 rounded-md ${DISEASE_COLORS[k].solid} ring-offset-2 transition peer-checked:ring-2 peer-checked:ring-gray-900 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-400`} />
                            </label>
                          ))}
                        </div>
                      </div>
                    </div>
                    {d.patients > 0 && (
                      <p className="text-xs text-gray-500">تغيير الاسم يُطبَّق تلقائياً على {d.patients} مريض وعلى الحملات المرتبطة.</p>
                    )}
                    <SubmitButton className="btn-primary h-9 py-0">حفظ التعديل</SubmitButton>
                  </ActionForm>

                  <div className="flex flex-wrap gap-2 border-t border-gray-200 pt-3">
                    <form action={toggleDiseaseAction}>
                      <input type="hidden" name="id" value={d.id} />
                      <SubmitButton className="btn-secondary h-9 py-0 text-xs" pendingText="...">
                        {d.active ? "إخفاء من القوائم" : "إظهار في القوائم"}
                      </SubmitButton>
                    </form>
                    <form action={deleteDiseaseAction}>
                      <input type="hidden" name="id" value={d.id} />
                      <SubmitButton
                        className="btn h-9 border border-red-200 bg-white py-0 text-xs text-red-600 hover:bg-red-50"
                        pendingText="..."
                        tone="danger"
                        confirmTitle={d.patients ? `إخفاء «${d.name}»؟` : `حذف «${d.name}» نهائياً؟`}
                        confirm={
                          d.patients
                            ? `هذا المرض مسجّل عند ${d.patients} مريض، لذلك سيُخفى من القوائم بدل حذفه ويبقى ظاهراً في ملفاتهم.`
                            : "لا يوجد مرضى مرتبطون بهذا المرض. سيُحذف من القائمة ولا يمكن التراجع عن ذلك."
                        }
                        confirmLabel={d.patients ? "إخفاء المرض" : "حذف نهائي"}
                      >
                        {d.patients ? "حذف (سيُخفى)" : "حذف نهائي"}
                      </SubmitButton>
                    </form>
                  </div>
                </div>
              </details>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function MoveButton({ id, dir, disabled }: { id: string; dir: "up" | "down"; disabled: boolean }) {
  const arrow = <svg {...i} className="h-3.5 w-3.5"><path d={dir === "up" ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} /></svg>;
  return (
    <form action={moveDiseaseAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="dir" value={dir} />
      {disabled ? (
        <span className="flex h-4 w-6 items-center justify-center text-gray-400 opacity-25">{arrow}</span>
      ) : (
        <SubmitButton
          pendingText="..."
          ariaLabel={dir === "up" ? "تحريك للأعلى" : "تحريك للأسفل"}
          className="flex h-4 w-6 items-center justify-center rounded text-gray-400 transition hover:bg-gray-200 hover:text-gray-700 [&_svg.animate-spin]:h-3 [&_svg.animate-spin]:w-3"
        >
          {arrow}
        </SubmitButton>
      )}
    </form>
  );
}
