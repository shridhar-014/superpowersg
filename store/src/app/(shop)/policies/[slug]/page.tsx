import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Skeleton } from "@/components/ui/misc";
import { getSettings, type Settings } from "@/lib/settings";

// Policy pages are generated from the live store settings (shipping charges, COD
// limits, contact details), so they always match what checkout actually does.

const STORES = [
  { name: "Ranchi — Doranda", address: "C/O Jaypee Sports, Bharti Compound, South Kusai, Doranda, Ranchi, Jharkhand 834002" },
  { name: "Ranchi — Lalpur", address: "G-7, Kali Tower, Near Lalpur Thana, HV Road, Lalpur, Ranchi, Jharkhand 834001" },
  { name: "Kolkata — Gopalpur", address: "Siddha Pines, Natunpara, Bablatala, Gopalpur 1, Kolkata, West Bengal 700136" },
];

const PAGES: Record<string, { title: string; description: string; body: (s: Settings) => ReactNode }> = {
  shipping: {
    title: "Shipping policy",
    description: "Delivery charges, timelines and coverage for Jaypee Sports orders.",
    body: (s) => (
      <>
        <p>We deliver across India through trusted courier partners.</p>
        <h2>Charges</h2>
        <ul>
          {s.shipping.free_above > 0 && <li>Free delivery on orders of ₹{s.shipping.free_above} or more (after discounts).</li>}
          <li>{s.shipping.flat_rate > 0 ? `A flat delivery charge of ₹${s.shipping.flat_rate} applies to smaller orders.` : "Delivery is free on all orders."}</li>
        </ul>
        <h2>Dispatch & delivery time</h2>
        <p>In-stock items are usually dispatched within 1–3 working days. Delivery typically takes 3–7 working days depending on your location. Custom or printed teamwear is made to order — we will confirm the timeline with you.</p>
        <h2>Tracking</h2>
        <p>Once your order ships, the courier name and tracking number appear on your order page. You can always check it on the <Link href="/track">Track order</Link> page.</p>
        {s.payments.cod_enabled && (
          <>
            <h2>Cash on Delivery</h2>
            <p>Cash on Delivery is available{s.payments.cod_max_order > 0 ? ` for orders up to ₹${s.payments.cod_max_order}` : ""}. Please keep the exact amount ready.</p>
          </>
        )}
      </>
    ),
  },
  returns: {
    title: "Returns & refunds",
    description: "How to return an item and get a refund from Jaypee Sports.",
    body: (s) => (
      <>
        <p>We want you to be happy with your gear. If something isn&apos;t right, contact us within 7 days of delivery.</p>
        <h2>Eligible returns</h2>
        <ul>
          <li>Items must be unused, unwashed and in their original packaging with tags.</li>
          <li>Damaged, defective or wrong items are replaced or refunded in full, including delivery charges.</li>
          <li>Customised, printed or made-to-order products can only be returned if they are defective.</li>
        </ul>
        <h2>How to request a return</h2>
        <p>Call or WhatsApp us{s.store.phone ? ` on +91 ${s.store.phone}` : ""} with your order number and photos of the item. We&apos;ll arrange a pickup or share the return address.</p>
        <h2>Refunds</h2>
        <p>Once we receive and check the item, refunds for online payments go back to the original payment method, usually within 5–7 working days. Cash on Delivery orders are refunded by bank transfer or UPI.</p>
        <h2>Cancellations</h2>
        <p>You can cancel an order from your account before it is packed. After dispatch, please contact us.</p>
      </>
    ),
  },
  privacy: {
    title: "Privacy policy",
    description: "How Jaypee Sports collects and uses your information.",
    body: (s) => (
      <>
        <p>This policy explains what information {s.store.name} collects when you use this website and how we use it.</p>
        <h2>What we collect</h2>
        <ul>
          <li>Details you give us at checkout or registration: name, phone, email and delivery address.</li>
          <li>Order history, wishlist and saved addresses linked to your account.</li>
          <li>Basic technical data needed to run the site securely (such as IP address for fraud and abuse prevention).</li>
        </ul>
        <h2>How we use it</h2>
        <p>Only to process and deliver your orders, provide customer support, keep your account secure and — if you subscribe — send occasional updates. We never sell your data.</p>
        <h2>Payments</h2>
        <p>Online payments are processed by Razorpay. Your card, UPI and bank details are entered on Razorpay&apos;s secure page and are never stored on our servers.</p>
        <h2>Cookies</h2>
        <p>We use essential cookies to keep your cart and sign-in session. We do not use advertising cookies.</p>
        <h2>Your choices</h2>
        <p>You can update your details in your account at any time, or contact us to delete your account{s.store.email ? ` at ${s.store.email}` : ""}.</p>
      </>
    ),
  },
  terms: {
    title: "Terms of service",
    description: "Terms for shopping at Jaypee Sports online.",
    body: (s) => (
      <>
        <p>By using this website and placing an order with {s.store.name}, you agree to these terms.</p>
        <h2>Products & pricing</h2>
        <p>Prices are in Indian Rupees{s.tax.inclusive ? " and include applicable taxes" : ""}. We try to keep product information and stock accurate; if an error occurs we will contact you and you may cancel for a full refund.</p>
        <h2>Orders</h2>
        <p>An order is confirmed when it is accepted by us. We may decline or cancel orders in case of stock issues, pricing errors or suspected fraud, with a full refund of any amount paid.</p>
        <h2>Bulk & custom orders</h2>
        <p>Team kits, printed apparel and institutional orders are quoted separately. Contact us for custom pricing and timelines.</p>
        <h2>Contact</h2>
        <p>Questions about these terms? See our <Link href="/policies/contact">contact page</Link>.</p>
      </>
    ),
  },
  contact: {
    title: "Contact us",
    description: "Call, WhatsApp, email or visit Jaypee Sports in Ranchi and Kolkata.",
    body: (s) => (
      <>
        <p>We&apos;re happy to help with orders, sizing, bulk and team requirements.</p>
        <ul>
          {s.store.phone && <li>Phone: <a href={`tel:+91${s.store.phone}`}>+91 {s.store.phone}</a></li>}
          {s.store.whatsapp && <li>WhatsApp: <a href={`https://wa.me/${s.store.whatsapp}`} target="_blank" rel="noopener noreferrer">Chat with us</a></li>}
          {s.store.email && <li>Email: <a href={`mailto:${s.store.email}`}>{s.store.email}</a></li>}
        </ul>
        <h2>Visit our stores</h2>
        <ul>
          {STORES.map((st) => (
            <li key={st.name}>
              <b>{st.name}</b>: {st.address} ·{" "}
              <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(st.address)}`} target="_blank" rel="noopener noreferrer">Directions</a>
            </li>
          ))}
        </ul>
      </>
    ),
  },
};

export function generateStaticParams() {
  return Object.keys(PAGES).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/policies/[slug]">): Promise<Metadata> {
  const page = PAGES[(await params).slug];
  return page ? { title: page.title, description: page.description, alternates: { canonical: `/policies/${(await params).slug}` } } : {};
}

export default function PolicyPage({ params }: PageProps<"/policies/[slug]">) {
  return (
    <article className="container-x max-w-3xl py-10 md:py-14">
      <Suspense fallback={<><Skeleton className="mb-6 h-10 w-64" /><Skeleton className="h-96" /></>}>
        <Policy params={params} />
      </Suspense>
    </article>
  );
}

async function Policy({ params }: Pick<PageProps<"/policies/[slug]">, "params">) {
  const { slug } = await params;
  const page = PAGES[slug];
  if (!page) notFound();
  const settings = await getSettings();
  return (
    <>
      <h1 className="mb-6 text-3xl font-bold tracking-tight md:text-4xl">{page.title}</h1>
      <div className="grid gap-4 leading-relaxed text-ink-2 [&_a]:font-semibold [&_a]:text-ink [&_a]:underline [&_h2]:mt-4 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-ink [&_ul]:grid [&_ul]:list-disc [&_ul]:gap-2 [&_ul]:pl-5">
        {page.body(settings)}
      </div>
    </>
  );
}
