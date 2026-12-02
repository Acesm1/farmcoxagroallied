import { getActor, readWorkspace, sendJson, writeWorkspace } from './_lib/workspace.js';

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'PUT') {
    res.setHeader('Allow', 'GET, PUT');
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }

  try {
    const actor = await getActor(req);
    if (!actor || actor.role !== 'admin') {
      return sendJson(res, 401, { error: 'Sign in as the configured administrator to manage the site workspace.' });
    }

    if (req.method === 'GET') {
      const data = await readWorkspace();
      return sendJson(res, 200, { data });
    }

    const current = await readWorkspace();
    const incoming = req.body?.data;
    const data = await writeWorkspace({
      ...incoming,
      orders: current.orders,
      staffApplications: current.staffApplications,
      staff: current.staff,
    });
    return sendJson(res, 200, { data });
  } catch (error) {
    console.error('Admin workspace request failed:', error);
    return sendJson(res, 503, { error: error.message || 'Could not access the site workspace.' });
  }
}
