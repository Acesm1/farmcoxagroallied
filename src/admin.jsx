import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './admin-dashboard.css';
import { ADMIN_EMAIL, clearSession, establishAdminSession, getAdminSession, signInWithPassword, signOut } from './supabase-auth.js';

const sections = [
  { id: 'dashboard', label: 'Dashboard', icon: '⌂' },
  { id: 'pages', label: 'Pages & design', icon: '▤' },
  { id: 'products', label: 'Products', icon: '▦' },
  { id: 'media', label: 'Media library', icon: '▧' },
  { id: 'inbox', label: 'Customer enquiries', icon: '✉' },
  { id: 'settings', label: 'Site settings', icon: '⚙' },
];

function AuthScreen({ onSignedIn }) {
  const [email, setEmail] = useState(ADMIN_EMAIL);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      if (!ADMIN_EMAIL) throw new Error('ADMIN_EMAIL is not set in the Vercel Production environment.');
      if (email.trim().toLowerCase() !== ADMIN_EMAIL) throw new Error('Use the configured administrator email.');
      const session = await establishAdminSession(await signInWithPassword(email.trim(), password));
      onSignedIn(session);
    } catch (reason) { setError(reason.message || 'Sign-in failed. Check your Supabase email and password.'); }
    finally { setBusy(false); }
  }
  return <main className="cms-login"><form className="cms-login-card" onSubmit={submit}><div className="cms-brand-mark">F<span>.</span></div><p className="cms-eyebrow">FARMCOX ADMIN</p><h1>Welcome back</h1><p>Sign in to manage your website and customer enquiries.</p><label>Email address<input type="email" autoComplete="username" value={email} onChange={(e)=>setEmail(e.target.value)} required /></label><label>Password<input type="password" autoComplete="current-password" value={password} onChange={(e)=>setPassword(e.target.value)} required /></label>{error&&<p className="cms-error" role="alert">{error}</p>}<button className="cms-primary cms-full" disabled={busy}>{busy?'Signing in…':'Sign in'}</button><a href="/">Back to website</a></form></main>;
}

function IconText({ children }) { return <span className="cms-nav-icon" aria-hidden="true">{children}</span>; }

function App() {
  const [session, setSession] = useState(null);
  const [section, setSection] = useState('dashboard');
  const [navOpen, setNavOpen] = useState(false);
  const [data, setData] = useState(null);
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [productEdit, setProductEdit] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [search, setSearch] = useState('');

  async function api(path, options = {}) {
    const response = await fetch(path, { ...options, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}`, ...(options.headers || {}) }, cache: 'no-store' });
    const result = await response.json().catch(()=>({}));
    if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`);
    return result;
  }
  async function loadData(activeSession = session) {
    if (!activeSession) return;
    setBusy(true);
    try {
      const response = await fetch('/api/admin-data', { headers: { Authorization: `Bearer ${activeSession.access_token}` }, cache: 'no-store' });
      const result = await response.json().catch(()=>({}));
      if (!response.ok) throw new Error(result.error || 'Could not load website settings.');
      setData(result.data);
    } catch (error) { setNotice(error.message); }
    finally { setBusy(false); }
  }
  async function loadMessages(activeSession = session) {
    if (!activeSession) return;
    try {
      const response = await fetch('/api/enquiries', { headers: { Authorization: `Bearer ${activeSession.access_token}` }, cache: 'no-store' });
      const result = await response.json().catch(()=>({}));
      if (!response.ok) throw new Error(result.error || 'Could not load enquiries.');
      setMessages(result.messages || []);
    } catch (error) { setNotice(error.message); }
  }
  useEffect(() => {
    let live = true;
    getAdminSession().then((current) => { if (!live || !current) return; setSession(current); loadData(current); loadMessages(current); }).catch((error)=>{ if(live) setNotice(error.message); });
    return () => { live = false; };
  }, []);
  function updateField(key, value) { setData((current)=>({...current, [key]:value})); }
  async function saveData() {
    setBusy(true); setNotice('');
    try { const result = await api('/api/admin-data', { method:'PUT', body:JSON.stringify({data}) }); setData(result.data); setNotice('Saved to your site workspace.'); }
    catch (error) { setNotice(error.message); }
    finally { setBusy(false); }
  }
  async function saveProduct(event) {
    event.preventDefault(); const form = new FormData(event.currentTarget);
    const product = { id: productEdit?.id || `p-${Date.now()}`, name:String(form.get('name')||'').trim(), category:String(form.get('category')||'').trim(), number:String(form.get('number')||'').trim(), status:String(form.get('status')||'Pending') };
    const products = productEdit ? data.products.map((item)=>item.id===product.id?product:item) : [product,...data.products];
    setData({...data,products}); setProductEdit(null); setNotice('Product updated. Save changes to sync it to your workspace.');
  }
  function deleteProduct(id) { if(!window.confirm('Delete this product from the site workspace?')) return; setData({...data,products:data.products.filter((item)=>item.id!==id)}); }
  async function logout() { await signOut(); clearSession(); setSession(null); setData(null); }
  function go(id) { setSection(id); setNavOpen(false); setNotice(''); if(id==='inbox') loadMessages(); }

  if (!session) return <AuthScreen onSignedIn={(value)=>{setSession(value);loadData(value);loadMessages(value);}} />;
  if (!data) return <div className="cms-loading">{notice || 'Loading your workspace…'}</div>;

  const unread = messages.length;
  const title = sections.find((item)=>item.id===section)?.label || 'Dashboard';
  const filteredProducts = data.products.filter((item)=>`${item.name} ${item.category} ${item.number}`.toLowerCase().includes(search.toLowerCase()));
  return <div className="cms-shell">
    {navOpen&&<button className="cms-scrim" aria-label="Close menu" onClick={()=>setNavOpen(false)} />}
    <aside className={`cms-sidebar${navOpen?' is-open':''}`}>
      <a className="cms-brand" href="/"><span className="cms-brand-mark">F<span>.</span></span><span>FARMCOX<small>WEBSITE ADMIN</small></span></a>
      <div className="cms-workspace-label">WORKSPACE</div>
      <nav className="cms-nav">{sections.map((item)=><button key={item.id} className={section===item.id?'active':''} onClick={()=>go(item.id)}><IconText>{item.icon}</IconText>{item.label}{item.id==='inbox'&&unread>0&&<b className="cms-count">{unread}</b>}</button>)}</nav>
      <div className="cms-sidebar-footer"><div className="cms-profile"><span className="cms-avatar">{(session.user.email||'A')[0].toUpperCase()}</span><span><strong>{session.user.email}</strong><small>Administrator</small></span></div><button className="cms-logout" onClick={logout}>Sign out</button></div>
    </aside>
    <main className="cms-main">
      <header className="cms-topbar"><button className="cms-menu-button" aria-label="Open navigation" onClick={()=>setNavOpen(!navOpen)}>☰</button><div className="cms-crumb">FARMCOX <span>/</span> {title}</div><div className="cms-top-actions"><a href="/" target="_blank" rel="noreferrer">View website ↗</a><button onClick={saveData} disabled={busy}>{busy?'Saving…':'Save changes'}</button></div></header>
      <div className="cms-content"><div className="cms-heading"><div><p className="cms-eyebrow">FARMCOX AGRO-ALLIED LTD</p><h1>{section==='dashboard'?'Good morning':title}</h1><p>{section==='dashboard'?'Manage your pages, catalogue and visitor enquiries from one workspace.':section==='pages'?'Edit page copy and choose a site accent colour.':section==='products'?'Maintain your product catalogue.':section==='media'?'Organize image links used by your team.':section==='inbox'?'Review customer enquiries from the live contact form.':'Update company contact details.'}</p></div>{section==='products'&&<button className="cms-primary" onClick={()=>setProductEdit({})}>＋ Add product</button>}</div>
        {notice&&<div className="cms-notice" role="status">{notice}</div>}
        {section==='dashboard'&&<>
          <section className="cms-welcome"><div><span className="cms-welcome-kicker">YOUR SITE AT A GLANCE</span><h2>Make your next update.</h2><p>Keep your company information and catalogue current. Changes you save are stored with your site workspace.</p><button className="cms-light-button" onClick={()=>go('pages')}>Open page editor →</button></div><div className="cms-welcome-art">F<span>.</span></div></section>
          <div className="cms-stats"><article><span>◫</span><small>Product listings</small><strong>{data.products.length}</strong><button onClick={()=>go('products')}>Manage products →</button></article><article><span>✉</span><small>Customer enquiries</small><strong>{messages.length}</strong><button onClick={()=>go('inbox')}>Open inbox →</button></article><article><span>▤</span><small>Editable page fields</small><strong>{Object.keys(data.pages).length}</strong><button onClick={()=>go('pages')}>Edit pages →</button></article></div>
          <div className="cms-grid"><section className="cms-card"><div className="cms-card-head"><div><h2>Quick design</h2><p>Update your homepage introduction and brand colour.</p></div></div><label className="cms-label">Homepage headline<input value={data.pages.headline} onChange={(e)=>updateField('pages',{...data.pages,headline:e.target.value})}/></label><label className="cms-label">Brand accent<input className="cms-color" type="color" value={data.theme} onChange={(e)=>updateField('theme',e.target.value)}/></label><button className="cms-primary" onClick={saveData} disabled={busy}>Save workspace changes</button></section><section className="cms-card"><div className="cms-card-head"><div><h2>Admin account</h2><p>Signed in securely with Supabase.</p></div></div><div className="cms-account"><span className="cms-avatar large">{session.user.email[0].toUpperCase()}</span><div><strong>{session.user.email}</strong><small>Administrator · Supabase Auth</small></div></div><a className="cms-link" href="/inbox.html">Open customer enquiries ↗</a></section></div>
        </>}
        {section==='pages'&&<section className="cms-card"><div className="cms-card-head"><div><h2>Pages & design</h2><p>Simple site editor—update the page text and theme, then save your workspace.</p></div><button className="cms-secondary" onClick={()=>setPreviewOpen(true)}>Preview draft</button></div><div className="cms-editor-grid"><label className="cms-label">Homepage headline<input value={data.pages.headline} onChange={(e)=>updateField('pages',{...data.pages,headline:e.target.value})}/></label><label className="cms-label">Homepage introduction<textarea rows="4" value={data.pages.intro} onChange={(e)=>updateField('pages',{...data.pages,intro:e.target.value})}/></label><label className="cms-label">About FARMCOX<textarea rows="4" value={data.pages.about} onChange={(e)=>updateField('pages',{...data.pages,about:e.target.value})}/></label><label className="cms-label">Product range introduction<textarea rows="3" value={data.pages.productsIntro} onChange={(e)=>updateField('pages',{...data.pages,productsIntro:e.target.value})}/></label><label className="cms-label">Brand accent colour<input className="cms-color" type="color" value={data.theme} onChange={(e)=>updateField('theme',e.target.value)}/></label></div><div className="cms-editor-actions"><span>Changes are saved to the shared site workspace when you click Save.</span><button className="cms-primary" onClick={saveData} disabled={busy}>Save page settings</button></div><p className="cms-help">Note: these editor settings are stored in the workspace. The public website must be connected to these settings before edits can appear live.</p></section>}
        {section==='products'&&<section className="cms-card"><div className="cms-toolbar"><input aria-label="Search products" placeholder="Search products…" value={search} onChange={(e)=>setSearch(e.target.value)}/><span>{filteredProducts.length} products</span></div><div className="cms-table-wrap"><table className="cms-table"><thead><tr><th>Product</th><th>Category</th><th>NAFDAC number</th><th>Status</th><th></th></tr></thead><tbody>{filteredProducts.map((item)=><tr key={item.id}><td><strong>{item.name}</strong></td><td>{item.category}</td><td>{item.number||'—'}</td><td><span className="cms-status">{item.status}</span></td><td><button className="cms-row-action" onClick={()=>setProductEdit(item)}>Edit</button><button className="cms-row-action danger" onClick={()=>deleteProduct(item.id)}>Delete</button></td></tr>)}</tbody></table></div><div className="cms-editor-actions"><span>Product edits are drafts until saved.</span><button className="cms-primary" onClick={saveData} disabled={busy}>Save products</button></div></section>}
        {section==='media'&&<section className="cms-card"><div className="cms-card-head"><div><h2>Media library</h2><p>Add image URLs and accessible descriptions for your design team.</p></div><button className="cms-secondary" onClick={()=>updateField('media',[...data.media,{id:`media-${Date.now()}`,title:'New image',url:'',alt:''}])}>＋ Add media link</button></div><div className="cms-media-grid">{data.media.map((item,index)=><article className="cms-media-item" key={item.id}><div className="cms-media-preview">{item.url?<img src={item.url} alt={item.alt||item.title}/>:<span>Image URL preview</span>}</div><label className="cms-label">Title<input value={item.title} onChange={(e)=>updateField('media',data.media.map((x,i)=>i===index?{...x,title:e.target.value}:x))}/></label><label className="cms-label">Image URL<input type="url" placeholder="https://…" value={item.url} onChange={(e)=>updateField('media',data.media.map((x,i)=>i===index?{...x,url:e.target.value}:x))}/></label><label className="cms-label">Alt text<input value={item.alt} onChange={(e)=>updateField('media',data.media.map((x,i)=>i===index?{...x,alt:e.target.value}:x))}/></label><button className="cms-row-action danger" onClick={()=>updateField('media',data.media.filter((x)=>x.id!==item.id))}>Remove</button></article>)}</div><div className="cms-editor-actions"><span>Media links are stored with your workspace.</span><button className="cms-primary" onClick={saveData} disabled={busy}>Save media</button></div></section>}
        {section==='settings'&&<section className="cms-card"><div className="cms-card-head"><div><h2>Site settings</h2><p>Company details used by the admin workspace.</p></div></div><div className="cms-editor-grid"><label className="cms-label">Company name<input value={data.settings.company} onChange={(e)=>updateField('settings',{...data.settings,company:e.target.value})}/></label><label className="cms-label">Contact email<input type="email" value={data.settings.email} onChange={(e)=>updateField('settings',{...data.settings,email:e.target.value})}/></label><label className="cms-label">Telephone<input value={data.settings.phone} onChange={(e)=>updateField('settings',{...data.settings,phone:e.target.value})}/></label><label className="cms-label">Admin email<input value={session.user.email} readOnly/></label></div><div className="cms-editor-actions"><span>These settings are private to the admin workspace.</span><button className="cms-primary" onClick={saveData} disabled={busy}>Save settings</button></div></section>}
        {section==='inbox'&&<section className="cms-card"><div className="cms-card-head"><div><h2>Customer enquiries</h2><p>Latest messages from the public enquiry form.</p></div><button className="cms-secondary" onClick={loadMessages}>Refresh inbox</button></div>{messages.length===0?<div className="cms-empty"><span>✉</span><h3>No live enquiries loaded</h3><p>Submit a test enquiry on your public site, then refresh.</p></div>:<div className="cms-inbox-list">{messages.map((message)=><article key={message.id}><div className="cms-inbox-meta"><strong>{message.name}</strong><a href={`mailto:${message.email}`}>{message.email}</a><span>{new Date(message.date).toLocaleString()}</span></div><span className="cms-status">{message.type}</span><p>{message.message}</p><a className="cms-link" href={`mailto:${message.email}?subject=${encodeURIComponent(`Re: ${message.type}`)}`}>Reply by email →</a></article>)}</div>}</section>}
      </div>
    </main>
    {previewOpen&&<div className="cms-modal-backdrop" onClick={()=>setPreviewOpen(false)}><section className="cms-preview-modal" role="dialog" aria-modal="true" aria-label="Page draft preview" onClick={(e)=>e.stopPropagation()}><button className="cms-modal-close" onClick={()=>setPreviewOpen(false)}>Close</button><p className="cms-eyebrow">PAGE DRAFT PREVIEW</p><h2 style={{color:data.theme}}>{data.pages.headline}</h2><p>{data.pages.intro}</p><p>{data.pages.about}</p><p>{data.pages.productsIntro}</p></section></div>}
  </div>;
}

createRoot(document.getElementById('admin-root')).render(<App/>);
