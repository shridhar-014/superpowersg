import Link from "next/link";
import { customerLogout } from "@/app/(shop)/_actions/account";
import { SubmitButton } from "@/components/ui/form";

const LINKS = [
  ["/account", "Profile"],
  ["/account/orders", "Orders"],
  ["/account/addresses", "Addresses"],
  ["/account/wishlist", "Wishlist"],
] as const;

export default function AccountLayout({ children }: LayoutProps<"/account">) {
  return (
    <div className="container-x grid gap-8 py-8 md:grid-cols-[200px_1fr] md:py-10">
      <nav aria-label="Account" className="flex gap-1 overflow-x-auto md:flex-col">
        {LINKS.map(([href, label]) => (
          <Link key={href} href={href} className="whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-semibold hover:bg-canvas">{label}</Link>
        ))}
        <form action={customerLogout}>
          <SubmitButton className="w-full whitespace-nowrap rounded-xl px-4 py-2.5 text-left text-sm font-semibold text-muted hover:bg-canvas">Sign out</SubmitButton>
        </form>
      </nav>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
