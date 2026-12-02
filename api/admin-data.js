const STORE_KEY = 'farmcox:admin-workspace';
const DEFAULT_DATA = {
  pages: {
    headline: 'Animal health. Dependable support.',
    intro: 'Practical veterinary pharmaceutical and animal-health products for poultry and livestock production across Nigeria.',
    about: 'FARMCOX AGRO-ALLIED LTD is committed to making practical animal-health products accessible to the livestock sector.',
    productsIntro: 'Explore the FARMCOX range for nutritional support, anticoccidiosis, antibacterial care and respiratory or growth support.',
  },
  theme: '#19804b',
  products: [
    { id:'p1', name:'FARMCOX Anticoccidiosis Formula', category:'Anticoccidial', number:'A9-102746', status:'Registered' },
    { id:'p2', name:'FARMCOX Procaine Penicillin G, Streptomycin Sulphate & Multivitamin WSP', category:'Veterinary antibiotic', number:'A9-102778', status:'Registered' },
    { id:'p3', name:'FARMCOX Super Vitamin', category:'Vitamin supplement', number:'A9-102777', status:'Registered' },
    { id:'p4', name:'FARMCOX Chick Formula', category:'Chick support', number:'A9-102780', status:'Registered' },
    { id:'p5', name:'FARMCOX Antibiotics', category:'Antibiotic', number:'A9-102873', status:'Registered' },
    { id:'p6', name:'FARMCOX Antibacterial Plus', category:'Antibacterial support', number:'A9-102874', status:'Registered' },
    { id:'p7', name:'FARMCOX Super Weight Plus', category:'Growth support', number:'A9-102872', status:'Registered' },
  ],
  media: [],
  settings: { company:'FARMCOX AGRO-ALLIED LTD', email:'rokahaco@gmail.com', phone:'08069684794' },
};

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

async function verifyAdmin(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (!token || !url || !key || !adminEmail) return false;
  const response = await fetch(`${url.replace(/\/$/, '')}/auth/v1/user`, { headers:{ apikey:key, Authorization:`Bearer ${token}` } });
  if (!response.ok) return false;
  const user = await response.json();
  return user.email?.trim().toLowerCase() === adminEmail;
}

async function kv(command) {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw new Error('Upstash Redis is not configured.');
  const response = await fetch(url, { method:'POST', headers:{ Authorization:`Bearer ${token}`, 'Content-Type':'application/json' }, body:JSON.stringify(command) });
  const result = await response.json();
  if (!response.ok || result.error) throw new Error(result.error || 'Workspace storage failed.');
  return result.result;
}

function cleanData(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid workspace data.');
  const pages = value.pages || {};
  const products = Array.isArray(value.products) ? value.products.slice(0,100).map((item,index)=>({
    id: String(item.id || `product-${index}`).slice(0,100),
    name: String(item.name || '').trim().slice(0,180),
    category: String(item.category || '').trim().slice(0,120),
    number: String(item.number || '').trim().slice(0,80),
    status: item.status === 'Registered' ? 'Registered' : 'Pending',
  })).filter((item)=>item.name) : DEFAULT_DATA.products;
  const media = Array.isArray(value.media) ? value.media.slice(0,60).map((item,index)=>({
    id:String(item.id || `media-${index}`).slice(0,100),
    title:String(item.title || '').trim().slice(0,120),
    url:String(item.url || '').trim().slice(0,1000),
    alt:String(item.alt || '').trim().slice(0,250),
  })) : [];
  const settings = value.settings || {};
  const theme = /^#[0-9a-f]{6}$/i.test(String(value.theme || '')) ? value.theme : DEFAULT_DATA.theme;
  return {
    pages:{
      headline:String(pages.headline || DEFAULT_DATA.pages.headline).slice(0,180),
      intro:String(pages.intro || DEFAULT_DATA.pages.intro).slice(0,1000),
      about:String(pages.about || DEFAULT_DATA.pages.about).slice(0,1000),
      productsIntro:String(pages.productsIntro || DEFAULT_DATA.pages.productsIntro).slice(0,1000),
    },
    theme, products, media,
    settings:{
      company:String(settings.company || DEFAULT_DATA.settings.company).slice(0,180),
      email:String(settings.email || DEFAULT_DATA.settings.email).slice(0,254),
      phone:String(settings.phone || DEFAULT_DATA.settings.phone).slice(0,80),
    },
  };
}

export default async function handler(req,res) {
  if (req.method !== 'GET' && req.method !== 'PUT') { res.setHeader('Allow','GET, PUT'); return sendJson(res,405,{error:'Method not allowed.'}); }
  try {
    if (!(await verifyAdmin(req))) return sendJson(res,401,{error:'Sign in as the configured administrator to manage the site workspace.'});
    if (req.method === 'GET') {
      const raw = await kv(['GET',STORE_KEY]);
      let data = DEFAULT_DATA;
      if (raw) { try { data = cleanData(JSON.parse(raw)); } catch { data = DEFAULT_DATA; } }
      return sendJson(res,200,{data});
    }
    const data = cleanData(req.body?.data);
    await kv(['SET',STORE_KEY,JSON.stringify(data)]);
    return sendJson(res,200,{data});
  } catch (error) {
    console.error('Admin workspace request failed:',error);
    return sendJson(res,503,{error:error.message || 'Could not access the site workspace.'});
  }
}
