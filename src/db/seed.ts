import { count } from 'drizzle-orm';
import { db } from './index.ts';
import { interactions, products, reviews, sellers, users } from './schema.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureSeedData(): Promise<void> {
  if (seedPromise) {
    return seedPromise;
  }

  seedPromise = (async () => {
    try {
      const [{ value: existingUsers }] = await db.select({ value: count() }).from(users);
      if (existingUsers > 0) {
        return;
      }

      // 1. Seed Users (Consumers + 3 Showcase Sellers: A=Popular, B=Small, C=New + Admin)
      const insertedUsers = await db
        .insert(users)
        .values([
          {
            uid: 'seed_seller_a',
            email: 'studio@northstar-goods.example',
            name: 'Claire Mercer',
            role: 'seller',
            consumerSegment: 'mainstream',
          },
          {
            uid: 'seed_seller_b',
            email: 'craft@kilnandloom.example',
            name: 'Mateo Alvarez',
            role: 'seller',
            consumerSegment: 'niche',
          },
          {
            uid: 'seed_seller_c',
            email: 'hello@solsticegoods.example',
            name: 'Nadia Okafor',
            role: 'seller',
            consumerSegment: 'new_user',
          },
          {
            uid: 'seed_consumer_maya',
            email: 'maya.lin@example.com',
            name: 'Maya Lin',
            role: 'consumer',
            consumerSegment: 'mainstream',
          },
          {
            uid: 'seed_consumer_devon',
            email: 'devon.brooks@example.com',
            name: 'Devon Brooks',
            role: 'consumer',
            consumerSegment: 'niche',
          },
          {
            uid: 'seed_consumer_elena',
            email: 'elena.vance@example.com',
            name: 'Elena Vance',
            role: 'consumer',
            consumerSegment: 'mainstream',
          },
          {
            uid: 'seed_consumer_marcus',
            email: 'marcus.reid@example.com',
            name: 'Marcus Reid',
            role: 'consumer',
            consumerSegment: 'new_user',
          },
        ])
        .returning();

      const byUid = new Map(insertedUsers.map((u) => [u.uid, u]));

      // 2. Seed Sellers (Seller A Popular, Seller B Small, Seller C New)
      const insertedSellers = await db
        .insert(sellers)
        .values([
          {
            userId: byUid.get('seed_seller_a')!.id,
            storeName: 'Seller A · Northstar Studio',
            tier: 'popular',
            location: 'Seattle, WA',
            bio: 'Established architectural homeware and desk object flagship with high historical volume.',
            exposureCount: 440,
          },
          {
            userId: byUid.get('seed_seller_b')!.id,
            storeName: 'Seller B · Kiln & Loom',
            tier: 'small',
            location: 'Asheville, NC',
            bio: 'Small two-person ceramic and woven textile studio producing limited seasonal batches.',
            exposureCount: 74,
          },
          {
            userId: byUid.get('seed_seller_c')!.id,
            storeName: 'Seller C · Solstice Goods',
            tier: 'new',
            location: 'Santa Fe, NM',
            bio: 'Newly registered maker crafting botanical apothecary goods, walnut trays, and studio lighting.',
            exposureCount: 14,
          },
        ])
        .returning();

      const sellerA = insertedSellers.find((s) => s.tier === 'popular')!;
      const sellerB = insertedSellers.find((s) => s.tier === 'small')!;
      const sellerC = insertedSellers.find((s) => s.tier === 'new')!;

      // 3. Seed 12 Curated Products across the 3 Seller Tiers
      const insertedProducts = await db
        .insert(products)
        .values([
          // Seller A (Popular) - high base popularity
          {
            sellerId: sellerA.id,
            title: 'Cantilever Brass & Matte Task Lamp',
            description:
              'Articulated solid brass arm with anodized charcoal shade and warm 2700K LED diffuser for architectural desks.',
            category: 'Lighting',
            priceCents: 24500,
            stock: 42,
            imageUrl: '/src/assets/images/product_brass_desk_lamp_1797228886140.jpg',
            visualStyle: 'lamp',
            basePopularity: 0.94,
          },
          {
            sellerId: sellerA.id,
            title: 'Precision Walnut Desk Organizer',
            description:
              'CNC-milled American black walnut tray with solid brass pen cradle and felt-lined phone dock.',
            category: 'Desk & Hardware',
            priceCents: 13800,
            stock: 60,
            imageUrl: '/src/assets/images/product_walnut_keyboard_tray_1797228886052.jpg',
            visualStyle: 'walnut',
            basePopularity: 0.91,
          },
          {
            sellerId: sellerA.id,
            title: 'Studio Stoneware Carafe Set',
            description:
              'High-volume flagship matte glaze pour-over set engineered for thermal retention and daily brewing.',
            category: 'Ceramics & Dining',
            priceCents: 9800,
            stock: 85,
            imageUrl: '/src/assets/images/product_ceramic_pour_over_1797228885361.jpg',
            visualStyle: 'ceramic',
            basePopularity: 0.89,
          },
          {
            sellerId: sellerA.id,
            title: 'Architectural Linen Hardcover Ledger',
            description:
              'Lay-flat thread-bound 120gsm archival paper notebook wrapped in Belgian bookcloth.',
            category: 'Desk & Hardware',
            priceCents: 4200,
            stock: 110,
            imageUrl: '',
            visualStyle: 'ledger',
            basePopularity: 0.85,
          },

          // Seller B (Small Seller) - high craft quality, lower historical exposure
          {
            sellerId: sellerB.id,
            title: 'Speckled Clay Pour-Over Dripper',
            description:
              'Wheel-thrown raw iron-flecked stoneware cone paired with hand-fitted glass window carafe.',
            category: 'Ceramics & Dining',
            priceCents: 8600,
            stock: 14,
            imageUrl: '/src/assets/images/product_ceramic_pour_over_1797228885361.jpg',
            visualStyle: 'ceramic',
            basePopularity: 0.42,
          },
          {
            sellerId: sellerB.id,
            title: 'Herringbone Oatmeal Merino Throw',
            description:
              'Loom-woven 100% extra-fine merino wool blanket finished with hand-knotted fringe in small runs.',
            category: 'Textiles',
            priceCents: 16500,
            stock: 9,
            imageUrl: '/src/assets/images/product_merino_throw_1797228887136.jpg',
            visualStyle: 'textile',
            basePopularity: 0.39,
          },
          {
            sellerId: sellerB.id,
            title: 'Raw Clay Matcha & Tea Vessel',
            description:
              'Wood-fired stoneware chawan with subtle ash glaze variation and balanced thumb rest.',
            category: 'Ceramics & Dining',
            priceCents: 5400,
            stock: 18,
            imageUrl: '',
            visualStyle: 'vessel',
            basePopularity: 0.36,
          },
          {
            sellerId: sellerB.id,
            title: 'Unbleached Belgian Flax Table Runner',
            description:
              'Heavyweight stonewashed linen runner woven on shuttle looms with mitered corners.',
            category: 'Textiles',
            priceCents: 7200,
            stock: 12,
            imageUrl: '',
            visualStyle: 'textile',
            basePopularity: 0.34,
          },

          // Seller C (New Seller) - newly registered, near-zero baseline exposure
          {
            sellerId: sellerC.id,
            title: 'Cedarwood & Sandalwood Amber Candle',
            description:
              'Small-batch soy and beeswax blend infused with Atlas cedar, sandalwood, and hinoki bark.',
            category: 'Apothecary',
            priceCents: 4800,
            stock: 20,
            imageUrl: '/src/assets/images/product_botanical_candle_1797228887881.jpg',
            visualStyle: 'candle',
            basePopularity: 0.14,
          },
          {
            sellerId: sellerC.id,
            title: 'Hand-Planed Mesquite Pen & Key Tray',
            description:
              'Compact desk catchall carved from reclaimed desert hardwood and finished with pure tung oil.',
            category: 'Desk & Hardware',
            priceCents: 6400,
            stock: 15,
            imageUrl: '',
            visualStyle: 'walnut',
            basePopularity: 0.12,
          },
          {
            sellerId: sellerC.id,
            title: 'Warm Alabaster Table Sconce',
            description:
              'Turned solid brass base topped with hand-honed translucent alabaster cylinder.',
            category: 'Lighting',
            priceCents: 18500,
            stock: 8,
            imageUrl: '',
            visualStyle: 'lamp',
            basePopularity: 0.11,
          },
          {
            sellerId: sellerC.id,
            title: 'Desert Vetiver Linen Room Mist',
            description:
              'Steam-distilled botanical hydrosol mist in reusable UV-protective amber apothecary glass.',
            category: 'Apothecary',
            priceCents: 3600,
            stock: 24,
            imageUrl: '',
            visualStyle: 'apothecary',
            basePopularity: 0.1,
          },
        ])
        .returning();

      const maya = byUid.get('seed_consumer_maya')!;
      const devon = byUid.get('seed_consumer_devon')!;
      const elena = byUid.get('seed_consumer_elena')!;
      const marcus = byUid.get('seed_consumer_marcus')!;

      const prod = (idx: number) => insertedProducts[idx]!.id;

      // 4. Seed Collaborative Filtering Interaction Matrix
      // Notice: Maya & Elena share strong tastes across Ceramics, Lighting, Desk & Hardware.
      // Elena already rated Seller B & Seller C items highly, giving CF a strong collaborative signal
      // that Seller B & C are genuinely relevant to Maya—even though popularity bias hides them!
      await db.insert(interactions).values([
        // Maya (mainstream shopper - heavily interacted with Seller A so far)
        { userId: maya.id, productId: prod(0), interactionType: 'purchase', weight: 4 },
        { userId: maya.id, productId: prod(1), interactionType: 'purchase', weight: 4 },
        { userId: maya.id, productId: prod(2), interactionType: 'cart', weight: 3 },
        { userId: maya.id, productId: prod(3), interactionType: 'click', weight: 2 },
        { userId: maya.id, productId: prod(4), interactionType: 'view', weight: 1 },

        // Elena (similar taste neighbor to Maya, discovered Seller B & C items)
        { userId: elena.id, productId: prod(0), interactionType: 'purchase', weight: 4 },
        { userId: elena.id, productId: prod(1), interactionType: 'cart', weight: 3 },
        { userId: elena.id, productId: prod(4), interactionType: 'purchase', weight: 4 },
        { userId: elena.id, productId: prod(5), interactionType: 'purchase', weight: 4 },
        { userId: elena.id, productId: prod(8), interactionType: 'purchase', weight: 4 },
        { userId: elena.id, productId: prod(9), interactionType: 'cart', weight: 3 },
        { userId: elena.id, productId: prod(10), interactionType: 'click', weight: 2 },

        // Devon (niche craft & textile enthusiast)
        { userId: devon.id, productId: prod(5), interactionType: 'purchase', weight: 4 },
        { userId: devon.id, productId: prod(6), interactionType: 'purchase', weight: 4 },
        { userId: devon.id, productId: prod(7), interactionType: 'cart', weight: 3 },
        { userId: devon.id, productId: prod(8), interactionType: 'purchase', weight: 4 },
        { userId: devon.id, productId: prod(11), interactionType: 'purchase', weight: 4 },
        { userId: devon.id, productId: prod(4), interactionType: 'click', weight: 2 },

        // Marcus (new user / cold-start consumer)
        { userId: marcus.id, productId: prod(2), interactionType: 'view', weight: 1 },
        { userId: marcus.id, productId: prod(8), interactionType: 'click', weight: 2 },
      ]);

      // 5. Seed Reviews (Customer feedback feeding quality & CF signals)
      await db.insert(reviews).values([
        {
          userId: maya.id,
          productId: prod(0),
          rating: 5,
          comment: 'Solid brass joints hold position effortlessly. Warm glare-free light.',
        },
        {
          userId: elena.id,
          productId: prod(0),
          rating: 5,
          comment: 'Heavy weighted base and crisp finish. Worth every dollar.',
        },
        {
          userId: maya.id,
          productId: prod(1),
          rating: 5,
          comment: 'Walnut grain is continuous and the brass insert fits fountain pens neatly.',
        },
        {
          userId: elena.id,
          productId: prod(4),
          rating: 5,
          comment: 'From a small studio in Asheville—retains heat better than mass-produced carafes.',
        },
        {
          userId: devon.id,
          productId: prod(5),
          rating: 5,
          comment: 'Dense merino weave with zero scratchiness. Feels heirloom quality.',
        },
        {
          userId: elena.id,
          productId: prod(5),
          rating: 4,
          comment: 'Beautiful natural oatmeal tone and substantial drape.',
        },
        {
          userId: devon.id,
          productId: prod(6),
          rating: 5,
          comment: 'Subtle wood-ash speckles make each cup genuinely one of a kind.',
        },
        {
          userId: elena.id,
          productId: prod(8),
          rating: 5,
          comment: 'Discovered this new maker last week—clean burn and grounded cedar scent.',
        },
        {
          userId: devon.id,
          productId: prod(8),
          rating: 5,
          comment: 'Complex botanical scent without artificial sweetness.',
        },
        {
          userId: devon.id,
          productId: prod(11),
          rating: 5,
          comment: 'Fresh vetiver finish on bedding, zero residue.',
        },
      ]);
    } catch (error) {
      seedPromise = null;
      console.error('Seed data initialization failed:', error);
      throw new Error('Failed to initialize marketplace catalog.', { cause: error });
    }
  })();

  return seedPromise;
}
