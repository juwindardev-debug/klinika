import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { AcceptForm } from "./accept-form";

export const metadata = { title: "Terima undangan" };

export default async function AcceptInvitePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  if (!token) {
    return (
      <AuthCard title="Undangan tidak valid" subtitle="Tautan undangan tidak lengkap.">
        <Link href="/login" className="text-sm font-medium text-[var(--color-brand)] hover:underline">
          Kembali ke halaman masuk
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Terima undangan staf"
      subtitle="Buat akun Anda untuk bergabung dengan klinik ini."
    >
      <AcceptForm token={token} />
    </AuthCard>
  );
}
