"use client";

import { useState } from "react";

type Opt = { value: string; label: string; official: boolean };
type Values = Record<string, string>;

/** حقول المزود: تظهر حسب المزود المختار */
export function ProviderFields({ options, values, secretsSet }: { options: Opt[]; values: Values; secretsSet: Record<string, boolean> }) {
  const [provider, setProvider] = useState(values.whatsappProvider);
  const current = options.find((o) => o.value === provider);

  const field = (name: string, label: string, opts: { secret?: boolean; placeholder?: string } = {}) => (
    <div>
      <label className="label">{label}</label>
      <input
        name={name}
        type={opts.secret ? "password" : "text"}
        className="input"
        dir="ltr"
        autoComplete="off"
        defaultValue={opts.secret ? "" : values[name]}
        placeholder={opts.secret ? (secretsSet[name] ? "•••••• محفوظ — اكتب قيمة جديدة للتغيير" : "غير محفوظ") : opts.placeholder}
      />
    </div>
  );

  return (
    <div className="space-y-4">
      <div>
        <span className="label">طريقة الإرسال الآلي</span>
        <div className="grid gap-2 sm:grid-cols-2">
          {options.map((o) => {
            const on = provider === o.value;
            const [name, note] = o.label.split(" (");
            return (
              <label
                key={o.value}
                className={`relative flex cursor-pointer items-start gap-3 rounded-lg border p-3 pe-9 transition ${
                  on ? "border-brand-500 bg-brand-50/50 ring-2 ring-brand-100" : "border-gray-200 bg-white hover:border-gray-300"
                } ${o.value === "none" ? "sm:col-span-2" : ""}`}
              >
                <input type="radio" name="whatsappProvider" value={o.value} checked={on} onChange={() => setProvider(o.value)} className="sr-only" />
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    o.value === "none" ? "bg-gray-100 text-gray-500" : o.official ? "bg-sky-50 text-sky-600" : "bg-emerald-50 text-emerald-600"
                  }`}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px]" aria-hidden>
                    {o.value === "none" ? (
                      <path d="M18 8a6 6 0 01-9.4 4.9L3 18.5V21h2.5l1.6-1.6M14 4a6 6 0 016 6" />
                    ) : o.official ? (
                      <><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3z" /><path d="M9 12l2 2 4-4" /></>
                    ) : (
                      <path d="M21 12a8 8 0 01-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1121 12z" />
                    )}
                  </svg>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-extrabold text-gray-900" dir="auto">{name}</span>
                  <span className="mt-0.5 block text-[11px] text-gray-500">{note ? note.replace(/\)$/, "") : "الرسائل ترسلها أنت عبر واتساب"}</span>
                </span>
                {on && (
                  <span className="absolute end-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-white">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="h-3 w-3" aria-hidden><path d="M20 6L9 17l-5-5" /></svg>
                  </span>
                )}
              </label>
            );
          })}
        </div>
        {current && !current.official && provider !== "none" && (
          <p className="mt-3 rounded-lg bg-amber-50 p-2.5 text-xs leading-5 text-amber-900 ring-1 ring-inset ring-amber-200">
            مزود غير رسمي: لا يحتاج توثيق، لكن هناك خطر حظر الرقم. استخدم رقماً منفصلاً، وأبقِ الفاصل بين الرسائل والحد اليومي معقولين.
          </p>
        )}
        {current?.official && (
          <p className="mt-3 rounded-lg bg-sky-50 p-2.5 text-xs leading-5 text-sky-900 ring-1 ring-inset ring-sky-200">
            مزود رسمي: يحتاج حساب Meta Business. الرسائل الحرة تُقبل فقط خلال 24 ساعة من آخر رسالة من المريض.
          </p>
        )}
      </div>

      {provider === "greenapi" && (
        <div className="grid gap-3 rounded-lg bg-gray-50 p-3.5 ring-1 ring-inset ring-gray-100 sm:grid-cols-2">
          {field("greenapiIdInstance", "idInstance", { placeholder: "7103xxxxxx" })}
          {field("greenapiApiToken", "apiTokenInstance", { secret: true })}
          <div className="sm:col-span-2">{field("greenapiApiUrl", "apiUrl (من لوحة Green API)", { placeholder: "https://7103.api.greenapi.com" })}</div>
          <p className="text-xs text-gray-500 sm:col-span-2">
            سجّل في green-api.com ← أنشئ Instance ← امسح الـ QR من واتساب الموبايل ← انسخ القيم هنا.
          </p>
        </div>
      )}
      {provider === "ultramsg" && (
        <div className="grid gap-3 rounded-lg bg-gray-50 p-3.5 ring-1 ring-inset ring-gray-100 sm:grid-cols-2">
          {field("ultramsgInstanceId", "Instance ID", { placeholder: "instance12345" })}
          {field("ultramsgToken", "Token", { secret: true })}
        </div>
      )}
      {provider === "meta" && (
        <div className="grid gap-3 rounded-lg bg-gray-50 p-3.5 ring-1 ring-inset ring-gray-100 sm:grid-cols-2">
          {field("metaPhoneNumberId", "Phone Number ID")}
          {field("metaAccessToken", "Access Token", { secret: true })}
          {field("metaApiVersion", "API Version", { placeholder: "v21.0" })}
        </div>
      )}
      {provider === "twilio" && (
        <div className="grid gap-3 rounded-lg bg-gray-50 p-3.5 ring-1 ring-inset ring-gray-100 sm:grid-cols-2">
          {field("twilioAccountSid", "Account SID")}
          {field("twilioAuthToken", "Auth Token", { secret: true })}
          {field("twilioWhatsappFrom", "رقم المرسل", { placeholder: "+14155238886" })}
        </div>
      )}

      {/* إبقاء قيم المزودين الآخرين عند الحفظ */}
      {["greenapiIdInstance", "greenapiApiUrl", "ultramsgInstanceId", "metaPhoneNumberId", "metaApiVersion", "twilioAccountSid", "twilioWhatsappFrom"]
        .filter((k) => !k.startsWith(provider))
        .map((k) => <input key={k} type="hidden" name={k} value={values[k] ?? ""} />)}
    </div>
  );
}
