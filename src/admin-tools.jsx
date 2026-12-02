import React, { useEffect, useState } from 'react';

const TEMPLATES = ['landing', 'store', 'blog', 'about', 'team', 'profile'];

function slugify(value) {
  return String(value || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
}

function request(path, session, body) {
  return fetch(path, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify(body),
  }).then(async (response) => {
    if (!response.headers.get('content-type')?.includes('application/json')) {
      throw new Error('The admin API is unavailable in this local Vite preview. Use the configured Vercel environment.');
    }
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`);
    return result;
  });
}

export function ContentPanel({ data, save }) {
  const [page, setPage] = useState(null);
  const [post, setPost] = useState(null);
  const [error, setError] = useState('');
  const pages = data.sitePages || [];
  const posts = data.posts || [];

  async function savePage(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const title = String(form.get('title') || '').trim();
    const slug = slugify(form.get('slug') || title);
    if (!title || !slug) return setError('Enter a page title and a valid URL slug.');
    if (pages.some((item) => item.slug === slug && item.id !== page?.id)) return setError('That page URL is already in use.');
    const nextPage = {
      id: page?.id || `page-${Date.now()}`,
      title,
      slug,
      template: String(form.get('template') || 'landing'),
      status: String(form.get('status') || 'draft'),
      summary: String(form.get('summary') || ''),
      body: String(form.get('body') || ''),
      imageUrl: String(form.get('imageUrl') || ''),
    };
    const next = { ...data, sitePages: page ? pages.map((item) => item.id === page.id ? nextPage : item) : [nextPage, ...pages] };
    setError('');
    try { await save(next, 'Page saved.'); setPage(null); formElement.reset(); }
    catch (reason) { setError(reason.message); }
  }

  async function savePost(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const title = String(form.get('title') || '').trim();
    const slug = slugify(form.get('slug') || title);
    if (!title || !slug) return setError('Enter a post title and a valid URL slug.');
    if (posts.some((item) => item.slug === slug && item.id !== post?.id)) return setError('That post URL is already in use.');
    const nextPost = {
      id: post?.id || `post-${Date.now()}`,
      title,
      slug,
      excerpt: String(form.get('excerpt') || ''),
      body: String(form.get('body') || ''),
      imageUrl: String(form.get('imageUrl') || ''),
      status: String(form.get('status') || 'draft'),
      updatedAt: new Date().toISOString(),
    };
    const next = { ...data, posts: post ? posts.map((item) => item.id === post.id ? nextPost : item) : [nextPost, ...posts] };
    setError('');
    try { await save(next, 'Blog post saved.'); setPost(null); formElement.reset(); }
    catch (reason) { setError(reason.message); }
  }

  async function removePage(id) {
    if (!window.confirm('Delete this page?')) return;
    try { await save({ ...data, sitePages: pages.filter((item) => item.id !== id) }, 'Page deleted.'); }
    catch (reason) { setError(reason.message); }
  }

  async function removePost(id) {
    if (!window.confirm('Delete this blog post?')) return;
    try { await save({ ...data, posts: posts.filter((item) => item.id !== id) }, 'Blog post deleted.'); }
    catch (reason) { setError(reason.message); }
  }

  return <div className="cms-tools-stack">
    <section className="cms-card">
      <div className="cms-card-head"><div><h2>Pages</h2><p>Create themed landing, store, blog, about, team, and profile pages.</p></div><a className="cms-link" href="/portal.html?view=pages" target="_blank" rel="noreferrer">View public pages ↗</a></div>
      <form className="cms-tool-form" key={page?.id || 'new-page'} onSubmit={savePage}>
        <label className="cms-label">Page title<input name="title" defaultValue={page?.title || ''} required maxLength="180"/></label>
        <label className="cms-label">URL slug<input name="slug" defaultValue={page?.slug || ''} placeholder="generated-from-title"/></label>
        <label className="cms-label">Template<select name="template" defaultValue={page?.template || 'landing'}>{TEMPLATES.map((item)=><option key={item} value={item}>{item[0].toUpperCase()+item.slice(1)}</option>)}</select></label>
        <label className="cms-label">Visibility<select name="status" defaultValue={page?.status || 'draft'}><option value="draft">Draft</option><option value="published">Published</option></select></label>
        <label className="cms-label">Summary<input name="summary" defaultValue={page?.summary || ''} maxLength="500"/></label>
        <label className="cms-label">Image URL<input name="imageUrl" defaultValue={page?.imageUrl || ''} maxLength="1200" placeholder="Optional image URL"/></label>
        <label className="cms-label cms-tool-wide">Page content<textarea name="body" rows="5" defaultValue={page?.body || ''} maxLength="12000"/></label>
        <div className="cms-tool-wide cms-editor-actions"><span>Content is shown as plain text in the selected theme.</span><div><button className="cms-secondary" type="button" onClick={()=>setPage(null)}>Clear</button> <button className="cms-primary">{page?'Save page':'Create page'}</button></div></div>
      </form>
      {error&&<p className="cms-error" role="alert">{error}</p>}
      <div className="cms-tool-list">{pages.map((item)=><article key={item.id}><div><strong>{item.title}</strong><p>/{item.slug} · {item.template} · {item.status}</p></div><button className="cms-row-action" onClick={()=>setPage(item)}>Edit</button><button className="cms-row-action danger" onClick={()=>removePage(item.id)}>Delete</button></article>)}</div>
    </section>
    <section className="cms-card">
      <div className="cms-card-head"><div><h2>Blog</h2><p>Publish posts on the matching FARMCOX blog template.</p></div><a className="cms-link" href="/portal.html?view=blog" target="_blank" rel="noreferrer">View blog ↗</a></div>
      <form className="cms-tool-form" key={post?.id || 'new-post'} onSubmit={savePost}>
        <label className="cms-label">Post title<input name="title" defaultValue={post?.title || ''} required maxLength="180"/></label>
        <label className="cms-label">URL slug<input name="slug" defaultValue={post?.slug || ''} placeholder="generated-from-title"/></label>
        <label className="cms-label">Visibility<select name="status" defaultValue={post?.status || 'draft'}><option value="draft">Draft</option><option value="published">Published</option></select></label>
        <label className="cms-label">Featured image URL<input name="imageUrl" defaultValue={post?.imageUrl || ''} maxLength="1200"/></label>
        <label className="cms-label cms-tool-wide">Excerpt<input name="excerpt" defaultValue={post?.excerpt || ''} maxLength="500"/></label>
        <label className="cms-label cms-tool-wide">Post content<textarea name="body" rows="6" defaultValue={post?.body || ''} maxLength="20000"/></label>
        <div className="cms-tool-wide cms-editor-actions"><span>Unpublished posts are not shown publicly.</span><div><button className="cms-secondary" type="button" onClick={()=>setPost(null)}>Clear</button> <button className="cms-primary">{post?'Save post':'Create post'}</button></div></div>
      </form>
      <div className="cms-tool-list">{posts.map((item)=><article key={item.id}><div><strong>{item.title}</strong><p>/{item.slug} · {item.status}</p></div><button className="cms-row-action" onClick={()=>setPost(item)}>Edit</button><button className="cms-row-action danger" onClick={()=>removePost(item.id)}>Delete</button></article>)}</div>
    </section>
  </div>;
}

export function PeoplePanel({ data, session, setData, save }) {
  const [notice, setNotice] = useState('');
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const profiles = data.teamProfiles || [];

  async function reviewApplication(application, status, canViewPayments = false) {
    setLoading(true); setNotice('');
    try {
      const result = await request('/api/staff-applications', session, { id: application.id, status, canViewPayments });
      setData((current) => ({ ...current, staffApplications: result.applications, staff: result.staff }));
      setNotice(`Staff application ${status}.`);
    } catch (error) { setNotice(error.message); }
    finally { setLoading(false); }
  }

  async function setStaffAccess(member, changes) {
    setLoading(true); setNotice('');
    try {
      const result = await request('/api/staff-applications', session, { staffId: member.id, ...changes });
      setData((current) => ({ ...current, staff: result.staff }));
      setNotice('Staff permissions updated.');
    } catch (error) { setNotice(error.message); }
    finally { setLoading(false); }
  }

  async function saveProfile(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const name = String(form.get('name') || '').trim();
    const title = String(form.get('title') || '').trim();
    if (!name || !title) return setNotice('Enter the team member name and role.');
    const record = {
      id: profile?.id || `team-${Date.now()}`,
      name, title,
      bio: String(form.get('bio') || ''),
      imageUrl: String(form.get('imageUrl') || ''),
      published: form.get('published') === 'on',
    };
    const next = { ...data, teamProfiles: profile ? profiles.map((item)=>item.id===profile.id?record:item) : [record, ...profiles] };
    try { await save(next, 'Team profile saved.'); setProfile(null); setNotice('Team profile saved.'); formElement.reset(); }
    catch (error) { setNotice(error.message); }
  }

  return <div className="cms-tools-stack">
    <section className="cms-card">
      <div className="cms-card-head"><div><h2>Employee profiles</h2><p>Publish only approved staff information to the public team page.</p></div><a className="cms-link" href="/portal.html?view=team" target="_blank" rel="noreferrer">View team ↗</a></div>
      <form className="cms-tool-form" key={profile?.id || 'new-profile'} onSubmit={saveProfile}>
        <label className="cms-label">Name<input name="name" defaultValue={profile?.name || ''} required maxLength="120"/></label>
        <label className="cms-label">Role<input name="title" defaultValue={profile?.title || ''} required maxLength="120"/></label>
        <label className="cms-label">Photo URL<input name="imageUrl" defaultValue={profile?.imageUrl || ''} maxLength="1200"/></label>
        <label className="cms-label cms-tool-wide">Biography<textarea name="bio" rows="3" defaultValue={profile?.bio || ''} maxLength="2000"/></label>
        <label className="cms-label cms-tool-wide cms-check-label"><input type="checkbox" name="published" defaultChecked={profile?.published || false}/> Show this profile publicly</label>
        <div className="cms-tool-wide cms-editor-actions"><button className="cms-secondary" type="button" onClick={()=>setProfile(null)}>Clear</button><button className="cms-primary">{profile?'Save profile':'Add profile'}</button></div>
      </form>
      <div className="cms-tool-list">{profiles.map((item)=><article key={item.id}><div><strong>{item.name}</strong><p>{item.title} · {item.published?'Published':'Hidden'}</p></div><button className="cms-row-action" onClick={()=>setProfile(item)}>Edit</button><button className="cms-row-action danger" onClick={async()=>{try{await save({...data,teamProfiles:profiles.filter((profileItem)=>profileItem.id!==item.id)},'Team profile deleted.');}catch(error){setNotice(error.message);}}}>Delete</button></article>)}</div>
    </section>
    <section className="cms-card">
      <div className="cms-card-head"><div><h2>Employee access requests</h2><p>Approving an application grants store-management access. Payment visibility is optional.</p></div></div>
      {notice&&<p className="cms-notice" role="status">{notice}</p>}
      {(data.staffApplications||[]).length===0?<div className="cms-empty"><h3>No access requests</h3></div>:(data.staffApplications||[]).map((application)=><article className="cms-access-row" key={application.id}><div><strong>{application.name}</strong><p>{application.email} · {application.status}</p></div>{application.status==='pending'&&<><label><input type="checkbox" id={`pay-${application.id}`}/> Can view payments</label><button className="cms-primary" disabled={loading} onClick={(event)=>reviewApplication(application,'approved',event.currentTarget.parentElement.querySelector('input').checked)}>Approve</button><button className="cms-secondary" disabled={loading} onClick={()=>reviewApplication(application,'denied')}>Deny</button></>}</article>)}
      {(data.staff||[]).map((member)=><article className="cms-access-row" key={member.id}><div><strong>{member.name}</strong><p>{member.email} · {member.active?'Active':'Disabled'}</p></div><label><input type="checkbox" checked={member.canViewPayments} disabled={loading} onChange={(event)=>setStaffAccess(member,{canViewPayments:event.target.checked})}/> Can view payments</label><button className="cms-secondary" disabled={loading} onClick={()=>setStaffAccess(member,{active:!member.active})}>{member.active?'Disable access':'Enable access'}</button></article>)}
    </section>
  </div>;
}

export function OrdersPanel({ session }) {
  const [orders, setOrders] = useState([]);
  const [canViewPayments, setCanViewPayments] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function load() {
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/staff-store', { headers: { Authorization: `Bearer ${session.access_token}` }, cache: 'no-store' });
      if (!response.headers.get('content-type')?.includes('application/json')) {
        throw new Error('The store API is unavailable in this local Vite preview. Use the configured Vercel environment.');
      }
      const result = await response.json().catch(()=>({}));
      if (!response.ok) throw new Error(result.error || 'Could not load orders.');
      setOrders(result.orders || []); setCanViewPayments(result.canViewPayments);
    } catch (reason) { setError(reason.message); }
    finally { setBusy(false); }
  }
  async function updateStatus(order, fulfillmentStatus) {
    setError('');
    try {
      const result = await request('/api/staff-store', session, { reference: order.reference, fulfillmentStatus });
      setOrders((current)=>current.map((item)=>item.reference===order.reference?result.order:item));
    } catch (reason) { setError(reason.message); }
  }
  useEffect(()=>{load();},[]);
  return <section className="cms-card">
    <div className="cms-card-head"><div><h2>Orders</h2><p>Payment fields are shown only to staff with explicit payment-view permission.</p></div><button className="cms-secondary" onClick={load} disabled={busy}>{busy?'Loading…':'Refresh'}</button></div>
    {error&&<p className="cms-error" role="alert">{error}</p>}
    {orders.length===0?<div className="cms-empty"><h3>No orders loaded</h3><p>Orders appear after customers check out from the online store.</p></div>:<div className="cms-order-list">{orders.map((order)=><article key={order.reference}><div className="cms-order-head"><strong>{order.reference}</strong><span>{new Date(order.createdAt).toLocaleString()}</span></div><p>{order.customerName} · {order.customerEmail} · {order.customerPhone}</p><p>{order.deliveryAddress}</p><p>{order.items.map((item)=>`${item.name} × ${item.quantity}`).join(', ')}</p><div className="cms-order-controls"><strong>NGN {order.totalNgn.toLocaleString()}</strong><span>Payment: {canViewPayments?order.paymentStatus:'Restricted'}</span><label>Fulfilment<select value={order.fulfillmentStatus} onChange={(event)=>updateStatus(order,event.target.value)}>{['new','processing','shipped','complete','cancelled'].map((status)=><option key={status} value={status}>{status}</option>)}</select></label></div></article>)}</div>}
  </section>;
}
