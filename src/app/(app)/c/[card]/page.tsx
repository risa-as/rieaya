import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

// الرابط الموجود في QR الهوية: /c/CH-00001
export default async function CardLinkPage({ params }: PageProps<"/c/[card]">) {
  await requireUser();
  const { card } = await params;
  const patient = await db.patient.findUnique({ where: { cardNumber: decodeURIComponent(card).toUpperCase() }, select: { id: true } });
  if (!patient) notFound();
  redirect(`/patients/${patient.id}`);
}
