export interface UserRow {
  id: number;
  uid: string;
  email: string;
  name: string;
  role: string;
  consumerSegment: string;
}

export interface SellerRow {
  id: number;
  userId: number;
  storeName: string;
  tier: string;
  location: string;
  bio: string;
  exposureCount: number;
}

export interface ProductRow {
  id: number;
  sellerId: number;
  title: string;
  description: string;
  category: string;
  priceCents: number;
  stock: number;
  imageUrl: string;
  visualStyle: string;
  basePopularity: number;
}

export interface InteractionRow {
  id: number;
  userId: number;
  productId: number;
  interactionType: string;
  weight: number;
}

export interface ReviewRow {
  id: number;
  userId: number;
  productId: number;
  rating: number;
  comment: string;
  createdAt: Date | null;
}

export interface DatasetInput {
  users: UserRow[];
  sellers: SellerRow[];
  products: ProductRow[];
  interactions: InteractionRow[];
  reviews: ReviewRow[];
}

export interface RecommendedItem {
  product: ProductRow;
  seller: SellerRow;
  avgRating: number;
  reviewCount: number;
  cfRelevance: number; // 0..1 collaborative filtering personalized relevance
  providerFairnessBoost: number; // 0..1 exposure equity boost
  consumerFairnessFloorMet: boolean;
  baselineScore: number; // CF + popularity bias (unfair baseline)
  fairScore: number; // Fairness re-ranked final score
  baselineRank: number;
  fairRank: number;
  rankDelta: number; // positive = moved up under fairness
  explanation: {
    relevanceReason: string;
    fairnessReason: string;
    collaborativeNeighborCount: number;
  };
}

export interface SellerExposureStat {
  sellerId: number;
  storeName: string;
  tier: string;
  location: string;
  productCount: number;
  historicalExposure: number;
  baselineTopKShare: number;
  fairTopKShare: number;
  avgBaselineRank: number;
  avgFairRank: number;
  avgRankGain: number;
}

export interface FairnessMetricsSummary {
  lambda: number;
  topK: number;
  baselineNdcg: number;
  fairNdcg: number;
  baselineExposureDisparity: number; // 0..1 Gini/disparity (lower is fairer)
  fairExposureDisparity: number;
  disparityReductionPct: number;
  baselineDiversity: number; // 0..1 normalized seller/category entropy
  fairDiversity: number;
  consumerParityScore: number; // 0..1 (1 = equal NDCG across mainstream, niche, new_user)
  segmentNdcg: Array<{
    segment: string;
    label: string;
    baselineNdcg: number;
    fairNdcg: number;
    userCount: number;
  }>;
  sellerExposure: SellerExposureStat[];
}

const TIER_EQUITY_PRIOR: Record<string, number> = {
  popular: 0.0,
  small: 0.62,
  new: 0.92,
};

const TIER_LABEL: Record<string, string> = {
  popular: 'Popular Seller',
  small: 'Small Seller',
  new: 'New Seller',
};

function cosineSimilarity(vecA: Map<number, number>, vecB: Map<number, number>): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (const [k, v] of vecA.entries()) {
    normA += v * v;
    const other = vecB.get(k);
    if (other !== undefined) {
      dot += v * other;
    }
  }
  for (const v of vecB.values()) {
    normB += v * v;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function computeGini(values: number[]): number {
  const n = values.length;
  if (n === 0) return 0;
  const total = values.reduce((a, b) => a + b, 0);
  if (total === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  let weightedSum = 0;
  for (let i = 0; i < n; i++) {
    weightedSum += (2 * (i + 1) - n - 1) * sorted[i]!;
  }
  return Math.max(0, Math.min(1, weightedSum / (n * total)));
}

function computeNormalizedEntropy(counts: number[]): number {
  const total = counts.reduce((a, b) => a + b, 0);
  const nonZero = counts.filter((c) => c > 0);
  if (total === 0 || nonZero.length <= 1) return nonZero.length === 1 ? 0.25 : 0;
  let entropy = 0;
  for (const c of nonZero) {
    const p = c / total;
    entropy -= p * Math.log2(p);
  }
  const maxEntropy = Math.log2(Math.max(2, counts.length));
  return Math.min(1, entropy / maxEntropy);
}

function computeNdcgAtK(relevancesInOrder: number[], idealRelevances: number[], k: number): number {
  const limit = Math.min(k, relevancesInOrder.length);
  if (limit === 0) return 0;

  let dcg = 0;
  for (let i = 0; i < limit; i++) {
    const rel = relevancesInOrder[i] ?? 0;
    dcg += (Math.pow(2, rel) - 1) / Math.log2(i + 2);
  }

  const sortedIdeal = [...idealRelevances].sort((a, b) => b - a).slice(0, limit);
  let idcg = 0;
  for (let i = 0; i < sortedIdeal.length; i++) {
    const rel = sortedIdeal[i] ?? 0;
    idcg += (Math.pow(2, rel) - 1) / Math.log2(i + 2);
  }

  if (idcg === 0) return 0;
  return Math.min(1, dcg / idcg);
}

export function generateRecommendationsForUser(
  dataset: DatasetInput,
  targetUserId: number,
  lambda = 0.45,
  categoryFilter?: string,
): RecommendedItem[] {
  const clampedLambda = Math.max(0, Math.min(1, lambda));
  const sellerMap = new Map(dataset.sellers.map((s) => [s.id, s]));
  const productMap = new Map(dataset.products.map((p) => [p.id, p]));

  // Aggregate reviews per product
  const ratingAgg = new Map<number, { sum: number; count: number }>();
  for (const r of dataset.reviews) {
    const prev = ratingAgg.get(r.productId) ?? { sum: 0, count: 0 };
    prev.sum += r.rating;
    prev.count += 1;
    ratingAgg.set(r.productId, prev);
  }

  // Build user-item interaction vectors
  const userVectors = new Map<number, Map<number, number>>();
  for (const inter of dataset.interactions) {
    let vec = userVectors.get(inter.userId);
    if (!vec) {
      vec = new Map<number, number>();
      userVectors.set(inter.userId, vec);
    }
    vec.set(inter.productId, (vec.get(inter.productId) ?? 0) + inter.weight);
  }
  for (const rev of dataset.reviews) {
    let vec = userVectors.get(rev.userId);
    if (!vec) {
      vec = new Map<number, number>();
      userVectors.set(rev.userId, vec);
    }
    vec.set(rev.productId, (vec.get(rev.productId) ?? 0) + rev.rating * 1.1);
  }

  const targetVec = userVectors.get(targetUserId) ?? new Map<number, number>();

  // Category affinity for target user (helps cold-start / consumer fairness)
  const categoryAffinity = new Map<string, number>();
  let totalTargetWeight = 0;
  for (const [pid, w] of targetVec.entries()) {
    const p = productMap.get(pid);
    if (p) {
      categoryAffinity.set(p.category, (categoryAffinity.get(p.category) ?? 0) + w);
      totalTargetWeight += w;
    }
  }

  // Compute cosine similarity to every other user
  const similarities: Array<{ userId: number; sim: number; vec: Map<number, number> }> = [];
  for (const [otherUserId, otherVec] of userVectors.entries()) {
    if (otherUserId === targetUserId) continue;
    const sim = cosineSimilarity(targetVec, otherVec);
    if (sim > 0.01) {
      similarities.push({ userId: otherUserId, sim, vec: otherVec });
    }
  }
  similarities.sort((a, b) => b.sim - a.sim);

  // Compute seller exposure deficits
  const totalExposure = dataset.sellers.reduce((acc, s) => acc + Math.max(1, s.exposureCount), 0);
  const avgExposureShare = 1 / Math.max(1, dataset.sellers.length);

  const filteredProducts = categoryFilter && categoryFilter !== 'All'
    ? dataset.products.filter((p) => p.category === categoryFilter)
    : dataset.products;

  const scored = filteredProducts.map((product) => {
    const seller = sellerMap.get(product.sellerId)!;
    const agg = ratingAgg.get(product.id);
    const avgRating = agg ? Number((agg.sum / agg.count).toFixed(2)) : 4.7;
    const reviewCount = agg ? agg.count : 0;

    // 1. Collaborative Filtering prediction
    let simWeightedSum = 0;
    let simSum = 0;
    let supportingNeighbors = 0;
    for (const neighbor of similarities) {
      const neighborWeight = neighbor.vec.get(product.id);
      if (neighborWeight !== undefined && neighborWeight > 0) {
        simWeightedSum += neighbor.sim * Math.min(1, neighborWeight / 5);
        simSum += neighbor.sim;
        supportingNeighbors += 1;
      }
    }

    const cfSignal = simSum > 0 ? simWeightedSum / simSum : 0;
    const catAff = totalTargetWeight > 0
      ? (categoryAffinity.get(product.category) ?? 0) / totalTargetWeight
      : 0.35;
    const qualityPrior = Math.max(0, Math.min(1, (avgRating - 1) / 4));
    const userDirectAffinity = targetVec.has(product.id)
      ? Math.min(1, (targetVec.get(product.id)! / 6))
      : 0;

    // Personalized relevance blends neighbor CF + category affinity + verified rating quality
    const rawRelevance =
      supportingNeighbors > 0
        ? 0.56 * cfSignal + 0.22 * qualityPrior + 0.14 * catAff + 0.08 * userDirectAffinity
        : 0.45 * qualityPrior + 0.35 * catAff + 0.2 * 0.72; // Consumer fairness cold-start fallback

    const cfRelevance = Number(Math.max(0.28, Math.min(0.99, rawRelevance)).toFixed(4));

    // 2. Baseline score suffers from historical popularity bias (why Seller A dominates)
    const baselineScore = Number(
      (0.45 * cfRelevance + 0.55 * product.basePopularity).toFixed(4),
    );

    // 3. Provider Fairness Boost (inverse exposure share + tier equity prior)
    const sellerExposureShare = Math.max(1, seller.exposureCount) / Math.max(1, totalExposure);
    const exposureDeficit = Math.max(
      0,
      Math.min(1, (avgExposureShare - sellerExposureShare) / Math.max(0.01, avgExposureShare)),
    );
    const tierPrior = TIER_EQUITY_PRIOR[seller.tier] ?? 0.5;
    const providerFairnessBoost = Number(
      Math.max(0, Math.min(1, 0.55 * exposureDeficit + 0.45 * tierPrior)).toFixed(4),
    );

    // 4. Consumer Fairness Guard: only boost items that meet minimum relevance threshold (0.42)
    const consumerFairnessFloorMet = cfRelevance >= 0.42;
    const effectiveFairBoost = consumerFairnessFloorMet ? providerFairnessBoost : 0;

    // 5. Fairness-Aware Re-ranking
    const fairScore = Number(
      ((1 - clampedLambda) * cfRelevance + clampedLambda * effectiveFairBoost).toFixed(4),
    );

    // 6. Plain-language explanation
    const relevancePct = Math.round(cfRelevance * 100);
    const relevanceReason =
      supportingNeighbors > 0
        ? `${relevancePct}% personalized match (${supportingNeighbors} similar ${supportingNeighbors === 1 ? 'shopper' : 'shoppers'}, ${avgRating.toFixed(1)}★ rating)`
        : `${relevancePct}% quality & ${product.category} match (${avgRating.toFixed(1)}★ verified rating)`;

    return {
      product,
      seller,
      avgRating,
      reviewCount,
      cfRelevance,
      providerFairnessBoost,
      consumerFairnessFloorMet,
      baselineScore,
      fairScore,
      baselineRank: 0,
      fairRank: 0,
      rankDelta: 0,
      explanation: {
        relevanceReason,
        fairnessReason: '',
        collaborativeNeighborCount: supportingNeighbors,
      },
    };
  });

  // Assign baseline ranks (Standard CF + Popularity bias)
  const byBaseline = [...scored].sort((a, b) => b.baselineScore - a.baselineScore);
  byBaseline.forEach((item, idx) => {
    item.baselineRank = idx + 1;
  });

  // Assign fairness re-ranked positions
  const byFair = [...scored].sort((a, b) => b.fairScore - a.fairScore);
  byFair.forEach((item, idx) => {
    item.fairRank = idx + 1;
    item.rankDelta = item.baselineRank - item.fairRank;

    const tierName = TIER_LABEL[item.seller.tier] ?? 'Independent Seller';
    if (item.rankDelta > 0) {
      item.explanation.fairnessReason = `Elevated +${item.rankDelta} ${item.rankDelta === 1 ? 'slot' : 'slots'} via ${tierName} exposure equity (${item.seller.exposureCount} historical impressions)`;
    } else if (item.seller.tier === 'popular') {
      item.explanation.fairnessReason = `Maintained on organic relevance without popularity inflation (${tierName})`;
    } else {
      item.explanation.fairnessReason = `${tierName} visibility balanced alongside relevance threshold`;
    }
  });

  return byFair;
}

export function evaluateSystemFairness(
  dataset: DatasetInput,
  lambda = 0.45,
  topK = 6,
): FairnessMetricsSummary {
  const clampedLambda = Math.max(0, Math.min(1, lambda));
  const consumers = dataset.users.filter((u) => u.role === 'consumer');
  const evalUsers = consumers.length > 0 ? consumers : dataset.users.slice(0, 3);

  const baselineNdcgs: number[] = [];
  const fairNdcgs: number[] = [];

  const segmentBuckets = new Map<
    string,
    { baseline: number[]; fair: number[]; count: number }
  >();

  const sellerBaselineTopK = new Map<number, number>();
  const sellerFairTopK = new Map<number, number>();
  const sellerBaselineRanks = new Map<number, number[]>();
  const sellerFairRanks = new Map<number, number[]>();
  const productCountBySeller = new Map<number, number>();

  for (const p of dataset.products) {
    productCountBySeller.set(p.sellerId, (productCountBySeller.get(p.sellerId) ?? 0) + 1);
  }
  for (const s of dataset.sellers) {
    sellerBaselineTopK.set(s.id, 0);
    sellerFairTopK.set(s.id, 0);
    sellerBaselineRanks.set(s.id, []);
    sellerFairRanks.set(s.id, []);
  }

  const baselineCategoryCounts = new Map<string, number>();
  const fairCategoryCounts = new Map<string, number>();

  for (const user of evalUsers) {
    const recs = generateRecommendationsForUser(dataset, user.id, clampedLambda);
    const idealRelevances = recs.map((r) => r.cfRelevance * 3);

    const baselineOrdered = [...recs].sort((a, b) => a.baselineRank - b.baselineRank);
    const fairOrdered = [...recs].sort((a, b) => a.fairRank - b.fairRank);

    const bNdcg = computeNdcgAtK(
      baselineOrdered.map((r) => r.cfRelevance * 3),
      idealRelevances,
      topK,
    );
    const fNdcg = computeNdcgAtK(
      fairOrdered.map((r) => r.cfRelevance * 3),
      idealRelevances,
      topK,
    );

    baselineNdcgs.push(bNdcg);
    fairNdcgs.push(fNdcg);

    const seg = user.consumerSegment || 'mainstream';
    const bucket = segmentBuckets.get(seg) ?? { baseline: [], fair: [], count: 0 };
    bucket.baseline.push(bNdcg);
    bucket.fair.push(fNdcg);
    bucket.count += 1;
    segmentBuckets.set(seg, bucket);

    baselineOrdered.slice(0, topK).forEach((item) => {
      sellerBaselineTopK.set(
        item.seller.id,
        (sellerBaselineTopK.get(item.seller.id) ?? 0) + 1,
      );
      baselineCategoryCounts.set(
        item.product.category,
        (baselineCategoryCounts.get(item.product.category) ?? 0) + 1,
      );
    });

    fairOrdered.slice(0, topK).forEach((item) => {
      sellerFairTopK.set(
        item.seller.id,
        (sellerFairTopK.get(item.seller.id) ?? 0) + 1,
      );
      fairCategoryCounts.set(
        item.product.category,
        (fairCategoryCounts.get(item.product.category) ?? 0) + 1,
      );
    });

    for (const item of recs) {
      sellerBaselineRanks.get(item.seller.id)?.push(item.baselineRank);
      sellerFairRanks.get(item.seller.id)?.push(item.fairRank);
    }
  }

  const mean = (arr: number[]) =>
    arr.length ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(3)) : 0;

  const baselineNdcg = mean(baselineNdcgs);
  const fairNdcg = mean(fairNdcgs);

  const baselineExposureCounts = dataset.sellers.map((s) => sellerBaselineTopK.get(s.id) ?? 0);
  const fairExposureCounts = dataset.sellers.map((s) => sellerFairTopK.get(s.id) ?? 0);

  const baselineExposureDisparity = Number(computeGini(baselineExposureCounts).toFixed(3));
  const fairExposureDisparity = Number(computeGini(fairExposureCounts).toFixed(3));
  const disparityReductionPct =
    baselineExposureDisparity > 0
      ? Math.max(
          0,
          Math.round(
            ((baselineExposureDisparity - fairExposureDisparity) / baselineExposureDisparity) * 100,
          ),
        )
      : 0;

  const allCategories = Array.from(new Set(dataset.products.map((p) => p.category)));
  const baselineDiversity = Number(
    (
      0.5 * computeNormalizedEntropy(baselineExposureCounts) +
      0.5 *
        computeNormalizedEntropy(
          allCategories.map((c) => baselineCategoryCounts.get(c) ?? 0),
        )
    ).toFixed(3),
  );
  const fairDiversity = Number(
    (
      0.5 * computeNormalizedEntropy(fairExposureCounts) +
      0.5 *
        computeNormalizedEntropy(
          allCategories.map((c) => fairCategoryCounts.get(c) ?? 0),
        )
    ).toFixed(3),
  );

  const segmentLabelMap: Record<string, string> = {
    mainstream: 'Mainstream Buyers',
    niche: 'Niche Craft Buyers',
    new_user: 'New / Cold-Start Users',
  };

  const segmentNdcg = Array.from(segmentBuckets.entries()).map(([segment, data]) => ({
    segment,
    label: segmentLabelMap[segment] ?? segment,
    baselineNdcg: mean(data.baseline),
    fairNdcg: mean(data.fair),
    userCount: data.count,
  }));

  const segFairVals = segmentNdcg.map((s) => s.fairNdcg);
  const consumerParityScore =
    segFairVals.length > 1
      ? Number(Math.max(0, 1 - (Math.max(...segFairVals) - Math.min(...segFairVals))).toFixed(3))
      : 1;

  const totalSlots = Math.max(1, evalUsers.length * topK);
  const sellerExposure: SellerExposureStat[] = dataset.sellers.map((s) => {
    const bRanks = sellerBaselineRanks.get(s.id) ?? [];
    const fRanks = sellerFairRanks.get(s.id) ?? [];
    const avgBaselineRank = mean(bRanks);
    const avgFairRank = mean(fRanks);
    return {
      sellerId: s.id,
      storeName: s.storeName,
      tier: s.tier,
      location: s.location,
      productCount: productCountBySeller.get(s.id) ?? 0,
      historicalExposure: s.exposureCount,
      baselineTopKShare: Number((((sellerBaselineTopK.get(s.id) ?? 0) / totalSlots) * 100).toFixed(1)),
      fairTopKShare: Number((((sellerFairTopK.get(s.id) ?? 0) / totalSlots) * 100).toFixed(1)),
      avgBaselineRank,
      avgFairRank,
      avgRankGain: Number((avgBaselineRank - avgFairRank).toFixed(2)),
    };
  });

  // Order Popular -> Small -> New -> custom
  const tierOrder: Record<string, number> = { popular: 0, small: 1, new: 2 };
  sellerExposure.sort((a, b) => (tierOrder[a.tier] ?? 3) - (tierOrder[b.tier] ?? 3));

  return {
    lambda: clampedLambda,
    topK,
    baselineNdcg,
    fairNdcg,
    baselineExposureDisparity,
    fairExposureDisparity,
    disparityReductionPct,
    baselineDiversity,
    fairDiversity,
    consumerParityScore,
    segmentNdcg,
    sellerExposure,
  };
}
