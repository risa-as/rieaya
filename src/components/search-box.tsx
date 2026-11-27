import { QrScanner } from "./qr-scanner";

export function SearchBox({ defaultValue = "", autoFocus = false }: { defaultValue?: string; autoFocus?: boolean }) {
  return (
    <form action="/search" className="flex flex-col gap-2 sm:flex-row">
      <input
        name="q"
        defaultValue={defaultValue}
        autoFocus={autoFocus}
        className="input flex-1 py-4 text-center text-2xl font-bold tracking-wider"
        placeholder="رقم الهوية أو الاسم"
        autoComplete="off"
        required
      />
      <div className="flex gap-2">
        <button className="btn-primary flex-1 px-8 py-4 text-lg">بحث</button>
        <QrScanner />
      </div>
    </form>
  );
}
