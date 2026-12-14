import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import type { ProductItem, SellerProfile, UserProfile } from '../types.ts';
import { ProductVisual } from './ProductVisual.tsx';

interface SellerStudioViewProps {
  currentUser: UserProfile | null;
  currentSeller: SellerProfile | null;
  allProducts: ProductItem[];
  allSellers: SellerProfile[];
  onSignIn: () => Promise<void>;
  onBecomeSeller: (payload: {
    storeName: string;
    tier: 'popular' | 'small' | 'new';
    location: string;
    bio: string;
  }) => Promise<void>;
  onCreateProduct: (payload: {
    title: string;
    description: string;
    category: string;
    priceCents: number;
    stock: number;
    visualStyle: string;
  }) => Promise<void>;
  onUpdateProduct: (
    productId: number,
    payload: {
      title: string;
      description: string;
      category: string;
      priceCents: number;
      stock: number;
    },
  ) => Promise<void>;
  onDeleteProduct: (productId: number) => Promise<void>;
}

const CATEGORIES = [
  'Ceramics & Dining',
  'Lighting',
  'Textiles',
  'Desk & Hardware',
  'Apothecary',
];

const VISUAL_STYLES = [
  { value: 'ceramic', label: 'Stoneware / Ceramic' },
  { value: 'lamp', label: 'Architectural Lamp' },
  { value: 'textile', label: 'Woven Textile' },
  { value: 'walnut', label: 'Walnut & Brass Hardware' },
  { value: 'candle', label: 'Amber Apothecary' },
];

const TIER_LABEL: Record<string, string> = {
  popular: 'Popular Seller',
  small: 'Small Seller',
  new: 'New Seller',
};

export function SellerStudioView({
  currentUser,
  currentSeller,
  allProducts,
  allSellers,
  onSignIn,
  onBecomeSeller,
  onCreateProduct,
  onUpdateProduct,
  onDeleteProduct,
}: SellerStudioViewProps) {
  const [storeName, setStoreName] = useState(currentSeller?.storeName ?? '');
  const [tier, setTier] = useState<'popular' | 'small' | 'new'>(
    (currentSeller?.tier as 'popular' | 'small' | 'new') ?? 'new',
  );
  const [location, setLocation] = useState(currentSeller?.location ?? 'Austin, TX');
  const [bio, setBio] = useState(
    currentSeller?.bio ?? 'Independent maker listing small-batch objects on Fair Recommend.',
  );

  // Add Product Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]!);
  const [priceDollars, setPriceDollars] = useState('78');
  const [stock, setStock] = useState('15');
  const [visualStyle, setVisualStyle] = useState('ceramic');
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Edit state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editPriceDollars, setEditPriceDollars] = useState('');
  const [editStock, setEditStock] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editDescription, setEditDescription] = useState('');

  const myProducts = currentSeller
    ? allProducts.filter((p) => p.sellerId === currentSeller.id)
    : [];

  const handleStoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeName.trim()) {
      setErrorMessage('Please enter a store name.');
      return;
    }
    setErrorMessage('');
    setStatusMessage('');
    setSaving(true);
    try {
      await onBecomeSeller({
        storeName: storeName.trim(),
        tier,
        location: location.trim() || 'Austin, TX',
        bio: bio.trim(),
      });
      setStatusMessage('Seller storefront profile saved.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save seller profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedPrice = Number(priceDollars);
    const parsedStock = Number(stock);
    if (!title.trim() || !description.trim() || !Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setErrorMessage('Enter a valid product title, description, and price.');
      return;
    }
    setErrorMessage('');
    setStatusMessage('');
    setSaving(true);
    try {
      await onCreateProduct({
        title: title.trim(),
        description: description.trim(),
        category,
        priceCents: Math.round(parsedPrice * 100),
        stock: Number.isFinite(parsedStock) && parsedStock >= 0 ? Math.round(parsedStock) : 15,
        visualStyle,
      });
      setTitle('');
      setDescription('');
      setPriceDollars('78');
      setStock('15');
      setStatusMessage('Product listed and indexed into the Fairness Recommendation Engine.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to add product.');
    } finally {
      setSaving(false);
    }
  };

  const startEditing = (product: ProductItem) => {
    setEditingId(product.id);
    setEditTitle(product.title);
    setEditPriceDollars((product.priceCents / 100).toFixed(2));
    setEditStock(String(product.stock));
    setEditCategory(product.category);
    setEditDescription(product.description);
  };

  const saveEdit = async (productId: number) => {
    const parsedPrice = Number(editPriceDollars);
    const parsedStock = Number(editStock);
    if (!editTitle.trim() || !Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setErrorMessage('Provide valid title and price when editing.');
      return;
    }
    setSaving(true);
    setErrorMessage('');
    try {
      await onUpdateProduct(productId, {
        title: editTitle.trim(),
        description: editDescription.trim(),
        category: editCategory,
        priceCents: Math.round(parsedPrice * 100),
        stock: Number.isFinite(parsedStock) && parsedStock >= 0 ? Math.round(parsedStock) : 0,
      });
      setEditingId(null);
      setStatusMessage('Product updated.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="mx-auto max-w-[1200px] px-6 py-10 space-y-10">
      <div className="flex flex-col gap-4 border-b border-[#E3E5E1] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#14171A] text-balance">
            Seller Studio & Catalog Management
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5A626A]">
            Add and manage products across seller tiers. Newly registered and small sellers receive exposure equity in our fairness-aware re-ranking pipeline whenever their goods match consumer preferences.
          </p>
        </div>
      </div>

      {/* Reference Showcase Sellers */}
      <div>
        <h2 className="text-sm font-semibold text-[#14171A]">
          Active Marketplace Seller Tiers
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-3">
          {allSellers.slice(0, 3).map((seller) => {
            const count = allProducts.filter((p) => p.sellerId === seller.id).length;
            return (
              <div
                key={seller.id}
                className="rounded-lg border border-[#E3E5E1] bg-white p-5 space-y-2.5"
              >
                <div className="flex items-center justify-between text-xs text-[#5A626A]">
                  <span>{TIER_LABEL[seller.tier] ?? seller.tier}</span>
                  <span className="font-mono">{seller.exposureCount} impressions</span>
                </div>
                <h3 className="text-base font-semibold text-[#14171A]">{seller.storeName}</h3>
                <p className="text-xs leading-relaxed text-[#5A626A]">{seller.bio}</p>
                <div className="pt-2 border-t border-[#E3E5E1] flex items-center justify-between text-xs text-[#5A626A]">
                  <span>{seller.location}</span>
                  <span className="font-mono">{count} active listings</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {!currentUser ? (
        <div className="rounded-lg border border-[#E3E5E1] bg-white p-8 flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div className="space-y-2 max-w-xl">
            <h2 className="font-display text-xl font-semibold text-[#14171A]">
              Register Your Store or Manage Inventory
            </h2>
            <p className="text-sm text-[#5A626A]">
              Sign in with Google to register as a Seller (New, Small, or Popular tier), publish products into the live database, and immediately test how they surface in consumer recommendations.
            </p>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="whitespace-nowrap shrink-0 rounded-md bg-[#1E4D3B] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#173D2E]"
          >
            Sign in with Google
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Column: Seller Onboarding / Profile & Add Product */}
          <div className="lg:col-span-5 space-y-6">
            {!currentSeller || currentUser.role !== 'seller' ? (
              <form
                onSubmit={handleStoreSubmit}
                className="rounded-lg border border-[#E3E5E1] bg-white p-6 space-y-4"
              >
                <h2 className="text-base font-semibold text-[#14171A]">
                  Activate Seller Storefront
                </h2>
                <p className="text-xs text-[#5A626A]">
                  Set your store name and seller tier to start adding products to the live marketplace.
                </p>

                <div>
                  <label htmlFor="store-name" className="block text-xs font-medium text-[#14171A] mb-1">
                    Store Name
                  </label>
                  <input
                    id="store-name"
                    type="text"
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    placeholder="e.g. Alder & Clay Studio"
                    className="w-full rounded-md border border-[#E3E5E1] bg-white px-3 py-2 text-sm text-[#14171A] focus:border-[#1E4D3B] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="seller-tier" className="block text-xs font-medium text-[#14171A] mb-1">
                      Seller Tier
                    </label>
                    <select
                      id="seller-tier"
                      value={tier}
                      onChange={(e) => setTier(e.target.value as 'popular' | 'small' | 'new')}
                      className="w-full rounded-md border border-[#E3E5E1] bg-white px-3 py-2 text-sm text-[#14171A] focus:border-[#1E4D3B] focus:outline-none"
                    >
                      <option value="new">New Seller (Tier C)</option>
                      <option value="small">Small Seller (Tier B)</option>
                      <option value="popular">Popular Seller (Tier A)</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="seller-location" className="block text-xs font-medium text-[#14171A] mb-1">
                      Location
                    </label>
                    <input
                      id="seller-location"
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="w-full rounded-md border border-[#E3E5E1] bg-white px-3 py-2 text-sm text-[#14171A] focus:border-[#1E4D3B] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="seller-bio" className="block text-xs font-medium text-[#14171A] mb-1">
                    Studio Bio
                  </label>
                  <textarea
                    id="seller-bio"
                    rows={2}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="w-full rounded-md border border-[#E3E5E1] bg-white px-3 py-2 text-sm text-[#14171A] focus:border-[#1E4D3B] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full rounded-md bg-[#1E4D3B] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#173D2E] disabled:opacity-50"
                >
                  {saving ? 'Activating Store...' : 'Register Seller Store'}
                </button>
              </form>
            ) : (
              <form
                onSubmit={handleCreateProduct}
                className="rounded-lg border border-[#E3E5E1] bg-white p-6 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-[#E3E5E1] pb-3">
                  <div>
                    <h2 className="text-base font-semibold text-[#14171A]">Add New Product</h2>
                    <p className="text-xs text-[#5A626A]">
                      {currentSeller.storeName} · {TIER_LABEL[currentSeller.tier] ?? currentSeller.tier}
                    </p>
                  </div>
                </div>

                <div>
                  <label htmlFor="prod-title" className="block text-xs font-medium text-[#14171A] mb-1">
                    Product Title
                  </label>
                  <input
                    id="prod-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Hand-Thrown Ash Glaze Pitcher"
                    className="w-full rounded-md border border-[#E3E5E1] bg-white px-3 py-2 text-sm text-[#14171A] focus:border-[#1E4D3B] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="prod-category" className="block text-xs font-medium text-[#14171A] mb-1">
                      Category
                    </label>
                    <select
                      id="prod-category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full rounded-md border border-[#E3E5E1] bg-white px-3 py-2 text-sm text-[#14171A] focus:border-[#1E4D3B] focus:outline-none"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="prod-visual" className="block text-xs font-medium text-[#14171A] mb-1">
                      Studio Visual
                    </label>
                    <select
                      id="prod-visual"
                      value={visualStyle}
                      onChange={(e) => setVisualStyle(e.target.value)}
                      className="w-full rounded-md border border-[#E3E5E1] bg-white px-3 py-2 text-sm text-[#14171A] focus:border-[#1E4D3B] focus:outline-none"
                    >
                      {VISUAL_STYLES.map((v) => (
                        <option key={v.value} value={v.value}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="prod-price" className="block text-xs font-medium text-[#14171A] mb-1">
                      Price (USD)
                    </label>
                    <input
                      id="prod-price"
                      type="number"
                      min="1"
                      step="0.01"
                      value={priceDollars}
                      onChange={(e) => setPriceDollars(e.target.value)}
                      className="w-full rounded-md border border-[#E3E5E1] bg-white px-3 py-2 font-mono text-sm text-[#14171A] focus:border-[#1E4D3B] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="prod-stock" className="block text-xs font-medium text-[#14171A] mb-1">
                      Stock Units
                    </label>
                    <input
                      id="prod-stock"
                      type="number"
                      min="0"
                      value={stock}
                      onChange={(e) => setStock(e.target.value)}
                      className="w-full rounded-md border border-[#E3E5E1] bg-white px-3 py-2 font-mono text-sm text-[#14171A] focus:border-[#1E4D3B] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="prod-desc" className="block text-xs font-medium text-[#14171A] mb-1">
                    Description
                  </label>
                  <textarea
                    id="prod-desc"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Materials, dimensions, and craft notes..."
                    className="w-full rounded-md border border-[#E3E5E1] bg-white px-3 py-2 text-sm text-[#14171A] focus:border-[#1E4D3B] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#1E4D3B] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#173D2E] disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  <span>{saving ? 'Publishing...' : 'Publish Product'}</span>
                </button>
              </form>
            )}

            {errorMessage && (
              <p className="text-xs font-medium text-[#DC2626]">{errorMessage}</p>
            )}
            {statusMessage && (
              <p className="text-xs font-medium text-[#1E4D3B]">{statusMessage}</p>
            )}
          </div>

          {/* Right Column: Seller Inventory Management */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#14171A]">
                Your Store Listings ({myProducts.length})
              </h2>
              {currentSeller && (
                <span className="font-mono text-xs text-[#5A626A]">
                  {currentSeller.exposureCount} store impressions
                </span>
              )}
            </div>

            {myProducts.length === 0 ? (
              <div className="rounded-lg border border-[#E3E5E1] bg-white p-8 text-center">
                <p className="text-sm font-medium text-[#14171A]">No products listed yet</p>
                <p className="mt-1 text-xs text-[#5A626A]">
                  {currentSeller
                    ? 'Use the form on the left to add your first item. It will immediately be eligible for Collaborative Filtering & Fairness Re-ranking.'
                    : 'Register your seller storefront on the left to start publishing products.'}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {myProducts.map((product) => (
                  <div
                    key={product.id}
                    className="rounded-lg border border-[#E3E5E1] bg-white p-4"
                  >
                    {editingId === product.id ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="rounded-md border border-[#E3E5E1] px-3 py-1.5 text-sm"
                          />
                          <select
                            value={editCategory}
                            onChange={(e) => setEditCategory(e.target.value)}
                            className="rounded-md border border-[#E3E5E1] px-3 py-1.5 text-sm"
                          >
                            {CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <input
                            type="number"
                            step="0.01"
                            value={editPriceDollars}
                            onChange={(e) => setEditPriceDollars(e.target.value)}
                            className="rounded-md border border-[#E3E5E1] px-3 py-1.5 font-mono text-sm"
                          />
                          <input
                            type="number"
                            value={editStock}
                            onChange={(e) => setEditStock(e.target.value)}
                            className="rounded-md border border-[#E3E5E1] px-3 py-1.5 font-mono text-sm"
                          />
                        </div>
                        <textarea
                          rows={2}
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          className="w-full rounded-md border border-[#E3E5E1] px-3 py-1.5 text-sm"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => saveEdit(product.id)}
                            disabled={saving}
                            className="rounded-md bg-[#1E4D3B] px-3 py-1.5 text-xs font-medium text-white"
                          >
                            Save Changes
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-md border border-[#E3E5E1] px-3 py-1.5 text-xs font-medium text-[#5A626A]"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                        <ProductVisual
                          imageUrl={product.imageUrl}
                          visualStyle={product.visualStyle}
                          title={product.title}
                          category={product.category}
                          className="h-20 w-28 shrink-0 rounded-md"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2 text-xs text-[#5A626A]">
                            <span>{product.category}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{product.stock} in stock</span>
                          </div>
                          <h3 className="truncate text-sm font-semibold text-[#14171A]">
                            {product.title}
                          </h3>
                          <p className="line-clamp-1 text-xs text-[#5A626A]">
                            {product.description}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="font-mono text-sm font-semibold text-[#14171A]">
                            ${(product.priceCents / 100).toFixed(2)}
                          </span>
                          <button
                            type="button"
                            onClick={() => startEditing(product)}
                            aria-label={`Edit ${product.title}`}
                            className="flex h-9 w-9 items-center justify-center rounded-md border border-[#E3E5E1] text-[#14171A] hover:bg-[#F1F2F0]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProduct(product.id)}
                            aria-label={`Delete ${product.title}`}
                            className="flex h-9 w-9 items-center justify-center rounded-md border border-[#E3E5E1] text-[#DC2626] hover:bg-[#FEF2F2]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
