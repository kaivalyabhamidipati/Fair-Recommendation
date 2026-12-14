import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { interactions, products, reviews, sellers, users } from './schema.ts';
import { ensureSeedData } from './seed.ts';

export async function getOrCreateUserByUid(uid: string, email: string, name?: string) {
  await ensureSeedData();
  try {
    const cleanName = (name && name.trim()) || email.split('@')[0] || 'Marketplace Member';
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        name: cleanName,
        role: 'consumer',
        consumerSegment: 'new_user',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning();
    return result[0]!;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getUserWithSeller(uid: string) {
  await ensureSeedData();
  try {
    const [user] = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (!user) return null;
    const [seller] = await db.select().from(sellers).where(eq(sellers.userId, user.id)).limit(1);
    return { user, seller: seller ?? null };
  } catch (error) {
    console.error('Failed to load user profile:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function updateUserProfileAndSeller(
  uid: string,
  payload: {
    name?: string;
    role: 'consumer' | 'seller' | 'admin';
    consumerSegment?: 'mainstream' | 'niche' | 'new_user';
    storeName?: string;
    tier?: 'popular' | 'small' | 'new';
    location?: string;
    bio?: string;
  },
) {
  await ensureSeedData();
  try {
    const [existing] = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (!existing) {
      throw new Error('User record not found.');
    }

    const [updatedUser] = await db
      .update(users)
      .set({
        name: payload.name?.trim() || existing.name,
        role: payload.role,
        consumerSegment: payload.consumerSegment ?? existing.consumerSegment,
      })
      .where(eq(users.id, existing.id))
      .returning();

    let sellerRecord = null;
    if (payload.role === 'seller') {
      const storeName = payload.storeName?.trim() || `${updatedUser!.name}'s Studio`;
      const tier = payload.tier ?? 'new';
      const location = payload.location?.trim() || 'Austin, TX';
      const bio = payload.bio?.trim() || 'Independent storefront registered on Fair Recommend.';

      const [existingSeller] = await db
        .select()
        .from(sellers)
        .where(eq(sellers.userId, existing.id))
        .limit(1);

      if (existingSeller) {
        const [updatedSeller] = await db
          .update(sellers)
          .set({ storeName, tier, location, bio })
          .where(eq(sellers.id, existingSeller.id))
          .returning();
        sellerRecord = updatedSeller!;
      } else {
        const [createdSeller] = await db
          .insert(sellers)
          .values({
            userId: existing.id,
            storeName,
            tier,
            location,
            bio,
            exposureCount: 0,
          })
          .returning();
        sellerRecord = createdSeller!;
      }
    } else {
      const [existingSeller] = await db
        .select()
        .from(sellers)
        .where(eq(sellers.userId, existing.id))
        .limit(1);
      sellerRecord = existingSeller ?? null;
    }

    return { user: updatedUser!, seller: sellerRecord };
  } catch (error) {
    console.error('Failed to update user profile:', error);
    throw new Error('Failed to update account profile.', { cause: error });
  }
}

export async function listFullDataset() {
  await ensureSeedData();
  try {
    const [allUsers, allSellers, allProducts, allInteractions, allReviews] = await Promise.all([
      db.select().from(users),
      db.select().from(sellers),
      db.select().from(products).orderBy(desc(products.createdAt)),
      db.select().from(interactions),
      db.select().from(reviews).orderBy(desc(reviews.createdAt)),
    ]);

    return {
      users: allUsers,
      sellers: allSellers,
      products: allProducts,
      interactions: allInteractions,
      reviews: allReviews,
    };
  } catch (error) {
    console.error('Failed to fetch marketplace dataset:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function createSellerProduct(
  uid: string,
  input: {
    title: string;
    description: string;
    category: string;
    priceCents: number;
    stock: number;
    visualStyle?: string;
    imageUrl?: string;
  },
) {
  await ensureSeedData();
  try {
    const profile = await getUserWithSeller(uid);
    if (!profile || !profile.seller) {
      throw new Error('Seller profile required to list products.');
    }

    const tierBasePop =
      profile.seller.tier === 'popular' ? 0.85 : profile.seller.tier === 'small' ? 0.35 : 0.1;

    const [created] = await db
      .insert(products)
      .values({
        sellerId: profile.seller.id,
        title: input.title.trim(),
        description: input.description.trim(),
        category: input.category.trim(),
        priceCents: input.priceCents,
        stock: input.stock,
        visualStyle: input.visualStyle || 'minimal',
        imageUrl: input.imageUrl || '',
        basePopularity: tierBasePop,
      })
      .returning();

    return created!;
  } catch (error) {
    console.error('Failed to create product:', error);
    throw new Error('Could not create product.', { cause: error });
  }
}

export async function updateSellerProduct(
  uid: string,
  productId: number,
  input: {
    title?: string;
    description?: string;
    category?: string;
    priceCents?: number;
    stock?: number;
  },
) {
  await ensureSeedData();
  try {
    const profile = await getUserWithSeller(uid);
    if (!profile || !profile.seller) {
      throw new Error('Seller profile required.');
    }

    const [existing] = await db
      .select()
      .from(products)
      .where(and(eq(products.id, productId), eq(products.sellerId, profile.seller.id)))
      .limit(1);

    if (!existing) {
      throw new Error('Product not found or not owned by your store.');
    }

    const [updated] = await db
      .update(products)
      .set({
        title: input.title?.trim() ?? existing.title,
        description: input.description?.trim() ?? existing.description,
        category: input.category?.trim() ?? existing.category,
        priceCents: input.priceCents ?? existing.priceCents,
        stock: input.stock ?? existing.stock,
      })
      .where(eq(products.id, productId))
      .returning();

    return updated!;
  } catch (error) {
    console.error('Failed to update product:', error);
    throw new Error('Could not update product.', { cause: error });
  }
}

export async function deleteSellerProduct(uid: string, productId: number) {
  await ensureSeedData();
  try {
    const profile = await getUserWithSeller(uid);
    if (!profile || !profile.seller) {
      throw new Error('Seller profile required.');
    }

    const [existing] = await db
      .select()
      .from(products)
      .where(and(eq(products.id, productId), eq(products.sellerId, profile.seller.id)))
      .limit(1);

    if (!existing) {
      throw new Error('Product not found or not owned by your store.');
    }

    await db.delete(interactions).where(eq(interactions.productId, productId));
    await db.delete(reviews).where(eq(reviews.productId, productId));
    await db.delete(products).where(eq(products.id, productId));

    return { deletedId: productId };
  } catch (error) {
    console.error('Failed to delete product:', error);
    throw new Error('Could not delete product.', { cause: error });
  }
}

export async function logUserInteraction(
  userId: number,
  productId: number,
  interactionType: 'view' | 'click' | 'cart' | 'purchase',
) {
  await ensureSeedData();
  try {
    const weightMap: Record<'view' | 'click' | 'cart' | 'purchase', number> = {
      view: 1,
      click: 2,
      cart: 3,
      purchase: 4,
    };

    const [created] = await db
      .insert(interactions)
      .values({
        userId,
        productId,
        interactionType,
        weight: weightMap[interactionType],
      })
      .returning();

    // Increment seller exposure slightly on click/cart/purchase
    if (interactionType !== 'view') {
      const [prod] = await db
        .select({ sellerId: products.sellerId })
        .from(products)
        .where(eq(products.id, productId))
        .limit(1);

      if (prod) {
        await db
          .update(sellers)
          .set({ exposureCount: sql`${sellers.exposureCount} + 1` })
          .where(eq(sellers.id, prod.sellerId));
      }
    }

    return created!;
  } catch (error) {
    console.error('Failed to record interaction:', error);
    throw new Error('Could not record interaction.', { cause: error });
  }
}

export async function addProductReview(
  userId: number,
  productId: number,
  rating: number,
  comment: string,
) {
  await ensureSeedData();
  try {
    const clampedRating = Math.max(1, Math.min(5, Math.round(rating)));
    const [created] = await db
      .insert(reviews)
      .values({
        userId,
        productId,
        rating: clampedRating,
        comment: comment.trim(),
      })
      .returning();

    // Feedback also feeds into Collaborative Filtering as a weighted signal
    await db.insert(interactions).values({
      userId,
      productId,
      interactionType: clampedRating >= 4 ? 'purchase' : 'click',
      weight: clampedRating * 1.1,
    });

    return created!;
  } catch (error) {
    console.error('Failed to submit review:', error);
    throw new Error('Could not submit review.', { cause: error });
  }
}
