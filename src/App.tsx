import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { ArrowUpRight, Search, ShoppingBag, SlidersHorizontal } from 'lucide-react';
import { AccountModal } from './components/AccountModal.tsx';
import { AdminMetricsView } from './components/AdminMetricsView.tsx';
import { BagDrawer, type BagLineItem } from './components/BagDrawer.tsx';
import { ProductDetailModal } from './components/ProductDetailModal.tsx';
import { ProductVisual } from './components/ProductVisual.tsx';
import { SellerStudioView } from './components/SellerStudioView.tsx';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase.ts';
import type {
  FairnessMetricsResponse,
  PersonaSummary,
  ProductItem,
  RecommendedProductItem,
  SellerProfile,
  UserProfile,
} from './types.ts';

type ActiveTab = 'discover' | 'catalog' | 'seller' | 'metrics';

const TIER_LABEL: Record<string, string> = {
  popular: 'Popular Seller',
  small: 'Small Seller',
  new: 'New Seller',
};

const SEGMENT_LABEL: Record<string, string> = {
  mainstream: 'Mainstream Buyer',
  niche: 'Niche Craft Buyer',
  new_user: 'New / Cold-Start User',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('discover');

  // Auth & Profile
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [currentSeller, setCurrentSeller] = useState<SellerProfile | null>(null);
  const [showAccountModal, setShowAccountModal] = useState(false);

  // Catalog & Recommendations State
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [sellers, setSellers] = useState<SellerProfile[]>([]);
  const [personas, setPersonas] = useState<PersonaSummary[]>([]);
  const [selectedPersonaId, setSelectedPersonaId] = useState<number | null>(null);
  const [lambda, setLambda] = useState<number>(0.45);
  const [recommendations, setRecommendations] = useState<RecommendedProductItem[]>([]);
  const [targetUserInfo, setTargetUserInfo] = useState<{
    id: number;
    name: string;
    consumerSegment: string;
  } | null>(null);

  // Catalog Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedSellerTier, setSelectedSellerTier] = useState('all');

  // Admin Metrics
  const [metricsData, setMetricsData] = useState<FairnessMetricsResponse | null>(null);
  const [metricsLoading, setMetricsLoading] = useState(false);

  // Modals & Bag
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);
  const [bag, setBag] = useState<BagLineItem[]>([]);
  const [showBag, setShowBag] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [errorBanner, setErrorBanner] = useState('');

  const loadAccountProfile = useCallback(async () => {
    try {
      const res = await authFetch('/api/me');
      if (!res.ok) return;
      const data = await res.json();
      setCurrentUser(data.user ?? null);
      setCurrentSeller(data.seller ?? null);
    } catch {
      // Ignore when user is signed out
    }
  }, []);

  const loadMarketplaceData = useCallback(async () => {
    try {
      const [prodRes, persRes] = await Promise.all([
        fetch('/api/products'),
        fetch('/api/personas'),
      ]);
      if (!prodRes.ok || !persRes.ok) {
        throw new Error('Failed to load marketplace catalog.');
      }
      const prodJson = await prodRes.json();
      const persJson = await persRes.json();
      setProducts(prodJson.products ?? []);
      setCategories(prodJson.categories ?? []);
      setSellers(prodJson.sellers ?? []);
      const consumerList: PersonaSummary[] = persJson.consumers ?? [];
      setPersonas(consumerList);
      setSelectedPersonaId((prev) => prev ?? (consumerList[0]?.id ?? null));
      setErrorBanner('');
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Unable to connect to marketplace service.',
      );
    } finally {
      setLoadingInitial(false);
    }
  }, []);

  const loadRecommendations = useCallback(
    async (lam: number, personaId: number | null, categoryFilter?: string) => {
      try {
        const params = new URLSearchParams({ lambda: String(lam) });
        if (personaId) {
          params.set('personaId', String(personaId));
        }
        if (categoryFilter && categoryFilter !== 'All') {
          params.set('category', categoryFilter);
        }
        const headers: Record<string, string> = {};
        if (auth.currentUser && !personaId) {
          const token = await auth.currentUser.getIdToken();
          headers['Authorization'] = `Bearer ${token}`;
        }
        const res = await fetch(`/api/recommendations?${params.toString()}`, { headers });
        if (!res.ok) return;
        const data = await res.json();
        setRecommendations(data.recommendations ?? []);
        setTargetUserInfo(data.targetUser ?? null);
      } catch {
        // Non-blocking refresh failure
      }
    },
    [],
  );

  const loadAdminMetrics = useCallback(async (lam: number) => {
    setMetricsLoading(true);
    try {
      const res = await fetch(`/api/admin/metrics?lambda=${lam}`);
      if (!res.ok) return;
      const data = await res.json();
      setMetricsData(data);
    } finally {
      setMetricsLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        void loadAccountProfile();
      } else {
        setCurrentUser(null);
        setCurrentSeller(null);
      }
    });
    return () => unsub();
  }, [loadAccountProfile]);

  useEffect(() => {
    void loadMarketplaceData();
  }, [loadMarketplaceData]);

  useEffect(() => {
    void loadRecommendations(lambda, selectedPersonaId);
    void loadAdminMetrics(lambda);
  }, [lambda, selectedPersonaId, loadRecommendations, loadAdminMetrics]);

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      await loadAccountProfile();
      await loadMarketplaceData();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Google Sign-In was cancelled.');
    }
  };

  const handleSignOut = async () => {
    await logOut();
    setCurrentUser(null);
    setCurrentSeller(null);
    setShowAccountModal(false);
  };

  const handleSaveProfile = async (payload: {
    name: string;
    role: 'consumer' | 'seller' | 'admin';
    consumerSegment: 'mainstream' | 'niche' | 'new_user';
    storeName?: string;
    tier?: 'popular' | 'small' | 'new';
    location?: string;
    bio?: string;
  }) => {
    const res = await authFetch('/api/me/profile', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to save profile.');
    }
    const data = await res.json();
    setCurrentUser(data.user);
    setCurrentSeller(data.seller ?? null);
    await loadMarketplaceData();
    await loadRecommendations(lambda, selectedPersonaId);
    await loadAdminMetrics(lambda);
  };

  const handleBecomeSeller = async (payload: {
    storeName: string;
    tier: 'popular' | 'small' | 'new';
    location: string;
    bio: string;
  }) => {
    await handleSaveProfile({
      name: currentUser?.name || firebaseUser?.displayName || 'Seller',
      role: 'seller',
      consumerSegment: (currentUser?.consumerSegment as 'mainstream' | 'niche' | 'new_user') || 'new_user',
      ...payload,
    });
  };

  const handleCreateProduct = async (payload: {
    title: string;
    description: string;
    category: string;
    priceCents: number;
    stock: number;
    visualStyle: string;
  }) => {
    const res = await authFetch('/api/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Could not publish product.');
    }
    await loadMarketplaceData();
    await loadRecommendations(lambda, selectedPersonaId);
    await loadAdminMetrics(lambda);
  };

  const handleUpdateProduct = async (
    productId: number,
    payload: {
      title: string;
      description: string;
      category: string;
      priceCents: number;
      stock: number;
    },
  ) => {
    const res = await authFetch(`/api/products/${productId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Could not update product.');
    }
    await loadMarketplaceData();
    await loadRecommendations(lambda, selectedPersonaId);
    await loadAdminMetrics(lambda);
  };

  const handleDeleteProduct = async (productId: number) => {
    const res = await authFetch(`/api/products/${productId}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setErrorBanner(err.error || 'Could not delete product.');
      return;
    }
    await loadMarketplaceData();
    await loadRecommendations(lambda, selectedPersonaId);
    await loadAdminMetrics(lambda);
  };

  const recordInteractionIfSignedIn = async (
    productId: number,
    interactionType: 'view' | 'click' | 'cart' | 'purchase',
  ) => {
    if (!auth.currentUser) return;
    try {
      await authFetch('/api/interactions', {
        method: 'POST',
        body: JSON.stringify({ productId, interactionType }),
      });
    } catch {
      // Silent background telemetry
    }
  };

  const handleOpenProduct = (productId: number) => {
    setSelectedProductId(productId);
    void recordInteractionIfSignedIn(productId, 'click');
  };

  const handleAddToBag = (product: ProductItem) => {
    setBag((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i,
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
    setShowBag(true);
    void recordInteractionIfSignedIn(product.id, 'cart');
  };

  const handleSubmitReview = async (productId: number, rating: number, comment: string) => {
    const res = await authFetch('/api/reviews', {
      method: 'POST',
      body: JSON.stringify({ productId, rating, comment }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to submit review.');
    }
    await loadMarketplaceData();
    await loadRecommendations(lambda, selectedPersonaId);
    await loadAdminMetrics(lambda);
  };

  const handleCheckout = async () => {
    for (const item of bag) {
      await recordInteractionIfSignedIn(item.product.id, 'purchase');
    }
    setBag([]);
    await loadMarketplaceData();
    await loadRecommendations(lambda, selectedPersonaId);
    await loadAdminMetrics(lambda);
  };

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (selectedSellerTier !== 'all' && p.seller.tier !== selectedSellerTier) return false;
      if (q) {
        const hay = `${p.title} ${p.description} ${p.category} ${p.seller.storeName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, searchQuery, selectedCategory, selectedSellerTier]);

  const productById = useMemo(() => {
    return new Map(products.map((p) => [p.id, p]));
  }, [products]);

  const recByProductId = useMemo(() => {
    return new Map(recommendations.map((r) => [r.product.id, r]));
  }, [recommendations]);

  const selectedProduct = selectedProductId ? productById.get(selectedProductId) ?? null : null;
  const selectedRecInfo = selectedProductId ? recByProductId.get(selectedProductId) : undefined;

  const baselineTop6 = useMemo(
    () => [...recommendations].sort((a, b) => a.baselineRank - b.baselineRank).slice(0, 6),
    [recommendations],
  );
  const fairTop6 = useMemo(() => recommendations.slice(0, 6), [recommendations]);

  const bagCount = bag.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#F9F9F8] text-[#14171A]">
      {/* Strict 3-Zone Single-Row Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E3E5E1] bg-[#F9F9F8]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-8 px-6 py-4">
          <button
            type="button"
            onClick={() => setActiveTab('discover')}
            className="font-display text-xl font-semibold tracking-tight text-[#14171A] whitespace-nowrap shrink-0 text-left focus-visible:outline-2 focus-visible:outline-[#1E4D3B]"
          >
            Fair Recommend
          </button>

          <nav className="flex items-center gap-6 overflow-x-auto text-sm font-medium">
            {(
              [
                { id: 'discover', label: 'Discover' },
                { id: 'catalog', label: 'Catalog' },
                { id: 'seller', label: 'Seller Studio' },
                { id: 'metrics', label: 'Fairness Metrics' },
              ] as const
            ).map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors border-b-2 ${
                    isActive
                      ? 'border-[#1E4D3B] text-[#14171A]'
                      : 'border-transparent text-[#5A626A] hover:text-[#14171A]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setShowAccountModal(true)}
              className="whitespace-nowrap shrink-0 rounded-md bg-[#14171A] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#2A2E33]"
            >
              {currentUser ? currentUser.name.split(' ')[0] : 'Sign in'}
            </button>
          </div>
        </div>
      </header>

      {errorBanner && (
        <div className="mx-auto mt-4 w-full max-w-[1200px] px-6">
          <div className="flex items-center justify-between rounded-md border border-[#DC2626]/30 bg-[#FEF2F2] px-4 py-2.5 text-xs text-[#991B1B]">
            <span>{errorBanner}</span>
            <button
              type="button"
              onClick={() => setErrorBanner('')}
              className="font-medium underline"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {activeTab === 'discover' && (
          <div className="mx-auto max-w-[1200px] px-6 py-10 space-y-12">
            {/* Editorial Storefront Hero Split */}
            <section className="grid grid-cols-1 items-stretch gap-8 rounded-lg border border-[#E3E5E1] bg-white overflow-hidden lg:grid-cols-12">
              <div className="flex flex-col justify-between p-8 lg:col-span-6 lg:p-10 space-y-6">
                <div className="space-y-4">
                  <div className="text-xs font-medium text-[#5A626A]">
                    Collaborative Filtering · Provider Equity · Consumer Parity
                  </div>
                  <h1 className="font-display text-3xl sm:text-4xl font-semibold leading-[1.15] tracking-tight text-[#14171A] text-balance">
                    Personalized discovery that gives every worthy maker a fair seat.
                  </h1>
                  <p className="text-sm leading-relaxed text-[#42484E] max-w-xl">
                    Standard recommenders amplify established bestsellers and hide small or newly registered workshops. Fair Recommend combines user-similarity collaborative filtering with exposure-aware re-ranking so shoppers find high-relevance goods across every seller tier.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      document
                        .getElementById('fairness-workbench')
                        ?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="rounded-md bg-[#1E4D3B] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#173D2E]"
                  >
                    Explore Fair Rankings
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('metrics')}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#E3E5E1] bg-white px-4 py-2.5 text-sm font-medium text-[#14171A] transition-colors hover:bg-[#F1F2F0]"
                  >
                    <span>Inspect Evaluation Metrics</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6 bg-[#EFEFEA]">
                <img
                  src="/src/assets/images/hero_fair_marketplace_1797228885109.jpg"
                  alt="Curated handcrafted stoneware vase, brushed brass lamp, linen ledger, and walnut tray on limestone plinth"
                  referrerPolicy="no-referrer"
                  className="h-72 w-full object-cover lg:h-full"
                />
              </div>
            </section>

            {/* Interactive Workbench Controls */}
            <section id="fairness-workbench" className="space-y-6">
              <div className="rounded-lg border border-[#E3E5E1] bg-white p-5 space-y-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="space-y-1.5">
                    <div className="text-xs font-medium text-[#5A626A]">
                      Active Consumer Perspective (Consumer Fairness Test)
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {personas.map((p) => {
                        const active = selectedPersonaId === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setSelectedPersonaId(p.id)}
                            className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                              active
                                ? 'bg-[#14171A] text-white'
                                : 'bg-[#F1F2F0] text-[#42484E] hover:text-[#14171A]'
                            }`}
                          >
                            {p.name} · {SEGMENT_LABEL[p.consumerSegment] ?? p.consumerSegment}
                          </button>
                        );
                      })}
                      {currentUser && (
                        <button
                          type="button"
                          onClick={() => setSelectedPersonaId(null)}
                          className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                            selectedPersonaId === null
                              ? 'bg-[#1E4D3B] text-white'
                              : 'bg-[#F1F2F0] text-[#42484E] hover:text-[#14171A]'
                          }`}
                        >
                          My Account ({currentUser.name.split(' ')[0]})
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-5">
                    <div className="w-64 space-y-1">
                      <div className="flex items-center justify-between text-xs font-medium text-[#14171A]">
                        <span className="inline-flex items-center gap-1.5">
                          <SlidersHorizontal className="h-3.5 w-3.5 text-[#5A626A]" />
                          <span>Fairness Weight (λ)</span>
                        </span>
                        <span className="font-mono font-semibold text-[#1E4D3B]">
                          {lambda.toFixed(2)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={lambda}
                        onChange={(e) => setLambda(Number(e.target.value))}
                        aria-label="Fairness re-ranking weight"
                        className="w-full accent-[#1E4D3B]"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowBag(true)}
                      className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-md border border-[#E3E5E1] bg-white px-4 py-2 text-xs font-medium text-[#14171A] hover:bg-[#F1F2F0]"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" />
                      <span>Bag ({bagCount})</span>
                    </button>
                  </div>
                </div>

                {targetUserInfo && (
                  <div className="border-t border-[#E3E5E1] pt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5A626A]">
                    <span>
                      Evaluating recommendations for{' '}
                      <strong className="font-medium text-[#14171A]">
                        {targetUserInfo.name}
                      </strong>{' '}
                      ({SEGMENT_LABEL[targetUserInfo.consumerSegment] ?? targetUserInfo.consumerSegment})
                    </span>
                    {metricsData && (
                      <span className="font-mono">
                        NDCG@6: {metricsData.metrics.fairNdcg.toFixed(3)} · Disparity Reduction: -
                        {metricsData.metrics.disparityReductionPct}%
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Side-by-Side Comparison: Standard CF vs Fairness Re-ranking */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="rounded-lg border border-[#E3E5E1] bg-white overflow-hidden">
                  <div className="border-b border-[#E3E5E1] bg-[#F9F9F8] px-5 py-3.5 flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-semibold text-[#14171A]">
                        Before: Standard CF (Popularity-Biased)
                      </h2>
                      <p className="text-xs text-[#5A626A]">
                        High-volume Seller A dominates top slots regardless of small-seller match
                      </p>
                    </div>
                  </div>
                  <div className="divide-y divide-[#E3E5E1]">
                    {baselineTop6.map((item) => (
                      <div
                        key={`base-${item.product.id}`}
                        className="flex items-center justify-between gap-4 px-5 py-3 text-xs"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono font-medium text-[#5A626A] w-5">
                            #{item.baselineRank}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate font-medium text-[#14171A]">
                              {item.product.title}
                            </div>
                            <div className="truncate text-[#5A626A]">
                              {item.seller.storeName} · {TIER_LABEL[item.seller.tier] ?? item.seller.tier}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono text-[#5A626A] shrink-0">
                          {item.baselineScore.toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg border border-[#1E4D3B]/35 bg-white overflow-hidden">
                  <div className="border-b border-[#E3E5E1] bg-[#F9F9F8] px-5 py-3.5 flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-semibold text-[#14171A]">
                        After: Fairness-Aware Re-ranked (λ = {lambda.toFixed(2)})
                      </h2>
                      <p className="text-xs text-[#5A626A]">
                        Relevant products from Small (Seller B) &amp; New (Seller C) gain visibility
                      </p>
                    </div>
                  </div>
                  <div className="divide-y divide-[#E3E5E1]">
                    {fairTop6.map((item) => (
                      <div
                        key={`fair-${item.product.id}`}
                        className="flex items-center justify-between gap-4 px-5 py-3 text-xs"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono font-semibold text-[#1E4D3B] w-5">
                            #{item.fairRank}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate font-medium text-[#14171A]">
                              {item.product.title}
                            </div>
                            <div className="truncate text-[#5A626A]">
                              {item.seller.storeName} · {TIER_LABEL[item.seller.tier] ?? item.seller.tier}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0 font-mono">
                          <span
                            className={
                              item.rankDelta > 0
                                ? 'font-semibold text-[#1E4D3B]'
                                : 'text-[#5A626A]'
                            }
                          >
                            {item.rankDelta > 0
                              ? `+${item.rankDelta}`
                              : item.rankDelta < 0
                                ? `${item.rankDelta}`
                                : '0'}
                          </span>
                          <span className="text-[#14171A]">{item.fairScore.toFixed(2)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* Personalized Fair Recommendations Grid with Explanations */}
            <section className="space-y-6">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between border-b border-[#E3E5E1] pb-4">
                <div>
                  <h2 className="font-display text-2xl font-semibold tracking-tight text-[#14171A]">
                    Top Fair Recommendations
                  </h2>
                  <p className="text-sm text-[#5A626A]">
                    Each listing includes its collaborative filtering relevance score and provider fairness explanation.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('catalog')}
                  className="text-xs font-medium text-[#1E4D3B] hover:underline whitespace-nowrap shrink-0"
                >
                  Browse full catalog ({products.length} items)
                </button>
              </div>

              {loadingInitial ? (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <div
                      key={i}
                      className="h-96 rounded-lg border border-[#E3E5E1] bg-white animate-pulse"
                    />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {fairTop6.map((item) => {
                    const fullProduct = productById.get(item.product.id);
                    const tierText = TIER_LABEL[item.seller.tier] ?? item.seller.tier;
                    return (
                      <article
                        key={item.product.id}
                        className="group flex flex-col justify-between overflow-hidden rounded-lg border border-[#E3E5E1] bg-white transition-transform duration-200 hover:-translate-y-0.5"
                      >
                        <div>
                          <button
                            type="button"
                            onClick={() => handleOpenProduct(item.product.id)}
                            className="block w-full text-left focus-visible:outline-2 focus-visible:outline-[#1E4D3B]"
                          >
                            <ProductVisual
                              imageUrl={item.product.imageUrl}
                              visualStyle={item.product.visualStyle}
                              title={item.product.title}
                              category={item.product.category}
                              className="aspect-[4/3] w-full border-b border-[#E3E5E1]"
                            />
                          </button>

                          <div className="p-5 space-y-3">
                            <div className="flex items-center justify-between gap-2 text-xs text-[#5A626A]">
                              <span className="truncate">
                                {item.product.category} · {tierText}
                              </span>
                              <span className="font-mono shrink-0 text-[#1E4D3B] font-medium">
                                Rank #{item.fairRank}
                                {item.rankDelta > 0 ? ` (+${item.rankDelta})` : ''}
                              </span>
                            </div>

                            <div className="flex items-start justify-between gap-3">
                              <h3 className="text-base font-semibold leading-snug text-[#14171A]">
                                <button
                                  type="button"
                                  onClick={() => handleOpenProduct(item.product.id)}
                                  className="text-left hover:underline"
                                >
                                  {item.product.title}
                                </button>
                              </h3>
                              <span className="font-mono text-sm font-semibold text-[#14171A] shrink-0">
                                ${(item.product.priceCents / 100).toFixed(2)}
                              </span>
                            </div>

                            <div className="text-xs text-[#5A626A]">
                              {item.seller.storeName} ·{' '}
                              <span className="font-mono">{item.avgRating.toFixed(1)}★</span>
                            </div>

                            <div className="border-t border-[#E3E5E1] pt-3 space-y-1.5 text-xs leading-relaxed">
                              <p className="text-[#42484E]">
                                <span className="font-medium text-[#14171A]">Why relevant: </span>
                                {item.explanation.relevanceReason}
                              </p>
                              <p className="text-[#5A626A]">
                                <span className="font-medium text-[#1E4D3B]">Fairness note: </span>
                                {item.explanation.fairnessReason}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 border-t border-[#E3E5E1] bg-[#F9F9F8] px-5 py-3">
                          <button
                            type="button"
                            onClick={() => fullProduct && handleAddToBag(fullProduct)}
                            disabled={!fullProduct}
                            className="flex-1 rounded-md bg-[#14171A] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[#2A2E33] disabled:opacity-40"
                          >
                            Add to Bag
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenProduct(item.product.id)}
                            className="rounded-md border border-[#E3E5E1] bg-white px-3 py-2 text-xs font-medium text-[#14171A] transition-colors hover:bg-[#F1F2F0]"
                          >
                            Reviews ({item.reviewCount})
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'catalog' && (
          <section className="mx-auto max-w-[1200px] px-6 py-10 space-y-8">
            <div className="flex flex-col gap-4 border-b border-[#E3E5E1] pb-6 md:flex-row md:items-end md:justify-between">
              <div>
                <h1 className="font-display text-3xl font-semibold tracking-tight text-[#14171A]">
                  Marketplace Catalog
                </h1>
                <p className="mt-1.5 text-sm text-[#5A626A]">
                  Browse and search products from Popular, Small, and Newly Registered sellers.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBag(true)}
                className="inline-flex items-center gap-2 self-start rounded-md border border-[#E3E5E1] bg-white px-4 py-2 text-xs font-medium text-[#14171A] hover:bg-[#F1F2F0]"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>Bag ({bagCount})</span>
              </button>
            </div>

            {/* Search & Filters */}
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative w-full max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A626A]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search ceramics, lamps, textiles, or seller..."
                  className="w-full rounded-md border border-[#E3E5E1] bg-white py-2 pl-9 pr-4 text-sm text-[#14171A] focus:border-[#1E4D3B] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex flex-wrap items-center gap-1 rounded-md bg-[#F1F2F0] p-1">
                  {['All', ...categories].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`whitespace-nowrap shrink-0 rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                        selectedCategory === cat
                          ? 'bg-white text-[#14171A] shadow-sm'
                          : 'text-[#5A626A] hover:text-[#14171A]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <select
                  value={selectedSellerTier}
                  onChange={(e) => setSelectedSellerTier(e.target.value)}
                  aria-label="Filter by seller tier"
                  className="rounded-md border border-[#E3E5E1] bg-white px-3 py-2 text-xs font-medium text-[#14171A]"
                >
                  <option value="all">All Seller Tiers ({sellers.length})</option>
                  <option value="popular">Popular Sellers (A)</option>
                  <option value="small">Small Sellers (B)</option>
                  <option value="new">New Sellers (C)</option>
                </select>
              </div>
            </div>

            {filteredCatalog.length === 0 ? (
              <div className="rounded-lg border border-[#E3E5E1] bg-white p-12 text-center space-y-2">
                <p className="text-sm font-medium text-[#14171A]">No matching products found</p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('All');
                    setSelectedSellerTier('all');
                  }}
                  className="text-xs font-medium text-[#1E4D3B] underline"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {filteredCatalog.map((product) => {
                  const recInfo = recByProductId.get(product.id);
                  return (
                    <article
                      key={product.id}
                      className="group flex flex-col justify-between overflow-hidden rounded-lg border border-[#E3E5E1] bg-white transition-transform duration-200 hover:-translate-y-0.5"
                    >
                      <div>
                        <button
                          type="button"
                          onClick={() => handleOpenProduct(product.id)}
                          className="block w-full text-left"
                        >
                          <ProductVisual
                            imageUrl={product.imageUrl}
                            visualStyle={product.visualStyle}
                            title={product.title}
                            category={product.category}
                            className="aspect-[4/3] w-full border-b border-[#E3E5E1]"
                          />
                        </button>
                        <div className="p-5 space-y-2">
                          <div className="text-xs text-[#5A626A] truncate">
                            {product.category} · {TIER_LABEL[product.seller.tier] ?? product.seller.tier}
                          </div>
                          <div className="flex items-start justify-between gap-3">
                            <h3 className="text-base font-semibold leading-snug text-[#14171A]">
                              <button
                                type="button"
                                onClick={() => handleOpenProduct(product.id)}
                                className="text-left hover:underline"
                              >
                                {product.title}
                              </button>
                            </h3>
                            <span className="font-mono text-sm font-semibold text-[#14171A] shrink-0">
                              ${(product.priceCents / 100).toFixed(2)}
                            </span>
                          </div>
                          <div className="text-xs text-[#5A626A]">
                            {product.seller.storeName} ·{' '}
                            <span className="font-mono">{product.avgRating.toFixed(1)}★</span>
                            {recInfo && (
                              <>
                                {' · '}
                                <span className="font-mono text-[#1E4D3B]">
                                  Fair Rank #{recInfo.fairRank}
                                </span>
                              </>
                            )}
                          </div>
                          <p className="line-clamp-2 text-xs leading-relaxed text-[#42484E]">
                            {product.description}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 border-t border-[#E3E5E1] bg-[#F9F9F8] px-5 py-3">
                        <button
                          type="button"
                          onClick={() => handleAddToBag(product)}
                          className="flex-1 rounded-md bg-[#14171A] px-3 py-2 text-xs font-medium text-white hover:bg-[#2A2E33]"
                        >
                          Add to Bag
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenProduct(product.id)}
                          className="rounded-md border border-[#E3E5E1] bg-white px-3 py-2 text-xs font-medium text-[#14171A] hover:bg-[#F1F2F0]"
                        >
                          Details
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === 'seller' && (
          <SellerStudioView
            currentUser={currentUser}
            currentSeller={currentSeller}
            allProducts={products}
            allSellers={sellers}
            onSignIn={handleSignIn}
            onBecomeSeller={handleBecomeSeller}
            onCreateProduct={handleCreateProduct}
            onUpdateProduct={handleUpdateProduct}
            onDeleteProduct={handleDeleteProduct}
          />
        )}

        {activeTab === 'metrics' && (
          <AdminMetricsView
            data={metricsData}
            loading={metricsLoading}
            lambda={lambda}
            onLambdaChange={setLambda}
          />
        )}
      </main>

      <footer className="mt-16 border-t border-[#E3E5E1] bg-white">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-3 px-6 py-6 text-xs text-[#5A626A] sm:flex-row sm:items-center sm:justify-between">
          <span>Fair Recommend · Collaborative Filtering &amp; Exposure Equity Marketplace</span>
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => setActiveTab('discover')} className="hover:text-[#14171A]">
              Discover
            </button>
            <button type="button" onClick={() => setActiveTab('catalog')} className="hover:text-[#14171A]">
              Catalog
            </button>
            <button type="button" onClick={() => setActiveTab('seller')} className="hover:text-[#14171A]">
              Seller Studio
            </button>
            <button type="button" onClick={() => setActiveTab('metrics')} className="hover:text-[#14171A]">
              Fairness Metrics
            </button>
          </div>
        </div>
      </footer>

      {selectedProduct && (
        <ProductDetailModal
          product={selectedProduct}
          recommendationInfo={selectedRecInfo}
          currentUser={currentUser}
          onClose={() => setSelectedProductId(null)}
          onAddToBag={handleAddToBag}
          onSubmitReview={handleSubmitReview}
          onSignIn={handleSignIn}
        />
      )}

      {showAccountModal && (
        <AccountModal
          currentUser={currentUser}
          currentSeller={currentSeller}
          onClose={() => setShowAccountModal(false)}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onSaveProfile={handleSaveProfile}
        />
      )}

      {showBag && (
        <BagDrawer
          items={bag}
          onClose={() => setShowBag(false)}
          onUpdateQty={(productId, delta) => {
            setBag((prev) =>
              prev
                .map((i) =>
                  i.product.id === productId
                    ? { ...i, quantity: i.quantity + delta }
                    : i,
                )
                .filter((i) => i.quantity > 0),
            );
          }}
          onRemove={(productId) => {
            setBag((prev) => prev.filter((i) => i.product.id !== productId));
          }}
          onCheckout={handleCheckout}
        />
      )}
    </div>
  );
}
