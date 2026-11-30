export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-[var(--color-background)] px-6 py-12">
      {children}
    </div>
  );
}
