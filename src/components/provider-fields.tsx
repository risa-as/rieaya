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
        <label className="label">المزود المستخدم للإرسال الآلي</label>
        <select name="whatsappProvider" className="input" value={provider} onChange={(e) => setProvider(e.target.value)}>
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        {current && !current.official && provider !== "none" && (
          <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
            مزود غير رسمي: لا يحتاج توثيق، لكن هناك خطر حظر الرقم. استخدم رقماً منفصلاً، وأبقِ الفاصل بين الرسائل والحد اليومي معقولين.
          </p>
        )}
        {current?.official && (
          <p className="mt-2 rounded-lg bg-sky-50 p-2 text-xs text-sky-900">
            مزود رسمي: يحتاج حساب Meta Business. الرسائل الحرة تُقبل فقط خلال 24 ساعة من آخر رسالة من المريض.
          </p>
        )}
      </div>

      {provider === "greenapi" && (
        <div className="grid gap-3 sm:grid-cols-2">
          {field("greenapiIdInstance", "idInstance", { placeholder: "7103xxxxxx" })}
          {field("greenapiApiToken", "apiTokenInstance", { secret: true })}
          <div className="sm:col-span-2">{field("greenapiApiUrl", "apiUrl (من لوحة Green API)", { placeholder: "https://7103.api.greenapi.com" })}</div>
          <p className="text-xs text-gray-500 sm:col-span-2">
            سجّل في green-api.com ← أنشئ Instance ← امسح الـ QR من واتساب الموبايل ← انسخ القيم هنا.
          </p>
        </div>
      )}
      {provider === "ultramsg" && (
        <div className="grid gap-3 sm:grid-cols-2">
          {field("ultramsgInstanceId", "Instance ID", { placeholder: "instance12345" })}
          {field("ultramsgToken", "Token", { secret: true })}
        </div>
      )}
      {provider === "meta" && (
        <div className="grid gap-3 sm:grid-cols-2">
          {field("metaPhoneNumberId", "Phone Number ID")}
          {field("metaAccessToken", "Access Token", { secret: true })}
          {field("metaApiVersion", "API Version", { placeholder: "v21.0" })}
        </div>
      )}
      {provider === "twilio" && (
        <div className="grid gap-3 sm:grid-cols-2">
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
