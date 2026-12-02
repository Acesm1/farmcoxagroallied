import { getActor, getAuthenticatedUser, readWorkspace, sendJson, writeWorkspace } from './_lib/workspace.js';

function validName(value) {
  const name = String(value || '').trim();
  return name.length >= 2 && name.length <= 120 ? name : '';
}

export default async function handler(req, res) {
  if (!['GET', 'POST', 'PATCH'].includes(req.method)) {
    res.setHeader('Allow', 'GET, POST, PATCH');
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }

  try {
    if (req.method === 'GET') {
      const actor = await getActor(req);
      if (actor?.role === 'admin') {
        const data = await readWorkspace();
        return sendJson(res, 200, { applications: data.staffApplications, staff: data.staff });
      }

      const user = actor || await getAuthenticatedUser(req);
      if (!user) return sendJson(res, 401, { error: 'Sign in to check staff access.' });
      const data = await readWorkspace();
      const application = data.staffApplications.find((item) => item.email === user.email) || null;
      const staff = data.staff.find((item) => item.email === user.email && item.active);
      return sendJson(res, 200, {
        application,
        approved: Boolean(staff),
        canViewPayments: Boolean(staff?.canViewPayments),
      });
    }

    if (req.method === 'POST') {
      const user = await getAuthenticatedUser(req);
      if (!user) return sendJson(res, 401, { error: 'Create and verify your staff account before requesting access.' });
      const name = validName(req.body?.name);
      if (!name) return sendJson(res, 400, { error: 'Enter your name (2 to 120 characters).' });
      const adminEmail = (process.env.ADMIN_EMAIL || process.env.VITE_ADMIN_EMAIL || '').trim().toLowerCase();
      if (user.email === adminEmail) return sendJson(res, 400, { error: 'The administrator does not need a staff application.' });

      const data = await readWorkspace();
      if (data.staff.some((item) => item.email === user.email && item.active)) {
        return sendJson(res, 409, { error: 'This account already has approved staff access.' });
      }
      const existing = data.staffApplications.find((item) => item.email === user.email);
      if (existing?.status === 'pending') {
        return sendJson(res, 200, { application: existing, message: 'Your request is already awaiting admin review.' });
      }
      if (existing?.status === 'denied') {
        return sendJson(res, 403, { error: 'Your staff access request was denied. Contact the administrator.' });
      }

      const application = {
        id: `staff-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        email: user.email,
        name,
        status: 'pending',
        createdAt: new Date().toISOString(),
        canViewPayments: false,
      };
      const staffApplications = [application, ...data.staffApplications];
      await writeWorkspace({ ...data, staffApplications });
      return sendJson(res, 201, { application });
    }

    const actor = await getActor(req);
    if (actor?.role !== 'admin') return sendJson(res, 403, { error: 'Only the administrator can review staff access.' });
    const data = await readWorkspace();
    const { id, status, canViewPayments } = req.body || {};
    if (req.body?.staffId) {
      const { staffId, active } = req.body;
      const memberExists = data.staff.some((item) => item.id === staffId);
      if (!memberExists) return sendJson(res, 404, { error: 'Staff member not found.' });
      const staff = data.staff.map((item) => item.id === staffId
        ? {
          ...item,
          ...(typeof canViewPayments === 'boolean' ? { canViewPayments } : {}),
          ...(typeof active === 'boolean' ? { active } : {}),
        }
        : item);
      const updated = await writeWorkspace({ ...data, staff });
      return sendJson(res, 200, { staff: updated.staff });
    }

    const application = data.staffApplications.find((item) => item.id === id);
    if (!application) return sendJson(res, 404, { error: 'Staff request not found.' });
    if (!['approved', 'denied'].includes(status)) {
      return sendJson(res, 400, { error: 'Choose approve or deny.' });
    }

    const staff = data.staff.filter((item) => item.email !== application.email);
    if (status === 'approved') {
      staff.push({
        id: `staff-${application.id}`,
        email: application.email,
        name: application.name,
        active: true,
        canViewPayments: canViewPayments === true,
      });
    }
    const staffApplications = data.staffApplications.map((item) => (
      item.id === id ? { ...item, status, canViewPayments: status === 'approved' && canViewPayments === true } : item
    ));
    const updated = await writeWorkspace({ ...data, staff, staffApplications });
    return sendJson(res, 200, { applications: updated.staffApplications, staff: updated.staff });
  } catch (error) {
    console.error('Staff application request failed:', error);
    return sendJson(res, 503, { error: error.message || 'Could not process staff access.' });
  }
}
