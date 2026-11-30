import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { LoginForm } from "./login-form";

export const metadata = { title: "Masuk" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ invited?: string }>;
}) {
  const { invited } = await searchParams;

  return (
    <AuthCard
      title="Masuk ke Klinika"
      subtitle="Kelola jadwal, pasien, dan operasional klinik Anda."
      footer={
        <>
          Belum punya akun?{" "}
          <Link href="/register" className="font-medium text-[var(--color-brand)] hover:underline">
            Daftarkan klinik
          </Link>
        </>
      }
    >
      <LoginForm invitedEmail={invited} />
    </AuthCard>
  );
}
