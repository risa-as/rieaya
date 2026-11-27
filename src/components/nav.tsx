"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function Nav({ isAdmin, className = "" }: { isAdmin: boolean; className?: string }) {
  const pathname = usePathname();
  const links = [
    { href: "/", label: "الرئيسية" },
    { href: "/patients", label: "المرضى" },
    { href: "/medications", label: "الأدوية" },
    { href: "/messages/manual", label: "رسائل اليوم" },
    { href: "/messages/campaigns", label: "الحملات" },
    { href: "/messages", label: "سجل الرسائل" },
    { href: "/messages/templates", label: "القوالب" },
    ...(isAdmin ? [{ href: "/settings", label: "الإعدادات" }] : []),
  ];
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : href === "/messages" ? pathname === "/messages" : pathname.startsWith(href);

  return (
    <nav className={`flex items-center gap-1 overflow-x-auto [scrollbar-width:none] ${className}`}>
      {links.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className={`flex h-9 shrink-0 items-center rounded-md px-3 text-sm font-bold transition ${
            isActive(l.href) ? "bg-brand-50 text-brand-700" : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
          }`}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
