import type { Metadata } from "next";
import Image from "next/image";
import LoginForm from "./login-form";

export const metadata: Metadata = { title: "Admin sign in", robots: { index: false, follow: false } };

export default function AdminLoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-ink px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3 text-white">
          <Image src="/brand/jp-logo.svg" alt="" width={124} height={56} className="h-14 w-auto invert" priority />
          <p className="eyebrow !text-white/60">Jaypee Sports</p>
          <h1 className="text-2xl font-bold">Store admin</h1>
        </div>
        <div className="card p-6">
          <LoginForm />
        </div>
        <p className="mt-6 text-center text-xs text-white/50">Authorised staff only. Sign-in attempts are logged.</p>
      </div>
    </main>
  );
}
