export type SellerTier = 'popular' | 'small' | 'new';
export type UserRole = 'consumer' | 'seller' | 'admin';
export type ConsumerSegment = 'mainstream' | 'niche' | 'new_user';

export interface SellerProfile {
  id: number;
  userId: number;
  storeName: string;
  tier: SellerTier | string;
  location: string;
  bio: string;
  exposureCount: number;
}

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  name: string;
  role: UserRole | string;
  consumerSegment: ConsumerSegment | string;
}

export interface ProductReview {
  id: number;
  rating: number;
  comment: string;
  authorName: string;
  createdAt: string | null;
}

export interface ProductItem {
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
  seller: SellerProfile;
  avgRating: number;
  reviewCount: number;
  reviews: ProductReview[];
}

export interface RecommendedProductItem {
  product: Omit<ProductItem, 'seller' | 'avgRating' | 'reviewCount' | 'reviews'>;
  seller: SellerProfile;
  avgRating: number;
  reviewCount: number;
  cfRelevance: number;
  providerFairnessBoost: number;
  consumerFairnessFloorMet: boolean;
  baselineScore: number;
  fairScore: number;
  baselineRank: number;
  fairRank: number;
  rankDelta: number;
  explanation: {
    relevanceReason: string;
    fairnessReason: string;
    collaborativeNeighborCount: number;
  };
}

export interface PersonaSummary {
  id: number;
  name: string;
  consumerSegment: string;
  interactionCount: number;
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

export interface FairnessMetricsResponse {
  metrics: {
    lambda: number;
    topK: number;
    baselineNdcg: number;
    fairNdcg: number;
    baselineExposureDisparity: number;
    fairExposureDisparity: number;
    disparityReductionPct: number;
    baselineDiversity: number;
    fairDiversity: number;
    consumerParityScore: number;
    segmentNdcg: Array<{
      segment: string;
      label: string;
      baselineNdcg: number;
      fairNdcg: number;
      userCount: number;
    }>;
    sellerExposure: SellerExposureStat[];
  };
  totals: {
    users: number;
    sellers: number;
    products: number;
    interactions: number;
    reviews: number;
  };
}
