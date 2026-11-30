import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { RegisterForm } from "./register-form";

export const metadata = { title: "Daftar" };

export default function RegisterPage() {
  return (
    <AuthCard
      title="Daftarkan klinik Anda"
      subtitle="Buat organisasi dan mulai uji coba gratis 14 hari."
      footer={
        <>
          Sudah punya akun?{" "}
          <Link href="/login" className="font-medium text-[var(--color-brand)] hover:underline">
            Masuk
          </Link>
        </>
      }
    >
      <RegisterForm />
    </AuthCard>
  );
}
