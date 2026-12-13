/**
 * Loads the starting catalogue into an empty database: store settings, the 13
 * categories with sub-categories, Jaypee's equipment list (from the B2B price
 * sheet) and readymade sportswear range, plus homepage banners.
 *
 * It never overwrites anything: rows that already exist (matched by slug / key)
 * are left alone, so it is safe to run again. After seeding, the owner manages
 * everything from /admin.
 *
 *   npm run db:seed              (SEED_STOCK=20 per item / 10 per size by default)
 */
import { connect } from "./_db";

const sql = connect();
const STOCK = Number(process.env.SEED_STOCK || 20);
const STOCK_PER_SIZE = Math.max(1, Math.round(STOCK / 2));

type Cat = { name: string; slug: string; description: string; image?: string; subs: [string, string][] };

const categories: Cat[] = [
  { name: "Cricket", slug: "cricket", description: "Bats, balls, stumps and protective gear for tennis-ball and leather-ball cricket.",
    subs: [["Bats", "cricket-bats"], ["Balls", "cricket-balls"], ["Protective Gear", "cricket-protective-gear"], ["Stumps & Accessories", "cricket-stumps-accessories"]] },
  { name: "Football", slug: "football", description: "Match and training footballs for every ground, plus goalkeeping and training gear.",
    subs: [["Footballs", "footballs"], ["Goalkeeping", "football-goalkeeping"], ["Training Gear", "football-training-gear"]] },
  { name: "Basketball", slug: "basketball", description: "Indoor and outdoor basketballs, hoops and nets.",
    subs: [["Basketballs", "basketballs"], ["Hoops & Nets", "basketball-hoops-nets"]] },
  { name: "Badminton", slug: "badminton", description: "Racquets, shuttlecocks and nets.",
    subs: [["Racquets", "badminton-racquets"], ["Shuttlecocks", "shuttlecocks"], ["Nets", "badminton-nets"]] },
  { name: "Tennis", slug: "tennis", description: "Racquets and balls for court tennis.",
    subs: [["Racquets", "tennis-racquets"], ["Balls", "tennis-balls"]] },
  { name: "Volleyball", slug: "volleyball", description: "Training and match volleyballs and nets.",
    subs: [["Volleyballs", "volleyballs"], ["Nets", "volleyball-nets"]] },
  { name: "Hockey", slug: "hockey", description: "Wooden and composite sticks, balls and goalkeeping gear.",
    subs: [["Sticks", "hockey-sticks"], ["Balls", "hockey-balls"], ["Protective Gear", "hockey-protective-gear"]] },
  { name: "Athletics", slug: "athletics", description: "Track and field equipment and training aids.",
    subs: [["Track & Field", "track-and-field"], ["Timing & Training", "athletics-training"]] },
  { name: "Fitness & Gym Equipment", slug: "fitness-gym-equipment", description: "Weights, mats and resistance training for home and gym.",
    subs: [["Dumbbells & Weights", "dumbbells-weights"], ["Yoga & Mats", "yoga-mats"], ["Resistance Training", "resistance-training"]] },
  { name: "Sports Accessories", slug: "sports-accessories", description: "Kit bags, bottles, supports and everyday accessories.",
    subs: [["Bags", "sports-bags"], ["Bottles", "sports-bottles"], ["Supports & Braces", "supports-braces"]] },
  { name: "Sportswear", slug: "sportswear", image: "/seed/showcase-2.jpg",
    description: "Jaypee's own readymade jerseys, tees, lowers and tracksuits — made in our Ranchi unit.",
    subs: [["Jerseys", "jerseys"], ["T-shirts & Polos", "t-shirts-polos"], ["Lowers & Shorts", "lowers-shorts"], ["Tracksuits", "tracksuits"], ["Caps", "caps"], ["School Uniforms", "school-uniforms"]] },
  { name: "Sports Shoes", slug: "sports-shoes", description: "Running shoes, football boots and court shoes.",
    subs: [["Running", "running-shoes"], ["Football Boots", "football-boots"], ["Court Shoes", "court-shoes"]] },
  { name: "Outdoor Sports Equipment", slug: "outdoor-sports-equipment", description: "Nets, posts and field equipment for grounds and schools.",
    subs: [["Nets & Posts", "nets-posts"], ["Field Equipment", "field-equipment"], ["Outdoor Games", "outdoor-games"]] },
];

type P = {
  name: string; sub: string; brand: string | null; price: number; desc: string;
  featured?: boolean; bestseller?: boolean; sizes?: string[];
};

// Source: website/data/equipment.csv (owner's price sheet; lower bound of each range).
const equipment: P[] = [
  { name: "Cosco Cricket Tennis Balls (Light Weight / Heavy Weight - Pack of 6)", sub: "cricket-balls", brand: "Cosco", price: 530, bestseller: true,
    desc: "Box pack of 6 rubber tennis cricket balls - the highest-volume cricket item in India, used everywhere for gully and recreational ('tennis-ball') cricket. Light and heavy weight variants." },
  { name: "SG / Cosco Kashmir Willow Tennis-Ball Cricket Bat (Full Size)", sub: "cricket-bats", brand: "SG", price: 550, bestseller: true,
    desc: "Kashmir willow bat with scoop, designed for tennis-ball cricket. The default mass-market bat bought by amateur and street players across India." },
  { name: "NIVIA Shining Star Football (Size 5)", sub: "footballs", brand: "Nivia", price: 650, featured: true, bestseller: true,
    desc: "32-panel rubberised hand-stitched football made for hard, rough Indian grounds. All-weather and durable - one of India's best-selling footballs." },
  { name: "NIVIA Graffiti Basketball (Size 7)", sub: "basketballs", brand: "Nivia", price: 600, bestseller: true,
    desc: "8-panel moulded rubber basketball for beginners, playable on all indoor and outdoor surfaces." },
  { name: "SG Club / Cosco Rubber & Season Leather Cricket Ball", sub: "cricket-balls", brand: "SG", price: 250,
    desc: "Alum-tanned 4-piece leather season balls (practice/match/test grade) plus rubber balls. Core consumable for club and academy cricket." },
  { name: "NIVIA G-2020 Volleyball (Size 4)", sub: "volleyballs", brand: "Nivia", price: 606, bestseller: true,
    desc: "18-panel PU-leather match ball with grainy/dimpled texture for indoor and outdoor play." },
  { name: "Vector X Attacker 2.0 Football (Size 5 + Pump)", sub: "footballs", brand: "Vector X", price: 400,
    desc: "32-panel rubber-moulded football with butyl bladder, sold with a pump. A popular budget football for schools and casual play." },
  { name: "Cosco Dribble Basketball (Size 6 / 7)", sub: "basketballs", brand: "Cosco", price: 450,
    desc: "Durable PVC/rubber basketball for schools, beginners and outdoor courts. A long-standing budget favourite in India." },
  { name: "Cosco / SG Cricket Stumps Set (with bails)", sub: "cricket-stumps-accessories", brand: "Cosco", price: 400,
    desc: "Wooden/spring-back stump sets used for practice and matches." },
  { name: "Cosco Super Volley Volleyball (Size 4)", sub: "volleyballs", brand: "Cosco", price: 550,
    desc: "Multi-panel rubberised training volleyball suited to hard surfaces and school/college play." },
  { name: "Cosco Football (Brazil / Madrid / Italia PU range)", sub: "footballs", brand: "Cosco", price: 400,
    desc: "PU-leather machine/hand-stitched footballs in multiple models." },
  { name: "Spalding Entry-Level / TF Series Basketball", sub: "basketballs", brand: "Spalding", price: 500,
    desc: "Entry models from a globally recognised basketball brand, popular with serious recreational players." },
  { name: "SG / SS Kashmir & English Willow Leather-Ball Bat", sub: "cricket-bats", brand: "SG", price: 1500, featured: true,
    desc: "Match-grade willow bats for leather-ball cricket from the brands that lead India's serious-player segment." },
  { name: "NIVIA Storm / Dominator 3.0 Football (Size 5)", sub: "footballs", brand: "Nivia", price: 700, featured: true,
    desc: "Training and FIFA-Basic match footballs; Dominator uses durable soft PU leather. Strong choice for clubs." },
  { name: "Vector X Spike / Ace Volleyball (Size 4)", sub: "volleyballs", brand: "Vector X", price: 350,
    desc: "Rubber-moulded and PU-pasted volleyballs sold with pump." },
  { name: "NIVIA Europa / Street Basketball (Size 5 / 7)", sub: "basketballs", brand: "Nivia", price: 450,
    desc: "Pebbled-texture moulded rubber basketballs for all surfaces." },
  { name: "Wooden Practice Field Hockey Stick (36 inch)", sub: "hockey-sticks", brand: null, price: 250,
    desc: "Solid wooden beginner/practice sticks with rubber grip - the go-to hockey stick for schools and casual play." },
  { name: "Mikasa MVA200 / V200W Volleyball (Size 5)", sub: "volleyballs", brand: "Mikasa", price: 3000, featured: true,
    desc: "Premium FIVB-class match ball, official at top tournaments - the aspirational standard in Indian volleyball." },
  { name: "Vector X Wooden / Composite Field Hockey Stick", sub: "hockey-sticks", brand: "Vector X", price: 400,
    desc: "Branded wooden and entry composite sticks for intermediate players." },
  { name: "SG / SS Batting Gloves & Pads (Protective Set)", sub: "cricket-protective-gear", brand: "SG", price: 700,
    desc: "Leather-palm batting gloves and leg guards for academy and club cricketers." },
  { name: "Alfa AX5 / AX9 Composite Field Hockey Stick", sub: "hockey-sticks", brand: "Alfa", price: 1400, featured: true,
    desc: "Carbon/Kevlar/glass-fibre composite sticks with bag and ball from India's leading dedicated hockey brand." },
  { name: "Cosco / SG Field Hockey Ball (Pack)", sub: "hockey-balls", brand: "Cosco", price: 150,
    desc: "Standard PVC/cork hockey balls used for practice and matches." },
  { name: "Spalding / Wilson Premium Composite Basketball (Size 7)", sub: "basketballs", brand: "Spalding", price: 2000,
    desc: "Indoor composite-leather match balls for advanced players and academies." },
  { name: "Adidas / PUMA Branded Football (Size 5)", sub: "footballs", brand: "Adidas", price: 1200,
    desc: "Premium synthetic footballs with strong brand pull among enthusiasts." },
  { name: "SNS / TK Goalkeeper & Protective Hockey Gear", sub: "hockey-protective-gear", brand: "SNS", price: 800,
    desc: "Goalie sticks, masks and pads for hockey goalkeepers." },
];

const ADULT = ["S", "M", "L", "XL", "XXL"];
const SCHOOL = ["24", "26", "28", "30", "32", "34", "36", "38"];

// Source: website/data/readymade.csv (Jaypee's own readymade range).
const sportswear: P[] = [
  { name: "Club Jersey — Dry-Fit", sub: "jerseys", brand: "Jaypee Sports", price: 350, sizes: ADULT, bestseller: true,
    desc: "Lightweight dry-fit polyester club jersey that wicks sweat and dries fast. Made in Jaypee's Ranchi unit." },
  { name: "Pro Match Jersey — Dot-Knit", sub: "jerseys", brand: "Jaypee Sports", price: 450, sizes: ADULT, featured: true,
    desc: "Breathable dot-knit match jersey built for full-intensity games. Made in Jaypee's Ranchi unit." },
  { name: "Round-Neck Sports Tee", sub: "t-shirts-polos", brand: "Jaypee Sports", price: 250, sizes: ADULT,
    desc: "Everyday round-neck sports tee for training and casual wear." },
  { name: "Polo T-shirt", sub: "t-shirts-polos", brand: "Jaypee Sports", price: 320, sizes: ADULT,
    desc: "Collared sports polo for teams, staff and events." },
  { name: "Sublimation Sports Polo — Blue Wave", sub: "t-shirts-polos", brand: "Jaypee Sports", price: 380, sizes: ADULT, featured: true,
    desc: "Fully sublimated polo with the Blue Wave print — colour that won't crack or fade." },
  { name: "Training Lowers", sub: "lowers-shorts", brand: "Jaypee Sports", price: 300, sizes: ADULT,
    desc: "Comfortable training lowers with an elastic waistband." },
  { name: "Sports Shorts", sub: "lowers-shorts", brand: "Jaypee Sports", price: 220, sizes: ADULT,
    desc: "Lightweight sports shorts for training and matches." },
  { name: "Polyester Tracksuit Set", sub: "tracksuits", brand: "Jaypee Sports", price: 850, sizes: ADULT, featured: true, bestseller: true,
    desc: "Two-piece polyester tracksuit — jacket and lowers — for warm-ups, travel and team wear." },
  { name: "Baseball Cap", sub: "caps", brand: "Jaypee Sports", price: 150,
    desc: "Adjustable sports cap. One size fits most." },
  { name: "House T-shirt (School)", sub: "school-uniforms", brand: "Jaypee Sports", price: 200, sizes: SCHOOL,
    desc: "School house T-shirt in standard school sizes." },
  { name: "School Uniform Set", sub: "school-uniforms", brand: "Jaypee Sports", price: 550, sizes: SCHOOL,
    desc: "School uniform set in standard school sizes." },
];

function slugify(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 120);
}

const settings: Record<string, unknown> = {
  store: {
    name: "Jaypee Sports",
    tagline: "Quality Par Excellence",
    email: "Jaypeesports@gmail.com",
    phone: "9155142770",
    whatsapp: "919155142770",
    address: "Doranda, Ranchi, Jharkhand 834002",
    gstin: "",
    facebook: "https://www.facebook.com/JaypeeSportsSalesPvtLtd",
    instagram: "",
    youtube: "",
  },
  shipping: { flat_rate: 99, free_above: 999 },
  tax: { rate: 12, inclusive: true, label: "GST" },
  payments: { cod_enabled: true, cod_max_order: 10000, online_enabled: true },
  announcement: { enabled: true, text: "Free shipping on orders above ₹999 · Cash on Delivery available" },
};

async function main() {
  await sql.begin(async (tx) => {
    for (const [key, value] of Object.entries(settings)) {
      await tx`insert into settings (key, value) values (${key}, ${tx.json(value as never)}) on conflict (key) do nothing`;
    }

    const catIds = new Map<string, number>();
    for (const [i, c] of categories.entries()) {
      await tx`insert into categories (name, slug, description, image_url, sort_order)
               values (${c.name}, ${c.slug}, ${c.description}, ${c.image ?? null}, ${(i + 1) * 10})
               on conflict (slug) do nothing`;
      const [{ id }] = await tx<{ id: number }[]>`select id from categories where slug = ${c.slug}`;
      catIds.set(c.slug, id);
      for (const [j, [name, slug]] of c.subs.entries()) {
        await tx`insert into categories (name, slug, parent_category_id, sort_order)
                 values (${name}, ${slug}, ${id}, ${(j + 1) * 10}) on conflict (slug) do nothing`;
        const [{ id: sid }] = await tx<{ id: number }[]>`select id from categories where slug = ${slug}`;
        catIds.set(slug, sid);
      }
    }
    const parentOf = new Map<string, string>();
    for (const c of categories) for (const [, s] of c.subs) parentOf.set(s, c.slug);

    let created = 0;
    const all: [P, string][] = [
      ...equipment.map((p, i) => [p, `EQ-${String(i + 1).padStart(3, "0")}`] as [P, string]),
      ...sportswear.map((p, i) => [p, `SW-${String(i + 1).padStart(3, "0")}`] as [P, string]),
    ];
    for (const [p, code] of all) {
      const slug = slugify(p.name);
      const sku = `JPS-${code}`;
      const parent = parentOf.get(p.sub)!;
      const hasSizes = !!p.sizes?.length;
      const [row] = await tx<{ id: number }[]>`
        insert into products (name, slug, sku, short_description, description, category_id, subcategory_id, brand,
                              price, stock_quantity, is_featured, is_bestseller)
        values (${p.name}, ${slug}, ${sku}, ${p.desc.slice(0, 300)}, ${p.desc}, ${catIds.get(parent)!}, ${catIds.get(p.sub)!},
                ${p.brand}, ${p.price}, ${hasSizes ? 0 : STOCK}, ${!!p.featured}, ${!!p.bestseller})
        on conflict (slug) do nothing
        returning id`;
      if (!row) continue;
      created++;
      if (hasSizes) {
        for (const size of p.sizes!) {
          const [v] = await tx<{ id: number }[]>`
            insert into product_variants (product_id, size, sku, stock_quantity)
            values (${row.id}, ${size}, ${`${sku}-${size}`}, ${STOCK_PER_SIZE}) returning id`;
          await tx`insert into inventory_logs (product_id, variant_id, product_name, sku, quantity_changed, stock_after, movement_type, remarks)
                   values (${row.id}, ${v.id}, ${p.name}, ${`${sku}-${size}`}, ${STOCK_PER_SIZE}, ${STOCK_PER_SIZE}, 'initial', 'Opening stock (seed)')`;
        }
      } else if (STOCK > 0) {
        await tx`insert into inventory_logs (product_id, product_name, sku, quantity_changed, stock_after, movement_type, remarks)
                 values (${row.id}, ${p.name}, ${sku}, ${STOCK}, ${STOCK}, 'initial', 'Opening stock (seed)')`;
      }
    }

    const [{ n }] = await tx<{ n: number }[]>`select count(*)::int as n from banners`;
    if (n === 0) {
      await tx`insert into banners (title, subtitle, image_url, cta_label, cta_href, sort_order) values
        ('Kit up for the season', 'Cricket, football, hockey, volleyball and more — from the team that has outfitted state and national squads since 1997.', '/seed/national-games-podium.jpg', 'Shop equipment', '/shop', 10),
        ('Sportswear made in Ranchi', 'Dry-fit jerseys, tracksuits and school wear straight from our own production unit.', '/seed/showcase-1.jpg', 'Shop sportswear', '/category/sportswear', 20)`;
    }

    // A starter coupon, created INACTIVE: the owner switches it on from /admin/coupons.
    await tx`insert into coupons (code, description, discount_type, discount_value, min_order_amount, max_discount, status)
             values ('WELCOME10', '10% off your first order above ₹999 (max ₹300)', 'percentage', 10, 999, 300, 'inactive')
             on conflict do nothing`;

    console.log(`Seeded: ${categories.length} categories, ${created} new products (stock ${STOCK} each / ${STOCK_PER_SIZE} per size).`);
  });
}

main()
  .catch((err) => {
    console.error("Seed failed:", err.message ?? err);
    process.exitCode = 1;
  })
  .finally(() => sql.end());
