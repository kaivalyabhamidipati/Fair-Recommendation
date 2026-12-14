import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  addProductReview,
  createSellerProduct,
  deleteSellerProduct,
  getOrCreateUserByUid,
  getUserWithSeller,
  listFullDataset,
  logUserInteraction,
  updateSellerProduct,
  updateUserProfileAndSeller,
} from './src/db/queries.ts';
import { optionalAuth, requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { evaluateSystemFairness, generateRecommendationsForUser } from './src/server/recommender.ts';

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Current authenticated user + seller profile
  app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const name = typeof req.user!.name === 'string' ? req.user!.name : undefined;
      await getOrCreateUserByUid(uid, email, name);
      const profile = await getUserWithSeller(uid);
      res.json(profile);
    } catch (error) {
      console.error('GET /api/me failed:', error);
      res.status(500).json({ error: 'Failed to load user profile.' });
    }
  });

  // Update user role / consumer segment / seller storefront profile
  app.post('/api/me/profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const authName = typeof req.user!.name === 'string' ? req.user!.name : undefined;
      await getOrCreateUserByUid(uid, email, authName);

      const { name, role, consumerSegment, storeName, tier, location, bio } = req.body ?? {};
      if (!['consumer', 'seller', 'admin'].includes(role)) {
        res.status(400).json({ error: 'Invalid account role.' });
        return;
      }
      if (consumerSegment && !['mainstream', 'niche', 'new_user'].includes(consumerSegment)) {
        res.status(400).json({ error: 'Invalid consumer segment.' });
        return;
      }
      if (tier && !['popular', 'small', 'new'].includes(tier)) {
        res.status(400).json({ error: 'Invalid seller tier.' });
        return;
      }

      const updated = await updateUserProfileAndSeller(uid, {
        name: typeof name === 'string' ? name.slice(0, 80) : undefined,
        role,
        consumerSegment,
        storeName: typeof storeName === 'string' ? storeName.slice(0, 80) : undefined,
        tier,
        location: typeof location === 'string' ? location.slice(0, 60) : undefined,
        bio: typeof bio === 'string' ? bio.slice(0, 280) : undefined,
      });

      res.json(updated);
    } catch (error) {
      console.error('POST /api/me/profile failed:', error);
      res.status(500).json({ error: 'Failed to update profile.' });
    }
  });

  // Public demo consumer personas + seller tiers summary
  app.get('/api/personas', async (_req, res) => {
    try {
      const dataset = await listFullDataset();
      const consumers = dataset.users
        .filter((u) => u.role === 'consumer')
        .map((u) => ({
          id: u.id,
          name: u.name,
          consumerSegment: u.consumerSegment,
          interactionCount: dataset.interactions.filter((i) => i.userId === u.id).length,
        }));
      res.json({ consumers, sellers: dataset.sellers });
    } catch (error) {
      console.error('GET /api/personas failed:', error);
      res.status(500).json({ error: 'Failed to load marketplace personas.' });
    }
  });

  // Public product catalog with search & filters + reviews
  app.get('/api/products', async (req, res) => {
    try {
      const dataset = await listFullDataset();
      const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
      const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
      const sellerTier = typeof req.query.sellerTier === 'string' ? req.query.sellerTier.trim() : '';

      const sellerMap = new Map(dataset.sellers.map((s) => [s.id, s]));
      const userMap = new Map(dataset.users.map((u) => [u.id, u]));

      const enriched = dataset.products
        .map((product) => {
          const seller = sellerMap.get(product.sellerId)!;
          const productReviews = dataset.reviews
            .filter((r) => r.productId === product.id)
            .map((r) => ({
              id: r.id,
              rating: r.rating,
              comment: r.comment,
              authorName: userMap.get(r.userId)?.name ?? 'Verified Shopper',
              createdAt: r.createdAt,
            }));

          const avgRating =
            productReviews.length > 0
              ? Number(
                  (
                    productReviews.reduce((sum, r) => sum + r.rating, 0) /
                    productReviews.length
                  ).toFixed(2),
                )
              : 4.7;

          return {
            ...product,
            seller,
            avgRating,
            reviewCount: productReviews.length,
            reviews: productReviews,
          };
        })
        .filter((item) => {
          if (category && category !== 'All' && item.category !== category) return false;
          if (sellerTier && sellerTier !== 'all' && item.seller.tier !== sellerTier) return false;
          if (q) {
            const hay = `${item.title} ${item.description} ${item.category} ${item.seller.storeName}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });

      const categories = Array.from(new Set(dataset.products.map((p) => p.category)));
      res.json({ products: enriched, categories, sellers: dataset.sellers });
    } catch (error) {
      console.error('GET /api/products failed:', error);
      res.status(500).json({ error: 'Failed to load products.' });
    }
  });

  // Seller creates product (requires authenticated seller)
  app.post('/api/products', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const { title, description, category, priceCents, stock, visualStyle, imageUrl } = req.body ?? {};
      if (
        typeof title !== 'string' ||
        !title.trim() ||
        typeof description !== 'string' ||
        !description.trim() ||
        typeof category !== 'string' ||
        !category.trim() ||
        typeof priceCents !== 'number' ||
        priceCents <= 0
      ) {
        res.status(400).json({ error: 'Title, description, category, and positive price are required.' });
        return;
      }

      const created = await createSellerProduct(uid, {
        title: title.slice(0, 120),
        description: description.slice(0, 500),
        category: category.slice(0, 60),
        priceCents: Math.round(priceCents),
        stock: typeof stock === 'number' && stock >= 0 ? Math.round(stock) : 20,
        visualStyle: typeof visualStyle === 'string' ? visualStyle.slice(0, 30) : 'minimal',
        imageUrl: typeof imageUrl === 'string' && imageUrl.startsWith('/src/assets/') ? imageUrl : '',
      });

      res.status(201).json({ product: created });
    } catch (error) {
      console.error('POST /api/products failed:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to create product.' });
    }
  });

  // Seller updates own product
  app.patch('/api/products/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const productId = Number(req.params.id);
      if (!Number.isInteger(productId) || productId <= 0) {
        res.status(400).json({ error: 'Invalid product ID.' });
        return;
      }
      const { title, description, category, priceCents, stock } = req.body ?? {};
      const updated = await updateSellerProduct(uid, productId, {
        title: typeof title === 'string' ? title.slice(0, 120) : undefined,
        description: typeof description === 'string' ? description.slice(0, 500) : undefined,
        category: typeof category === 'string' ? category.slice(0, 60) : undefined,
        priceCents: typeof priceCents === 'number' && priceCents > 0 ? Math.round(priceCents) : undefined,
        stock: typeof stock === 'number' && stock >= 0 ? Math.round(stock) : undefined,
      });

      res.json({ product: updated });
    } catch (error) {
      console.error('PATCH /api/products/:id failed:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update product.' });
    }
  });

  // Seller deletes own product
  app.delete('/api/products/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const productId = Number(req.params.id);
      if (!Number.isInteger(productId) || productId <= 0) {
        res.status(400).json({ error: 'Invalid product ID.' });
        return;
      }
      const result = await deleteSellerProduct(uid, productId);
      res.json(result);
    } catch (error) {
      console.error('DELETE /api/products/:id failed:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to delete product.' });
    }
  });

  // Personalized Collaborative Filtering + Fairness Re-ranking Recommendations
  app.get('/api/recommendations', optionalAuth, async (req: AuthRequest, res) => {
    try {
      const dataset = await listFullDataset();
      const rawLambda = Number(req.query.lambda);
      const lambda = Number.isFinite(rawLambda) ? Math.max(0, Math.min(1, rawLambda)) : 0.45;
      const category = typeof req.query.category === 'string' ? req.query.category : undefined;
      const requestedPersonaId = Number(req.query.personaId);

      let targetUser =
        Number.isInteger(requestedPersonaId) && requestedPersonaId > 0
          ? dataset.users.find((u) => u.id === requestedPersonaId)
          : undefined;

      if (!targetUser && req.user) {
        targetUser = dataset.users.find((u) => u.uid === req.user!.uid);
        if (!targetUser) {
          const email = req.user.email ?? '';
          const name = typeof req.user.name === 'string' ? req.user.name : undefined;
          targetUser = await getOrCreateUserByUid(req.user.uid, email, name);
        }
      }

      if (!targetUser) {
        targetUser =
          dataset.users.find((u) => u.uid === 'seed_consumer_maya') ?? dataset.users[0];
      }

      const recommendations = targetUser
        ? generateRecommendationsForUser(dataset, targetUser.id, lambda, category)
        : [];

      res.json({
        targetUser: targetUser
          ? {
              id: targetUser.id,
              name: targetUser.name,
              consumerSegment: targetUser.consumerSegment,
            }
          : null,
        lambda,
        recommendations,
      });
    } catch (error) {
      console.error('GET /api/recommendations failed:', error);
      res.status(500).json({ error: 'Failed to generate recommendations.' });
    }
  });

  // Log interaction (authenticated user)
  app.post('/api/interactions', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const name = typeof req.user!.name === 'string' ? req.user!.name : undefined;
      const user = await getOrCreateUserByUid(uid, email, name);

      const { productId, interactionType } = req.body ?? {};
      if (
        !Number.isInteger(productId) ||
        productId <= 0 ||
        !['view', 'click', 'cart', 'purchase'].includes(interactionType)
      ) {
        res.status(400).json({ error: 'Invalid interaction payload.' });
        return;
      }

      const interaction = await logUserInteraction(user.id, productId, interactionType);
      res.status(201).json({ interaction });
    } catch (error) {
      console.error('POST /api/interactions failed:', error);
      res.status(500).json({ error: 'Failed to record interaction.' });
    }
  });

  // Submit review & rating (authenticated user)
  app.post('/api/reviews', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const name = typeof req.user!.name === 'string' ? req.user!.name : undefined;
      const user = await getOrCreateUserByUid(uid, email, name);

      const { productId, rating, comment } = req.body ?? {};
      if (
        !Number.isInteger(productId) ||
        productId <= 0 ||
        typeof rating !== 'number' ||
        rating < 1 ||
        rating > 5 ||
        typeof comment !== 'string' ||
        !comment.trim()
      ) {
        res.status(400).json({ error: 'Valid productId, rating (1-5), and comment are required.' });
        return;
      }

      const review = await addProductReview(user.id, productId, rating, comment.slice(0, 500));
      res.status(201).json({ review });
    } catch (error) {
      console.error('POST /api/reviews failed:', error);
      res.status(500).json({ error: 'Failed to submit review.' });
    }
  });

  // Admin Fairness & Evaluation Metrics (NDCG, Exposure Disparity, Diversity, Consumer Parity)
  app.get('/api/admin/metrics', async (req, res) => {
    try {
      const dataset = await listFullDataset();
      const rawLambda = Number(req.query.lambda);
      const lambda = Number.isFinite(rawLambda) ? Math.max(0, Math.min(1, rawLambda)) : 0.45;
      const metrics = evaluateSystemFairness(dataset, lambda, 6);
      res.json({
        metrics,
        totals: {
          users: dataset.users.length,
          sellers: dataset.sellers.length,
          products: dataset.products.length,
          interactions: dataset.interactions.length,
          reviews: dataset.reviews.length,
        },
      });
    } catch (error) {
      console.error('GET /api/admin/metrics failed:', error);
      res.status(500).json({ error: 'Failed to evaluate fairness metrics.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Fair Recommend server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
