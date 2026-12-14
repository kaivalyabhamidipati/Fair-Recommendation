import { useState } from 'react';
import { X } from 'lucide-react';
import type { SellerProfile, UserProfile } from '../types.ts';

interface AccountModalProps {
  currentUser: UserProfile | null;
  currentSeller: SellerProfile | null;
  onClose: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveProfile: (payload: {
    name: string;
    role: 'consumer' | 'seller' | 'admin';
    consumerSegment: 'mainstream' | 'niche' | 'new_user';
    storeName?: string;
    tier?: 'popular' | 'small' | 'new';
  }) => Promise<void>;
}

export function AccountModal({
  currentUser,
  currentSeller,
  onClose,
  onSignIn,
  onSignOut,
  onSaveProfile,
}: AccountModalProps) {
  const [name, setName] = useState(currentUser?.name ?? '');
  const [role, setRole] = useState<'consumer' | 'seller' | 'admin'>(
    (currentUser?.role as 'consumer' | 'seller' | 'admin') ?? 'consumer',
  );
  const [consumerSegment, setConsumerSegment] = useState<'mainstream' | 'niche' | 'new_user'>(
    (currentUser?.consumerSegment as 'mainstream' | 'niche' | 'new_user') ?? 'new_user',
  );
  const [storeName, setStoreName] = useState(currentSeller?.storeName ?? '');
  const [tier, setTier] = useState<'popular' | 'small' | 'new'>(
    (currentSeller?.tier as 'popular' | 'small' | 'new') ?? 'new',
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      await onSaveProfile({
        name: name.trim() || currentUser?.name || 'Member',
        role,
        consumerSegment,
        storeName: role === 'seller' ? storeName.trim() || `${name || 'My'} Studio` : undefined,
        tier: role === 'seller' ? tier : undefined,
      });
      setMessage('Account settings saved.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Failed to save account.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
    >
      <div className="relative w-full max-w-md rounded-lg border border-[#E3E5E1] bg-white p-6 shadow-xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close account modal"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-md border border-[#E3E5E1] text-[#14171A] hover:bg-[#F1F2F0]"
        >
          <X className="h-4 w-4" />
        </button>

        <h2 id="account-modal-title" className="font-display text-xl font-semibold text-[#14171A]">
          {currentUser ? 'Account & Role Settings' : 'Sign In to Fair Recommend'}
        </h2>

        {!currentUser ? (
          <div className="mt-4 space-y-4">
            <p className="text-sm leading-relaxed text-[#5A626A]">
              Sign in with Google to save personalized interactions, publish products in Seller Studio, and submit verified product ratings.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="w-full rounded-md bg-[#1E4D3B] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#173D2E]"
            >
              Continue with Google
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="rounded-md border border-[#E3E5E1] bg-[#F9F9F8] px-3.5 py-2.5 text-xs text-[#5A626A]">
              Signed in as <span className="font-medium text-[#14171A]">{currentUser.email}</span>
            </div>

            <div>
              <label htmlFor="acc-name" className="block text-xs font-medium text-[#14171A] mb-1">
                Display Name
              </label>
              <input
                id="acc-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-md border border-[#E3E5E1] bg-white px-3 py-2 text-sm text-[#14171A] focus:border-[#1E4D3B] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="acc-role" className="block text-xs font-medium text-[#14171A] mb-1">
                  Account Role
                </label>
                <select
                  id="acc-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as 'consumer' | 'seller' | 'admin')}
                  className="w-full rounded-md border border-[#E3E5E1] bg-white px-3 py-2 text-sm text-[#14171A] focus:border-[#1E4D3B] focus:outline-none"
                >
                  <option value="consumer">Consumer</option>
                  <option value="seller">Seller</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              <div>
                <label htmlFor="acc-seg" className="block text-xs font-medium text-[#14171A] mb-1">
                  Buyer Segment
                </label>
                <select
                  id="acc-seg"
                  value={consumerSegment}
                  onChange={(e) =>
                    setConsumerSegment(e.target.value as 'mainstream' | 'niche' | 'new_user')
                  }
                  className="w-full rounded-md border border-[#E3E5E1] bg-white px-3 py-2 text-sm text-[#14171A] focus:border-[#1E4D3B] focus:outline-none"
                >
                  <option value="new_user">New User</option>
                  <option value="mainstream">Mainstream</option>
                  <option value="niche">Niche Craft</option>
                </select>
              </div>
            </div>

            {role === 'seller' && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label htmlFor="acc-store" className="block text-xs font-medium text-[#14171A] mb-1">
                    Store Name
                  </label>
                  <input
                    id="acc-store"
                    type="text"
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    placeholder="My Studio"
                    className="w-full rounded-md border border-[#E3E5E1] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="acc-tier" className="block text-xs font-medium text-[#14171A] mb-1">
                    Seller Tier
                  </label>
                  <select
                    id="acc-tier"
                    value={tier}
                    onChange={(e) => setTier(e.target.value as 'popular' | 'small' | 'new')}
                    className="w-full rounded-md border border-[#E3E5E1] bg-white px-3 py-2 text-sm"
                  >
                    <option value="new">New Seller</option>
                    <option value="small">Small Seller</option>
                    <option value="popular">Popular Seller</option>
                  </select>
                </div>
              </div>
            )}

            {message && <p className="text-xs text-[#1E4D3B]">{message}</p>}

            <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#E3E5E1]">
              <button
                type="button"
                onClick={onSignOut}
                className="rounded-md border border-[#E3E5E1] px-4 py-2 text-xs font-medium text-[#5A626A] hover:bg-[#F1F2F0]"
              >
                Sign out
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-md bg-[#1E4D3B] px-5 py-2 text-xs font-medium text-white hover:bg-[#173D2E] disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
