import { notFound } from "next/navigation";
import { deletePatient } from "@/app/actions/patients";
import { SubmitButton } from "@/components/action-form";
import { PatientForm } from "@/components/patient-form";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export default async function EditPatientPage({ params }: PageProps<"/patients/[id]/edit">) {
  const user = await requireUser();
  const { id } = await params;
  const patient = await db.patient.findUnique({ where: { id } });
  if (!patient) notFound();
  return (
    <>
      <PageHeader title={`تعديل: ${patient.fullName}`} subtitle={`رقم الهوية ${patient.cardNumber}`} />
      <PatientForm patient={patient} />
      {user.role === "ADMIN" && (
        <form action={deletePatient} className="mt-8 border-t pt-6">
          <input type="hidden" name="id" value={patient.id} />
          <SubmitButton className="btn-danger" pendingText="جارٍ الحذف..." confirm="هل أنت متأكد من حذف المريض وكل بياناته؟ لا يمكن التراجع.">
            حذف المريض نهائياً
          </SubmitButton>
        </form>
      )}
    </>
  );
}
