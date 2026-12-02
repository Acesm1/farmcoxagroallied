import { readWorkspace, sendJson } from './_lib/workspace.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }

  try {
    const data = await readWorkspace();
    const pages = data.sitePages.filter((page) => page.status === 'published');
    const requestedSlug = String(req.query?.slug || '').toLowerCase();
    const page = pages.find((item) => item.slug === requestedSlug) || null;
    const postSlug = String(req.query?.post || '').toLowerCase();
    const post = postSlug
      ? data.posts.find((item) => item.slug === postSlug && item.status === 'published') || null
      : null;

    return sendJson(res, 200, {
      theme: data.theme,
      settings: {
        company: data.settings.company,
        email: data.settings.email,
        phone: data.settings.phone,
      },
      pages: data.pages,
      page,
      pages: pages.map(({ id, slug, title, template, summary }) => ({ id, slug, title, template, summary })),
      posts: data.posts.filter((item) => item.status === 'published'),
      post,
      teamProfiles: data.teamProfiles.filter((item) => item.published),
      products: data.products.filter((item) => item.published).map((item) => ({
        id: item.id,
        name: item.name,
        category: item.category,
        number: item.number,
        status: item.status,
        imageUrl: item.imageUrl,
        priceNgn: item.priceNgn,
        stock: item.stock,
      })),
      storeSettings: {
        currency: 'NGN',
        flatShippingNgn: data.settings.flatShippingNgn,
      },
    });
  } catch (error) {
    console.error('Public content request failed:', error);
    return sendJson(res, 503, { error: error.message || 'Public site content is temporarily unavailable.' });
  }
}
