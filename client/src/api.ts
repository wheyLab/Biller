export type Tier = 'Originals' | 'Clear Protein' | 'Signature' | 'Bulk' | 'Caffenizer' | 'Lab Blend';

export interface MenuItem {
  id: string;
  name: string;
  tier: Tier | null;
  price_paise: number | null;
  sort_order: number;
  is_available: boolean;
  code: string | null;
  badge: number | null;
  macros: string | null;
  image: string | null;
}

export interface CustomerLookup {
  known: boolean;
  first_name: string | null;
  username: string | null;
  points_balance: number;
  can_redeem: boolean;
  redeem_threshold: number;
  redeem_value_paise?: number;
  eligible_tiers?: string[];
  earn_paise_per_point?: number;
  max_points_per_order?: number;
}

// Whichever identity the customer chose — at most one of these is set.
export interface CustomerIdentity {
  phone: string | null;
  username: string | null;
}

// One row from the live name/number search while checking out — unlike
// CustomerLookup (one identifier, no contact info returned), this is an
// explicit staff-facing browse, so it does carry phone/username, to tell
// same-name customers apart.
export interface CustomerSuggestion {
  phone: string | null;
  username: string | null;
  first_name: string | null;
  points_balance: number;
}

export type ProteinType = 'whey' | 'yeast' | 'plant';

export interface ProteinBrand {
  id: string;
  name: string;
  protein_type: ProteinType;
  in_stock: boolean;
}

export interface ProteinAmountOption {
  grams: number;
  powder_mg: number;
  // Flat Signature-tier surcharge for this gram tier (brand tiers use
  // brand_prices below instead — brand choice isn't offered on Signature).
  signature_addon_price_paise: number;
}

// One cell of the brand x grams price matrix (Originals/Lab Blend/Caffenizer).
export interface ProteinBrandPrice {
  brand_id: string;
  grams: number;
  price_paise: number;
}

export interface AddonOption {
  id: string;
  name: string;
  price_paise: number;
  is_active: boolean;
}

export interface MilkOption {
  id: string;
  name: string;
  price_paise: number;
  is_active: boolean;
}

// Which picker a tier gets: brand+grams (Originals/Lab Blend/Caffenizer), grams-only
// flat surcharge (Signature), or no protein picker at all (everything else).
export type ProteinMode = 'brand' | 'amount' | 'none';

export interface ProteinDefault {
  brandId: string;
  grams: number;
  milkId: string;
}

export interface ProteinData {
  brands: ProteinBrand[];
  amount_options: ProteinAmountOption[];
  brand_prices: ProteinBrandPrice[];
  addons: AddonOption[];
  milk_options: MilkOption[];
  mode_by_tier: Record<string, ProteinMode>;
  default: ProteinDefault;
}

export interface OrderResult {
  id: number;
  order_number: number;
  subtotal_paise: number;
  discount_paise: number;
  taxable_paise: number;
  cgst_paise: number;
  sgst_paise: number;
  tax_paise: number;
  total_paise: number;
  points_earned: number;
  points_redeemed: number;
  reward_notes: string[];
}

export interface StoryCredit {
  pending: boolean;
  usable_today: boolean;
  earned_day: string | null;
}

export interface SpinResult {
  spin_id: number;
  challenge_key: string;
  slice_index: number;
  already_spun: boolean;
  already_used: boolean;
}

async function req<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || 'Something went wrong.');
  return data as T;
}

export interface ScreensaverMedia {
  type: 'image' | 'video';
  name: string;
  url: string;
}

export interface ScreensaverConfig {
  idle_seconds: number;
  pushup_board_url: string;
  media: ScreensaverMedia[];
}

export const api = {
  screensaver: () => req<ScreensaverConfig>('/api/screensaver'),
  menu: () => req<{ items: MenuItem[] }>('/api/menu'),
  lookup: (identifier: string) => req<CustomerLookup>(`/api/customers/${encodeURIComponent(identifier)}`),
  searchCustomers: (q: string) =>
    req<{ customers: CustomerSuggestion[] }>(`/api/customers/search?q=${encodeURIComponent(q)}`),
  registerCustomer: (identity: CustomerIdentity, first_name: string) =>
    req<CustomerLookup>('/api/customers', {
      method: 'POST',
      body: JSON.stringify({ ...identity, first_name }),
    }),
  checkUsername: (username: string) =>
    req<{ available: boolean; reason?: string }>(`/api/customers/username/check/${encodeURIComponent(username)}`),
  suggestUsernames: (name: string) =>
    req<{ suggestions: string[] }>(`/api/customers/username/suggest?name=${encodeURIComponent(name)}`),
  createOrder: (body: unknown) =>
    req<OrderResult>('/api/orders', { method: 'POST', body: JSON.stringify(body) }),
  bill: (id: number) => req<Record<string, unknown>>(`/api/orders/${id}/bill`),
  protein: () => req<ProteinData>('/api/protein'),
  storyCredit: (identity: CustomerIdentity) =>
    req<StoryCredit>(
      `/api/game/story-credit?${new URLSearchParams(
        identity.phone ? { phone: identity.phone } : { username: identity.username || '' }
      )}`
    ),
  // billPaise = cart total before discounts; the server uses it to decide
  // whether the ₹555 combo slice is in play.
  spinWheel: (identity: CustomerIdentity, billPaise: number) =>
    req<SpinResult>('/api/game/spin', { method: 'POST', body: JSON.stringify({ ...identity, bill_paise: billPaise }) }),
  // admin
  stock: () => req<any>('/api/admin/stock'),
  createStockBrand: (body: unknown) =>
    req<any>('/api/admin/stock', { method: 'POST', body: JSON.stringify(body) }),
  updateStockBrand: (id: string, body: unknown) =>
    req<any>(`/api/admin/stock/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(body) }),
  restock: (id: string, grams: number) =>
    req<any>(`/api/admin/stock/${encodeURIComponent(id)}/restock`, {
      method: 'POST',
      body: JSON.stringify({ grams }),
    }),
  updateProteinOptionPrice: (grams: number, signature_addon_price_paise: number) =>
    req<ProteinAmountOption>(`/api/admin/protein-options/${grams}`, {
      method: 'PUT',
      body: JSON.stringify({ signature_addon_price_paise }),
    }),
  updateProteinBrandPrice: (brandId: string, grams: number, price_paise: number) =>
    req<ProteinBrandPrice>(`/api/admin/protein-brand-prices/${encodeURIComponent(brandId)}/${grams}`, {
      method: 'PUT',
      body: JSON.stringify({ price_paise }),
    }),
  addons: () => req<{ addons: AddonOption[] }>('/api/admin/addons'),
  updateAddon: (id: string, body: { price_paise?: number; is_active?: boolean }) =>
    req<AddonOption>(`/api/admin/addons/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(body) }),
  milkOptions: () => req<{ milk_options: MilkOption[] }>('/api/admin/milk-options'),
  updateMilkOption: (id: string, body: { price_paise?: number; is_active?: boolean }) =>
    req<MilkOption>(`/api/admin/milk-options/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(body) }),
  summary: (date?: string) => req<any>(`/api/admin/summary${date ? `?date=${date}` : ''}`),
  orders: () => req<any>('/api/admin/orders'),
  customers: () => req<any>('/api/admin/customers'),
  customerOrders: (id: number) => req<any>(`/api/admin/customers/${id}/orders`),
  adminMenu: () => req<any>('/api/admin/menu'),
  updateMenu: (id: string, body: unknown) =>
    req<any>(`/api/admin/menu/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  config: () => req<any>('/api/admin/config'),
  updateConfig: (body: unknown) =>
    req<any>('/api/admin/config', { method: 'PUT', body: JSON.stringify(body) }),
};

export const rupees = (paise: number): string => {
  const sign = paise < 0 ? '-' : '';
  return `${sign}\u20B9${(Math.abs(paise) / 100).toFixed(2)}`;
};
