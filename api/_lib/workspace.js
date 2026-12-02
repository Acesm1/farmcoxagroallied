export const STORE_KEY = 'farmcox:admin-workspace';

export const DEFAULT_DATA = {
  pages: {
    headline: 'Animal health. Dependable support.',
    intro: 'Practical veterinary pharmaceutical and animal-health products for poultry and livestock production across Nigeria.',
    about: 'FARMCOX AGRO-ALLIED LTD is committed to making practical animal-health products accessible to the livestock sector.',
    productsIntro: 'Explore the FARMCOX range for nutritional support, anticoccidiosis, antibacterial care and respiratory or growth support.',
  },
  sitePages: [
    { id: 'template-store', slug: 'store', title: 'Store', template: 'store', status: 'published', body: '' },
    { id: 'template-blog', slug: 'blog', title: 'Blog', template: 'blog', status: 'published', body: '' },
    { id: 'template-about', slug: 'about', title: 'About us', template: 'about', status: 'published', body: '' },
    { id: 'template-team', slug: 'team', title: 'Our team', template: 'team', status: 'published', body: '' },
  ],
  posts: [],
  teamProfiles: [],
  theme: '#19804b',
  products: [
    { id: 'p1', name: 'FARMCOX Anticoccidiosis Formula', category: 'Anticoccidial', number: 'A9-102746', status: 'Registered', imageUrl: '', priceNgn: 0, stock: null, published: true },
    { id: 'p2', name: 'FARMCOX Procaine Penicillin G, Streptomycin Sulphate & Multivitamin WSP', category: 'Veterinary antibiotic', number: 'A9-102778', status: 'Registered', imageUrl: '', priceNgn: 0, stock: null, published: true },
    { id: 'p3', name: 'FARMCOX Super Vitamin', category: 'Vitamin supplement', number: 'A9-102777', status: 'Registered', imageUrl: '', priceNgn: 0, stock: null, published: true },
    { id: 'p4', name: 'FARMCOX Chick Formula', category: 'Chick support', number: 'A9-102780', status: 'Registered', imageUrl: '', priceNgn: 0, stock: null, published: true },
    { id: 'p5', name: 'FARMCOX Antibiotics', category: 'Antibiotic', number: 'A9-102873', status: 'Registered', imageUrl: '', priceNgn: 0, stock: null, published: true },
    { id: 'p6', name: 'FARMCOX Antibacterial Plus', category: 'Antibacterial support', number: 'A9-102874', status: 'Registered', imageUrl: '', priceNgn: 0, stock: null, published: true },
    { id: 'p7', name: 'FARMCOX Super Weight Plus', category: 'Growth support', number: 'A9-102872', status: 'Registered', imageUrl: '', priceNgn: 0, stock: null, published: true },
  ],
  media: [],
  staffApplications: [],
  staff: [],
  orders: [],
  settings: {
    company: 'FARMCOX AGRO-ALLIED LTD',
    email: 'rokahaco@gmail.com',
    phone: '08069684794',
    currency: 'NGN',
    flatShippingNgn: 0,
  },
};

export function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function text(value, fallback = '', limit = 1000) {
  return String(value ?? fallback).trim().slice(0, limit);
}

function amount(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : fallback;
}

function cleanRecords(value, limit, normalize) {
  return Array.isArray(value) ? value.slice(0, limit).map(normalize).filter(Boolean) : [];
}

export function cleanData(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Invalid workspace data.');
  }

  const pages = value.pages || {};
  const settings = value.settings || {};
  const products = Array.isArray(value.products)
    ? value.products.slice(0, 100).map((item, index) => ({
      id: text(item.id, `product-${index}`, 100),
      name: text(item.name, '', 180),
      category: text(item.category, '', 120),
      number: text(item.number, '', 80),
      status: item.status === 'Registered' ? 'Registered' : 'Pending',
      imageUrl: text(item.imageUrl, '', 1200),
      priceNgn: amount(item.priceNgn),
      stock: item.stock === null || item.stock === '' || item.stock === undefined
        ? null
        : amount(item.stock),
      published: item.published !== false,
    })).filter((item) => item.name)
    : DEFAULT_DATA.products;
  const media = cleanRecords(value.media, 100, (item, index) => ({
    id: text(item.id, `media-${index}`, 100),
    title: text(item.title, '', 120),
    url: text(item.url, '', 1200),
    alt: text(item.alt, '', 250),
  }));
  const sitePages = cleanRecords(value.sitePages, 100, (item, index) => {
    const slug = text(item.slug, '', 80).toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;
    return {
      id: text(item.id, `page-${index}`, 100),
      slug,
      title: text(item.title, '', 180),
      template: ['landing', 'store', 'blog', 'about', 'team', 'profile'].includes(item.template) ? item.template : 'landing',
      status: item.status === 'published' ? 'published' : 'draft',
      body: text(item.body, '', 12000),
      summary: text(item.summary, '', 500),
      imageUrl: text(item.imageUrl, '', 1200),
    };
  }).filter((item) => item.title);
  const posts = cleanRecords(value.posts, 300, (item, index) => {
    const slug = text(item.slug, '', 100).toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;
    return {
      id: text(item.id, `post-${index}`, 100),
      slug,
      title: text(item.title, '', 180),
      excerpt: text(item.excerpt, '', 500),
      body: text(item.body, '', 20000),
      imageUrl: text(item.imageUrl, '', 1200),
      status: item.status === 'published' ? 'published' : 'draft',
      updatedAt: text(item.updatedAt, new Date().toISOString(), 40),
    };
  }).filter((item) => item.title);
  const teamProfiles = cleanRecords(value.teamProfiles, 100, (item, index) => ({
    id: text(item.id, `team-${index}`, 100),
    name: text(item.name, '', 120),
    title: text(item.title, '', 120),
    bio: text(item.bio, '', 2000),
    imageUrl: text(item.imageUrl, '', 1200),
    published: item.published === true,
  })).filter((item) => item.name && item.title);
  const staffApplications = cleanRecords(value.staffApplications, 200, (item, index) => ({
    id: text(item.id, `staff-request-${index}`, 100),
    email: text(item.email, '', 254).toLowerCase(),
    name: text(item.name, '', 120),
    status: ['approved', 'denied'].includes(item.status) ? item.status : 'pending',
    createdAt: text(item.createdAt, '', 40),
    canViewPayments: item.canViewPayments === true,
  })).filter((item) => item.email && item.name);
  const staff = cleanRecords(value.staff, 200, (item, index) => ({
    id: text(item.id, `staff-${index}`, 100),
    email: text(item.email, '', 254).toLowerCase(),
    name: text(item.name, '', 120),
    active: item.active !== false,
    canViewPayments: item.canViewPayments === true,
  })).filter((item) => item.email && item.name);
  const orders = cleanRecords(value.orders, 500, (item, index) => ({
    id: text(item.id, `order-${index}`, 100),
    reference: text(item.reference, '', 100),
    customerEmail: text(item.customerEmail, '', 254).toLowerCase(),
    customerName: text(item.customerName, '', 120),
    customerPhone: text(item.customerPhone, '', 40),
    deliveryAddress: text(item.deliveryAddress, '', 1000),
    items: cleanRecords(item.items, 50, (line) => ({
      productId: text(line.productId, '', 100),
      name: text(line.name, '', 180),
      quantity: Math.min(100, amount(line.quantity)),
      unitPriceNgn: amount(line.unitPriceNgn),
    })).filter((line) => line.productId && line.quantity),
    subtotalNgn: amount(item.subtotalNgn),
    shippingNgn: amount(item.shippingNgn),
    totalNgn: amount(item.totalNgn),
    paymentStatus: ['paid', 'failed', 'refunded'].includes(item.paymentStatus) ? item.paymentStatus : 'pending',
    fulfillmentStatus: ['processing', 'shipped', 'complete', 'cancelled'].includes(item.fulfillmentStatus) ? item.fulfillmentStatus : 'new',
    paymentReference: text(item.paymentReference, '', 100),
    transactionReference: text(item.transactionReference, '', 100),
    createdAt: text(item.createdAt, '', 40),
  })).filter((item) => item.reference && item.customerEmail);

  return {
    ...DEFAULT_DATA,
    ...value,
    pages: {
      headline: text(pages.headline, DEFAULT_DATA.pages.headline, 180),
      intro: text(pages.intro, DEFAULT_DATA.pages.intro, 1000),
      about: text(pages.about, DEFAULT_DATA.pages.about, 1000),
      productsIntro: text(pages.productsIntro, DEFAULT_DATA.pages.productsIntro, 1000),
    },
    sitePages: Array.isArray(value.sitePages) ? sitePages : DEFAULT_DATA.sitePages,
    posts,
    teamProfiles,
    theme: /^#[0-9a-f]{6}$/i.test(String(value.theme || '')) ? value.theme : DEFAULT_DATA.theme,
    products,
    media,
    staffApplications,
    staff,
    orders,
    settings: {
      company: text(settings.company, DEFAULT_DATA.settings.company, 180),
      email: text(settings.email, DEFAULT_DATA.settings.email, 254),
      phone: text(settings.phone, DEFAULT_DATA.settings.phone, 80),
      currency: 'NGN',
      flatShippingNgn: amount(settings.flatShippingNgn),
    },
  };
}

export async function kv(command) {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw new Error('Upstash Redis is not configured.');
  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
  });
  const result = await response.json();
  if (!response.ok || result.error) throw new Error(result.error || 'Workspace storage failed.');
  return result.result;
}

export async function readWorkspace() {
  const raw = await kv(['GET', STORE_KEY]);
  if (!raw) return DEFAULT_DATA;
  try {
    return cleanData(JSON.parse(raw));
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error('Stored workspace data is invalid.');
    throw error;
  }
}

export async function writeWorkspace(value) {
  const data = cleanData(value);
  await kv(['SET', STORE_KEY, JSON.stringify(data)]);
  return data;
}

export async function getAuthenticatedUser(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY
    || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!token || !url || !key) return null;
  const response = await fetch(`${url.replace(/\/$/, '')}/auth/v1/user`, {
    headers: { apikey: key, Authorization: `Bearer ${token}` },
  });
  if (!response.ok) return null;
  const user = await response.json();
  return user.email ? { id: String(user.id || ''), email: user.email.trim().toLowerCase() } : null;
}

export async function getActor(req) {
  const user = await getAuthenticatedUser(req);
  if (!user) return null;
  const adminEmail = (process.env.ADMIN_EMAIL || process.env.VITE_ADMIN_EMAIL || '').trim().toLowerCase();
  if (adminEmail && user.email === adminEmail) return { ...user, role: 'admin', canViewPayments: true };
  const workspace = await readWorkspace();
  const staff = workspace.staff.find((member) => member.email === user.email && member.active);
  return staff ? { ...user, role: 'staff', canViewPayments: staff.canViewPayments } : null;
}

export async function isAdmin(req) {
  const actor = await getActor(req);
  return actor?.role === 'admin';
}
