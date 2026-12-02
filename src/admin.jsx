import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './admin-dashboard.css';
import './admin-enhancements.css';
import { ADMIN_EMAIL, clearSession, establishAdminSession, getAdminSession, signInWithPassword, signOut } from './supabase-auth.js';
import { BRAND_LOGO } from './brand.js';
import { ContentPanel, OrdersPanel, PeoplePanel } from './admin-tools.jsx';

const NAV = [
  ['dashboard', 'Dashboard', '⌂'], ['pages', 'Pages & design', '▤'],
  ['content', 'Pages & blog', '▤'], ['products', 'Products & store', '▦'],
  ['people', 'Team & staff', '♙'], ['orders', 'Orders', '▤'],
  ['media', 'Media library', '▧'], ['inbox', 'Customer enquiries', '✉'],
  ['settings', 'Site settings', '⚙'],
];
const DEFAULT_DATA = {
  pages: {
    headline: 'Animal health. Dependable support.',
    intro: 'Practical veterinary pharmaceutical and animal-health products for poultry and livestock production across Nigeria.',
    about: 'FARMCOX AGRO-ALLIED LTD is committed to making practical animal-health products accessible to the livestock sector.',
    productsIntro: 'Explore the FARMCOX range for nutritional support, anticoccidiosis, antibacterial care and respiratory or growth support.',
  },
  theme: '#19804b',
  sitePages: [], posts: [], teamProfiles: [], staffApplications: [], staff: [], orders: [],
  products: [], media: [],
  settings: { company: 'FARMCOX AGRO-ALLIED LTD', email: 'rokahaco@gmail.com', phone: '08069684794' },
};

function Login({ onLogin }) {
  const [email, setEmail] = useState(ADMIN_EMAIL);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      if (!ADMIN_EMAIL) throw new Error('ADMIN_EMAIL is missing from Vercel Production settings.');
      if (email.trim().toLowerCase() !== ADMIN_EMAIL) throw new Error('Use the configured administrator email.');
      onLogin(await establishAdminSession(await signInWithPassword(email.trim(), password)));
    } catch (reason) { setError(reason.message || 'Could not sign in. Check your email and password.'); }
    finally { setBusy(false); }
  }
  return <main className="cms-login"><form className="cms-login-card" onSubmit={submit}><img className="cms-login-logo" src={BRAND_LOGO} alt="FARMCOX Agro-Allied Ltd"/><p className="cms-eyebrow">WEBSITE ADMIN</p><h1>Welcome back</h1><p>Sign in to manage your website and customer enquiries.</p><label>Email address<input type="email" autoComplete="username" value={email} onChange={(e)=>setEmail(e.target.value)} required/></label><label>Password<input type="password" autoComplete="current-password" value={password} onChange={(e)=>setPassword(e.target.value)} required/></label>{error&&<p className="cms-error" role="alert">{error}</p>}<button className="cms-primary cms-full" disabled={busy}>{busy?'Signing in…':'Sign in'}</button><a href="/">Back to website</a></form></main>;
}

async function uploadImage(file, token) {
  if (!file) return '';
  if (!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type)) throw new Error('Choose a JPG, PNG, WebP or GIF image.');
  if (file.size > 2 * 1024 * 1024) throw new Error('Choose an image smaller than 2 MB.');
  const base64 = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.readAsDataURL(file);
  });
  const response = await fetch('/api/admin-media', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ filename: file.name, contentType: file.type, base64 }),
  });
  const result = await response.json().catch(()=>({}));
  if (!response.ok) throw new Error(result.error || 'Image upload failed.');
  return result.url;
}

function ProductDialog({ product, token, onClose, onSave }) {
  const [form, setForm] = useState({ name: product?.name || '', category: product?.category || '', number: product?.number || '', status: product?.status || 'Pending', imageUrl: product?.imageUrl || '', priceNgn: product?.priceNgn || 0, stock: product?.stock ?? '', published: product?.published !== false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef(null);
  async function chooseImage(event) {
    const file = event.target.files?.[0]; if (!file) return;
    setBusy(true); setError('');
    try { const imageUrl = await uploadImage(file, token); setForm((current)=>({...current,imageUrl})); }
    catch (reason) { setError(reason.message); }
    finally { setBusy(false); event.target.value = ''; }
  }
  function submit(event) {
    event.preventDefault();
    if (!form.name.trim() || !form.category.trim()) { setError('Enter the product name and category.'); return; }
    onSave({ ...form, priceNgn: Number(form.priceNgn) || 0, stock: form.stock === '' ? null : Number(form.stock), id: product?.id || `p-${Date.now()}` });
  }
  return <div className="cms-modal-backdrop" onClick={onClose}><section className="cms-product-dialog" role="dialog" aria-modal="true" aria-labelledby="product-dialog-title" onClick={(e)=>e.stopPropagation()}><div className="cms-card-head"><div><p className="cms-eyebrow">PRODUCT CATALOGUE</p><h2 id="product-dialog-title">{product?.id?'Edit product':'Add product'}</h2><p>Add product details, pricing, availability and an optional photo.</p></div><button className="cms-icon-close" type="button" onClick={onClose} aria-label="Close">×</button></div><form onSubmit={submit}><div className="cms-product-form-grid"><label className="cms-label">Product name<input value={form.name} onChange={(e)=>setForm({...form,name:e.target.value})} required maxLength="180" placeholder="FARMCOX product name"/></label><label className="cms-label">Category<input value={form.category} onChange={(e)=>setForm({...form,category:e.target.value})} required maxLength="120" placeholder="e.g. Vitamin supplement"/></label><label className="cms-label">NAFDAC number<input value={form.number} onChange={(e)=>setForm({...form,number:e.target.value})} maxLength="80" placeholder="Leave blank if pending"/></label><label className="cms-label">Regulatory status<select value={form.status} onChange={(e)=>setForm({...form,status:e.target.value})}><option>Pending</option><option>Registered</option></select></label><label className="cms-label">Store price (NGN)<input type="number" min="0" step="1" value={form.priceNgn} onChange={(e)=>setForm({...form,priceNgn:e.target.value})}/></label><label className="cms-label">Stock quantity<input type="number" min="0" step="1" value={form.stock} onChange={(e)=>setForm({...form,stock:e.target.value})} placeholder="Blank means unlimited"/></label><label className="cms-label cms-check-label"><input type="checkbox" checked={form.published} onChange={(e)=>setForm({...form,published:e.target.checked})}/> Publish in online store</label></div><div className="cms-product-image-row"><div className="cms-product-thumb">{form.imageUrl?<img src={form.imageUrl} alt="Product preview"/>:<span>Product image preview</span>}</div><div><strong>Product image</strong><p>JPG, PNG, WebP or GIF · max 2 MB</p><input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={chooseImage}/><button className="cms-secondary" type="button" onClick={()=>fileRef.current?.click()} disabled={busy}>{busy?'Uploading…':form.imageUrl?'Replace image':'Upload image'}</button>{form.imageUrl&&<button className="cms-row-action danger" type="button" onClick={()=>setForm({...form,imageUrl:''})}>Remove image</button>}</div></div>{error&&<p className="cms-error" role="alert">{error}</p>}<div className="cms-editor-actions"><button className="cms-secondary" type="button" onClick={onClose}>Cancel</button><button className="cms-primary" type="submit" disabled={busy}>{busy?'Please wait…':product?.id?'Save product':'Add product'}</button></div></form></section></div>;
}

function App() {
  const [session,setSession]=useState(null), [section,setSection]=useState('dashboard'), [navOpen,setNavOpen]=useState(false);
  const [data,setData]=useState(null), [messages,setMessages]=useState([]), [busy,setBusy]=useState(false), [notice,setNotice]=useState('');
  const [productEdit,setProductEdit]=useState(null), [search,setSearch]=useState(''), [previewOpen,setPreviewOpen]=useState(false);
  const [uploadingMedia,setUploadingMedia]=useState(false); const mediaFileRef=useRef(null);

  async function request(path,options={}) {
    const response=await fetch(path,{...options,headers:{'Content-Type':'application/json',Authorization:`Bearer ${session.access_token}`,...(options.headers||{})},cache:'no-store'});
    if(!response.headers.get('content-type')?.includes('application/json'))throw new Error('The admin API is unavailable in this local Vite preview. Use the configured Vercel environment.');
    const result=await response.json().catch(()=>({})); if(!response.ok)throw new Error(result.error||`Request failed (${response.status}).`); return result;
  }
  async function loadData(active=session) {
    if(!active)return;setBusy(true);
    try{const response=await fetch('/api/admin-data',{headers:{Authorization:`Bearer ${active.access_token}`},cache:'no-store'});if(!response.headers.get('content-type')?.includes('application/json'))throw new Error('The admin API is unavailable in this local Vite preview. Use the configured Vercel environment.');const result=await response.json().catch(()=>({}));if(!response.ok)throw new Error(result.error||'Could not load workspace.');setData({...DEFAULT_DATA,...result.data,pages:{...DEFAULT_DATA.pages,...result.data.pages},settings:{...DEFAULT_DATA.settings,...result.data.settings},sitePages:result.data.sitePages||[],posts:result.data.posts||[],teamProfiles:result.data.teamProfiles||[],staffApplications:result.data.staffApplications||[],staff:result.data.staff||[],orders:result.data.orders||[],products:result.data.products||[],media:result.data.media||[]});}
    catch(error){setNotice(error.message);}finally{setBusy(false);}
  }
  async function loadMessages(active=session) {
    if(!active)return;try{const response=await fetch('/api/enquiries',{headers:{Authorization:`Bearer ${active.access_token}`},cache:'no-store'});if(!response.headers.get('content-type')?.includes('application/json'))throw new Error('The enquiries API is unavailable in this local Vite preview. Use the configured Vercel environment.');const result=await response.json().catch(()=>({}));if(!response.ok)throw new Error(result.error||'Could not load enquiries.');setMessages(result.messages||[]);}catch(error){setNotice(error.message);}
  }
  useEffect(()=>{let mounted=true;getAdminSession().then((current)=>{if(!mounted||!current)return;setSession(current);loadData(current);loadMessages(current);}).catch((error)=>{if(mounted)setNotice(error.message);});return()=>{mounted=false;};},[]);
  function update(key,value){setData((current)=>({...current,[key]:value}));}
  async function save(nextData=data, success='Changes saved to the admin workspace.') {
    setBusy(true);setNotice('');try{const result=await request('/api/admin-data',{method:'PUT',body:JSON.stringify({data:nextData})});setData(result.data);setNotice(success);}catch(error){setNotice(error.message);throw error;}finally{setBusy(false);}
  }
  async function saveProduct(product) {
    const products=productEdit?.id?data.products.map((item)=>item.id===product.id?product:item):[product,...data.products];
    const next={...data,products};setData(next);setProductEdit(null);
    try{await save(next,'Product saved successfully.');}catch{setProductEdit(product);}
  }
  async function deleteProduct(id) {if(!window.confirm('Delete this product?'))return;await save({...data,products:data.products.filter((item)=>item.id!==id)},'Product deleted.');}
  async function addMediaFile(event) {
    const file=event.target.files?.[0];if(!file)return;setUploadingMedia(true);setNotice('');
    try{const url=await uploadImage(file,session.access_token);const next={...data,media:[{id:`media-${Date.now()}`,title:file.name.replace(/\.[^.]+$/,''),url,alt:''},...data.media]};await save(next,'Image uploaded to the media library.');}
    catch(error){setNotice(error.message);}finally{setUploadingMedia(false);event.target.value='';}
  }
  async function logout(){await signOut();clearSession();setSession(null);setData(null);}
  function go(id){setSection(id);setNavOpen(false);setNotice('');if(id==='inbox')loadMessages();}

  if(!session)return <Login onLogin={(value)=>{setSession(value);loadData(value);loadMessages(value);}}/>;
  if(!data)return <div className="cms-loading">{notice||'Loading your workspace…'}</div>;
  const title=NAV.find(([id])=>id===section)?.[1]||'Dashboard';
  const filtered=data.products.filter((item)=>`${item.name} ${item.category} ${item.number}`.toLowerCase().includes(search.toLowerCase()));
  return <div className="cms-shell">{navOpen&&<button className="cms-scrim" aria-label="Close navigation" onClick={()=>setNavOpen(false)}/>}<aside className={`cms-sidebar${navOpen?' is-open':''}`}><a className="cms-brand" href="/"><img className="cms-sidebar-logo" src={BRAND_LOGO} alt="FARMCOX Agro-Allied Ltd"/><span>WEBSITE ADMIN</span></a><div className="cms-workspace-label">WORKSPACE</div><nav className="cms-nav">{NAV.map(([id,label,icon])=><button key={id} className={section===id?'active':''} onClick={()=>go(id)}><span className="cms-nav-icon" aria-hidden="true">{icon}</span>{label}{id==='inbox'&&messages.length>0&&<b className="cms-count">{messages.length}</b>}</button>)}</nav><div className="cms-sidebar-footer"><div className="cms-profile"><span className="cms-avatar">{(session.user.email||'A')[0].toUpperCase()}</span><span><strong>{session.user.email}</strong><small>Administrator</small></span></div><button className="cms-logout" onClick={logout}>Sign out</button></div></aside>
    <main className="cms-main"><header className="cms-topbar"><button className="cms-menu-button" aria-label="Open navigation" onClick={()=>setNavOpen(!navOpen)}>☰</button><div className="cms-crumb">FARMCOX <span>/</span> {title}</div><div className="cms-top-actions"><a href="/" target="_blank" rel="noreferrer">View website ↗</a><button onClick={()=>save()} disabled={busy}>{busy?'Saving…':'Save changes'}</button></div></header><div className="cms-content"><div className="cms-heading"><div><p className="cms-eyebrow">FARMCOX AGRO-ALLIED LTD</p><h1>{section==='dashboard'?'Good morning':title}</h1><p>{section==='dashboard'?'Manage your pages, catalogue and visitor enquiries.':title}</p></div>{section==='products'&&<button className="cms-primary" onClick={()=>setProductEdit({})}>＋ Add product</button>}</div>{notice&&<div className="cms-notice" role="status">{notice}</div>}
      {section==='dashboard'&&<><section className="cms-welcome"><div><span className="cms-welcome-kicker">YOUR SITE AT A GLANCE</span><h2>Make your next update.</h2><p>Manage themed pages, the online store, team access, and customer messages.</p><button className="cms-light-button" onClick={()=>go('content')}>Create a page →</button></div><div className="cms-welcome-art">F<span>.</span></div></section><div className="cms-stats"><article><span>◫</span><small>Product listings</small><strong>{data.products.length}</strong><button onClick={()=>go('products')}>Manage products →</button></article><article><span>✉</span><small>Customer enquiries</small><strong>{messages.length}</strong><button onClick={()=>go('inbox')}>Open inbox →</button></article><article><span>▧</span><small>Media library</small><strong>{data.media.length}</strong><button onClick={()=>go('media')}>Manage images →</button></article><article><span>▤</span><small>Pages & posts</small><strong>{data.sitePages.length+data.posts.length}</strong><button onClick={()=>go('content')}>Manage content →</button></article><article><span>♙</span><small>Staff requests</small><strong>{data.staffApplications.filter((item)=>item.status==='pending').length}</strong><button onClick={()=>go('people')}>Review staff →</button></article><article><span>▣</span><small>Store orders</small><strong>{data.orders.length}</strong><button onClick={()=>go('orders')}>Manage orders →</button></article></div></>}
      {section==='pages'&&<section className="cms-card"><div className="cms-card-head"><div><h2>Homepage & design</h2><p>Edit homepage copy and the site accent colour.</p></div><button className="cms-secondary" onClick={()=>setPreviewOpen(true)}>Preview draft</button></div><div className="cms-editor-grid"><label className="cms-label">Homepage headline<input value={data.pages.headline} onChange={(e)=>update('pages',{...data.pages,headline:e.target.value})}/></label><label className="cms-label">Homepage introduction<textarea rows="4" value={data.pages.intro} onChange={(e)=>update('pages',{...data.pages,intro:e.target.value})}/></label><label className="cms-label">About FARMCOX<textarea rows="4" value={data.pages.about} onChange={(e)=>update('pages',{...data.pages,about:e.target.value})}/></label><label className="cms-label">Product range introduction<textarea rows="3" value={data.pages.productsIntro} onChange={(e)=>update('pages',{...data.pages,productsIntro:e.target.value})}/></label><label className="cms-label">Brand accent colour<input className="cms-color" type="color" value={data.theme} onChange={(e)=>update('theme',e.target.value)}/></label></div><div className="cms-editor-actions"><span>Save updates to your admin workspace.</span><button className="cms-primary" onClick={()=>save()}>Save page settings</button></div></section>}
      {section==='content'&&<ContentPanel data={data} save={save}/>}
      {section==='people'&&<PeoplePanel data={data} session={session} setData={setData} save={save}/>}
      {section==='orders'&&<OrdersPanel session={session}/>}
      {section==='products'&&<section className="cms-card"><div className="cms-toolbar"><input aria-label="Search products" placeholder="Search products…" value={search} onChange={(e)=>setSearch(e.target.value)}/><span>{filtered.length} products</span></div><div className="cms-table-wrap"><table className="cms-table"><thead><tr><th>Photo</th><th>Product</th><th>Category</th><th>NAFDAC number</th><th>Status</th><th>Price (NGN)</th><th>Stock</th><th>Actions</th></tr></thead><tbody>{filtered.map((item)=><tr key={item.id}><td>{item.imageUrl?<img className="cms-product-list-image" src={item.imageUrl} alt=""/>:<span className="cms-no-image">No photo</span>}</td><td><strong>{item.name}</strong></td><td>{item.category}</td><td>{item.number||'—'}</td><td><span className="cms-status">{item.published===false?'Hidden':item.status}</span></td><td>{item.priceNgn?item.priceNgn.toLocaleString():'—'}</td><td>{item.stock??'Unlimited'}</td><td><button className="cms-row-action" onClick={()=>setProductEdit(item)}>Edit</button><button className="cms-row-action danger" onClick={()=>deleteProduct(item.id)}>Delete</button></td></tr>)}</tbody></table>{filtered.length===0&&<div className="cms-empty"><h3>No products found</h3><p>Use “Add product” to add your first catalogue item.</p></div>}</div><div className="cms-editor-actions"><span>Set price and stock to list products in the online store.</span><button className="cms-primary" onClick={()=>save()} disabled={busy}>Save products</button></div></section>}
      {section==='media'&&<section className="cms-card"><div className="cms-card-head"><div><h2>Media library</h2><p>Upload an image, preview it, and add accessible alt text.</p></div><><input ref={mediaFileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={addMediaFile}/><button className="cms-primary" onClick={()=>mediaFileRef.current?.click()} disabled={uploadingMedia}>{uploadingMedia?'Uploading…':'＋ Upload image'}</button></></div><p className="cms-help">JPG, PNG, WebP or GIF · maximum 2 MB per image. Images are stored in Supabase Storage.</p><div className="cms-media-grid">{data.media.map((item,index)=><article className="cms-media-item" key={item.id}><div className="cms-media-preview">{item.url?<img src={item.url} alt={item.alt||item.title}/>:<span>Image preview</span>}</div><label className="cms-label">Title<input value={item.title} onChange={(e)=>update('media',data.media.map((x,i)=>i===index?{...x,title:e.target.value}:x))}/></label><label className="cms-label">Alt text<input value={item.alt} onChange={(e)=>update('media',data.media.map((x,i)=>i===index?{...x,alt:e.target.value}:x))}/></label><button className="cms-row-action danger" onClick={()=>update('media',data.media.filter((x)=>x.id!==item.id))}>Remove</button></article>)}</div><div className="cms-editor-actions"><span>Manage uploaded image metadata.</span><button className="cms-primary" onClick={()=>save()} disabled={busy}>Save media details</button></div></section>}
      {section==='settings'&&<section className="cms-card"><h2>Site settings</h2><div className="cms-editor-grid"><label className="cms-label">Company name<input value={data.settings.company} onChange={(e)=>update('settings',{...data.settings,company:e.target.value})}/></label><label className="cms-label">Contact email<input type="email" value={data.settings.email} onChange={(e)=>update('settings',{...data.settings,email:e.target.value})}/></label><label className="cms-label">Telephone<input value={data.settings.phone} onChange={(e)=>update('settings',{...data.settings,phone:e.target.value})}/></label><label className="cms-label">Admin email<input value={session.user.email} readOnly/></label><label className="cms-label">Flat shipping fee (NGN)<input type="number" min="0" step="1" value={data.settings.flatShippingNgn||0} onChange={(e)=>update('settings',{...data.settings,flatShippingNgn:Number(e.target.value)||0})}/></label></div><div className="cms-editor-actions"><span>Administrator account: {session.user.email}</span><button className="cms-primary" onClick={()=>save()}>Save settings</button></div></section>}
      {section==='inbox'&&<section className="cms-card"><div className="cms-card-head"><div><h2>Customer enquiries</h2><p>Latest messages from the public enquiry form.</p></div><button className="cms-secondary" onClick={()=>loadMessages()}>Refresh inbox</button></div>{messages.length===0?<div className="cms-empty"><h3>No enquiries loaded</h3><p>Submit a test enquiry on your public site, then refresh.</p></div>:<div className="cms-inbox-list">{messages.map((message)=><article key={message.id}><div className="cms-inbox-meta"><strong>{message.name}</strong><a href={`mailto:${message.email}`}>{message.email}</a><span>{new Date(message.date).toLocaleString()}</span></div><span className="cms-status">{message.type}</span><p>{message.message}</p><a className="cms-link" href={`mailto:${message.email}?subject=${encodeURIComponent(`Re: ${message.type}`)}`}>Reply by email →</a></article>)}</div>}</section>}
    </div></main>{productEdit&&<ProductDialog product={productEdit} token={session.access_token} onClose={()=>setProductEdit(null)} onSave={saveProduct}/>}{previewOpen&&<div className="cms-modal-backdrop" onClick={()=>setPreviewOpen(false)}><section className="cms-preview-modal" role="dialog" aria-modal="true" aria-label="Page draft preview" onClick={(e)=>e.stopPropagation()}><button className="cms-modal-close" onClick={()=>setPreviewOpen(false)}>Close</button><p className="cms-eyebrow">PAGE DRAFT PREVIEW</p><h2 style={{color:data.theme}}>{data.pages.headline}</h2><p>{data.pages.intro}</p><p>{data.pages.about}</p><p>{data.pages.productsIntro}</p></section></div>}</div>;
}

createRoot(document.getElementById('admin-root')).render(<App/>);
