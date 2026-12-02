import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BRAND_LOGO } from './brand.js';
import { getPortalSession, signInPortal, signOutPortal, signUpPortal } from './portal-auth.js';
import './portal.css';

async function api(path, session, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
      ...(options.headers || {}),
    },
    cache: 'no-store',
  });
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('The website API is unavailable. Use the configured Vercel environment to load this data.');
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`);
  return result;
}

function AuthForm({ session, setSession, staff = false }) {
  const [mode, setMode] = useState('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true); setMessage('');
    try {
      if (mode === 'signup') {
        const newSession = await signUpPortal(email.trim(), password, name.trim(), `${location.origin}/portal.html?view=${staff?'staff':'account'}`);
        if (newSession) {
          setSession(newSession);
          setMessage('Account created. You can continue.');
        } else {
          setMessage('Account created. Check your email to verify it, then sign in here.');
        }
      } else {
        setSession(await signInPortal(email.trim(), password));
      }
    } catch (error) {
      setMessage(error.message || 'Could not authenticate this account.');
    } finally { setBusy(false); }
  }

  async function logout() {
    try { await signOutPortal(); setSession(null); setMessage('Signed out.'); }
    catch (error) { setMessage(error.message || 'Could not sign out.'); }
  }

  if (session) return <div className="portal-account-card"><p>Signed in as <strong>{session.user.email}</strong></p><button className="portal-button secondary" onClick={logout}>Sign out</button>{message&&<p role="status">{message}</p>}</div>;
  return <form className="portal-auth-card" onSubmit={submit}>
    <p className="portal-eyebrow">{staff?'EMPLOYEE ACCESS':'CUSTOMER ACCOUNT'}</p>
    <h2>{mode==='signup'?'Create your account':'Sign in'}</h2>
    <p>{staff?'Employee access requests are reviewed by the FARMCOX administrator.':'Sign in or create an account to place and track orders.'}</p>
    {mode==='signup'&&<label>Full name<input value={name} onChange={(event)=>setName(event.target.value)} autoComplete="name" required maxLength="120"/></label>}
    <label>Email address<input type="email" value={email} onChange={(event)=>setEmail(event.target.value)} autoComplete="email" required/></label>
    <label>Password<input type="password" value={password} onChange={(event)=>setPassword(event.target.value)} autoComplete={mode==='signup'?'new-password':'current-password'} minLength="8" required/></label>
    {message&&<p className="portal-message" role="status">{message}</p>}
    <button className="portal-button" disabled={busy}>{busy?'Please wait…':mode==='signup'?'Create account':'Sign in'}</button>
    <button className="portal-text-button" type="button" onClick={()=>{setMode(mode==='signup'?'signin':'signup');setMessage('');}}>{mode==='signup'?'Already have an account? Sign in':'New here? Create an account'}</button>
  </form>;
}

function Header({ view }) {
  const links = [['store','Store'],['blog','Blog'],['pages','Pages'],['team','Team'],['account','My account'],['staff','Employee login']];
  return <header className="portal-header"><a className="portal-brand" href="/"><img src={BRAND_LOGO} alt="FARMCOX Agro-Allied Ltd"/></a><nav aria-label="Portal navigation">{links.map(([key,label])=><a key={key} className={view===key?'active':''} href={`/portal.html?view=${key}`}>{label}</a>)}</nav></header>;
}

function SiteFooter() {
  return <footer className="portal-footer"><span>© {new Date().getFullYear()} FARMCOX AGRO-ALLIED LTD</span><a href="/">Main website</a></footer>;
}

function currentRoute() {
  const params = new URLSearchParams(location.search);
  const pathViews = {
    '/store': 'store',
    '/blog': 'blog',
    '/team': 'team',
    '/account': 'account',
    '/staff': 'staff',
  };
  let view = params.get('view') || pathViews[location.pathname] || 'store';
  let pathSlug = '';
  if (location.pathname.startsWith('/pages/')) {
    view = params.get('view') || 'page';
    try { pathSlug = decodeURIComponent(location.pathname.slice('/pages/'.length)); } catch { pathSlug = ''; }
  } else if (location.pathname.startsWith('/posts/')) {
    view = params.get('view') || 'post';
    try { pathSlug = decodeURIComponent(location.pathname.slice('/posts/'.length)); } catch { pathSlug = ''; }
  }
  return { view, slug: params.get('slug') || pathSlug };
}

function StorePage({ content, session }) {
  const [cart, setCart] = useState(() => {
    try { return JSON.parse(localStorage.getItem('farmcox-store-cart') || '{}'); }
    catch { return {}; }
  });
  const [checkout, setCheckout] = useState({ customerName: '', customerPhone: '', deliveryAddress: '' });
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [order, setOrder] = useState(null);
  const products = content?.products || [];
  const selected = products.filter((product) => cart[product.id]).map((product) => ({ ...product, quantity: cart[product.id] }));
  const subtotal = selected.reduce((total, item) => total + item.priceNgn * item.quantity, 0);
  const shipping = content?.storeSettings?.flatShippingNgn || 0;
  const orderReference = new URLSearchParams(location.search).get('order');

  useEffect(() => {
    localStorage.setItem('farmcox-store-cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    if (!orderReference) return;
    if (!session) {
      setNotice('Sign in to your customer account to verify the payment and view this order.');
      return;
    }
    let active = true;
    api('/api/orders', session, { method: 'POST', body: JSON.stringify({ action: 'verify', reference: orderReference }) })
      .then((result) => { if (active) { setOrder(result.order); setNotice(result.order.paymentStatus === 'paid' ? 'Payment confirmed. Thank you for your order.' : 'Payment is still processing. Refresh your order status shortly.'); } })
      .catch((error) => { if (active) setNotice(error.message); });
    return () => { active = false; };
  }, [orderReference, session]);

  async function placeOrder(event) {
    event.preventDefault();
    if (!session) { setNotice('Sign in to your customer account before checkout.'); return; }
    setBusy(true); setNotice('');
    try {
      const result = await api('/api/orders', session, {
        method: 'POST',
        body: JSON.stringify({
          ...checkout,
          items: selected.map((item) => ({ productId: item.id, quantity: item.quantity })),
        }),
      });
      location.assign(result.checkoutUrl);
    } catch (error) { setNotice(error.message); setBusy(false); }
  }

  return <main className="portal-main">
    <section className="portal-hero"><p className="portal-eyebrow">FARMCOX ONLINE STORE</p><h1>Shop animal-health products.</h1><p>Prices and stock are managed by the FARMCOX store team. Payments are completed through Monnify hosted checkout.</p></section>
    {notice&&<p className="portal-message" role="status">{notice}</p>}
    {order&&<article className="portal-order-confirm"><strong>Order {order.reference}</strong><span>Payment: {order.paymentStatus}</span><span>NGN {order.totalNgn?.toLocaleString()}</span></article>}
    {content?.error?<p role="alert">{content.error}</p>:<div className="portal-store-grid">
      <section className="portal-product-grid" aria-label="Products">
        {products.filter((item)=>item.priceNgn>0).map((product)=><article className="portal-product-card" key={product.id}>
          {product.imageUrl&&<img src={product.imageUrl} alt={product.name}/>}
          <div><p className="portal-eyebrow">{product.category}</p><h2>{product.name}</h2><strong>NGN {product.priceNgn.toLocaleString()}</strong><p>{product.stock===null?'Available':product.stock>0?`${product.stock} in stock`:'Out of stock'}</p>
            <button className="portal-button" disabled={product.stock===0} onClick={()=>setCart((current)=>({...current,[product.id]:Math.min(product.stock??100,(current[product.id]||0)+1)}))}>Add to cart</button>
          </div>
        </article>)}
        {products.filter((item)=>item.priceNgn>0).length===0&&<p>No products are currently listed for online ordering. Contact FARMCOX sales for availability.</p>}
      </section>
      <aside className="portal-checkout-card"><h2>Your cart</h2>{selected.length===0?<p>Your cart is empty.</p>:selected.map((item)=><div className="portal-cart-line" key={item.id}><span>{item.name} × {item.quantity}</span><button aria-label={`Remove one ${item.name}`} onClick={()=>setCart((current)=>({...current,[item.id]:current[item.id]===1?undefined:current[item.id]-1}))}>−</button><strong>NGN {(item.priceNgn*item.quantity).toLocaleString()}</strong></div>)}
        <p>Subtotal <strong>NGN {subtotal.toLocaleString()}</strong></p><p>Shipping <strong>NGN {shipping.toLocaleString()}</strong></p><p className="portal-total">Total <strong>NGN {(subtotal+shipping).toLocaleString()}</strong></p>
        {!session?<p><a href="/portal.html?view=account">Sign in or create an account to checkout.</a></p>:<form onSubmit={placeOrder}><label>Full name<input value={checkout.customerName} onChange={(event)=>setCheckout({...checkout,customerName:event.target.value})} required maxLength="120"/></label><label>Phone<input type="tel" value={checkout.customerPhone} onChange={(event)=>setCheckout({...checkout,customerPhone:event.target.value})} required maxLength="40"/></label><label>Delivery address<textarea rows="3" value={checkout.deliveryAddress} onChange={(event)=>setCheckout({...checkout,deliveryAddress:event.target.value})} required maxLength="1000"/></label><button className="portal-button" disabled={busy||selected.length===0}>{busy?'Opening secure checkout…':'Continue to secure checkout'}</button></form>}
        <small>Card details are entered only on Monnify's hosted payment page and are not stored by FARMCOX.</small>
      </aside>
    </div>}
  </main>;
}

function BlogPage({ content }) {
  return <main className="portal-main"><section className="portal-hero"><p className="portal-eyebrow">FARMCOX JOURNAL</p><h1>News and practical insights.</h1></section>{content?.error?<p role="alert">{content.error}</p>:<div className="portal-content-grid">{(content?.posts||[]).map((post)=><article className="portal-story" key={post.id}>{post.imageUrl&&<img src={post.imageUrl} alt=""/>}<p className="portal-eyebrow">{new Date(post.updatedAt).toLocaleDateString()}</p><h2>{post.title}</h2><p>{post.excerpt}</p><a href={`/portal.html?view=post&slug=${encodeURIComponent(post.slug)}`}>Read article →</a></article>)}</div>}</main>;
}

function TeamPage({ content }) {
  return <main className="portal-main"><section className="portal-hero"><p className="portal-eyebrow">OUR PEOPLE</p><h1>Meet the FARMCOX team.</h1><p>Employee profiles are published by the site administrator.</p></section>{content?.error?<p role="alert">{content.error}</p>:<div className="portal-team-grid">{(content?.teamProfiles||[]).map((person)=><article className="portal-team-card" key={person.id}>{person.imageUrl&&<img src={person.imageUrl} alt={person.name}/>}<h2>{person.name}</h2><p className="portal-eyebrow">{person.title}</p><p>{person.bio}</p></article>)}</div>}</main>;
}

function PagesPage({ content }) {
  if (content?.error) return <main className="portal-main"><p role="alert">{content.error}</p></main>;
  return <main className="portal-main"><section className="portal-hero"><p className="portal-eyebrow">FARMCOX PAGES</p><h1>Explore our website.</h1></section><div className="portal-content-grid">{(content?.pages||[]).map((page)=><article className="portal-story" key={page.id}><p className="portal-eyebrow">{page.template}</p><h2>{page.title}</h2><p>{page.summary}</p><a href={`/pages/${encodeURIComponent(page.slug)}`}>Open page →</a></article>)}</div></main>;
}

function DynamicPage({ content, slug, session }) {
  if (content?.error) return <main className="portal-main"><p role="alert">{content.error}</p></main>;
  const page = content?.page;
  if (!page) return <main className="portal-main"><h1>Page not found</h1><p>This page may be a draft or the URL may be incorrect.</p></main>;
  if (page.template === 'store') return <StorePage content={content} session={session}/>;
  if (page.template === 'blog') return <BlogPage content={content}/>;
  if (page.template === 'team') return <TeamPage content={content}/>;
  return <main className="portal-main"><section className="portal-hero"><p className="portal-eyebrow">{page.template} · FARMCOX</p><h1>{page.title}</h1>{page.summary&&<p>{page.summary}</p>}</section>{page.imageUrl&&<img className="portal-feature-image" src={page.imageUrl} alt=""/>}<article className="portal-body-copy">{page.body.split(/\n{2,}/).filter(Boolean).map((paragraph,index)=><p key={`${slug}-${index}`}>{paragraph}</p>)}</article></main>;
}

function PostPage({ content }) {
  if (content?.error) return <main className="portal-main"><p role="alert">{content.error}</p></main>;
  const post = content?.post;
  if (!post) return <main className="portal-main"><h1>Article not found</h1><p>This article may be a draft or the URL may be incorrect.</p></main>;
  return <main className="portal-main"><section className="portal-hero"><p className="portal-eyebrow">{new Date(post.updatedAt).toLocaleDateString()}</p><h1>{post.title}</h1>{post.excerpt&&<p>{post.excerpt}</p>}</section>{post.imageUrl&&<img className="portal-feature-image" src={post.imageUrl} alt=""/>}<article className="portal-body-copy">{post.body.split(/\n{2,}/).filter(Boolean).map((paragraph,index)=><p key={`${post.slug}-${index}`}>{paragraph}</p>)}</article></main>;
}

function AccountPage({ session, setSession }) {
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState('');
  useEffect(() => {
    if (!session) { setOrders([]); return; }
    api('/api/orders', session).then((result)=>setOrders(result.orders||[])).catch((reason)=>setError(reason.message));
  }, [session]);
  async function verify(reference) {
    setVerifying(reference); setError('');
    try {
      const result = await api('/api/orders', session, {method:'POST',body:JSON.stringify({action:'verify',reference})});
      setOrders((current)=>current.map((item)=>item.reference===reference?result.order:item));
    } catch (reason) { setError(reason.message); }
    finally { setVerifying(''); }
  }
  return <main className="portal-main portal-account"><section className="portal-hero"><p className="portal-eyebrow">CUSTOMER PROFILE</p><h1>Your FARMCOX account.</h1></section><AuthForm session={session} setSession={setSession}/>{error&&<p className="portal-message" role="alert">{error}</p>}{session&&<section className="portal-orders"><h2>Your orders</h2>{orders.length===0?<p>No orders yet.</p>:orders.map((order)=><article className="portal-order-confirm" key={order.reference}><strong>{order.reference}</strong><span>{order.items.map((item)=>`${item.name} × ${item.quantity}`).join(', ')}</span><span>NGN {order.totalNgn.toLocaleString()} · {order.paymentStatus} · {order.fulfillmentStatus}</span>{order.paymentStatus==='pending'&&<button className="portal-button secondary" disabled={verifying===order.reference} onClick={()=>verify(order.reference)}>{verifying===order.reference?'Checking…':'Verify payment'}</button>}</article>)}</section>}</main>;
}

function StaffPage({ session, setSession }) {
  const [name, setName] = useState('');
  const [status, setStatus] = useState(null);
  const [store, setStore] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [productDraft, setProductDraft] = useState({});
  async function logout() {
    try { await signOutPortal(); setSession(null); setMessage('Signed out.'); }
    catch (error) { setMessage(error.message || 'Could not sign out.'); }
  }

  useEffect(() => {
    if (!session) { setStatus(null); setStore(null); return; }
    let active = true;
    api('/api/staff-applications', session).then((result)=>{if(active)setStatus(result);}).catch((error)=>{if(active)setMessage(error.message);});
    api('/api/staff-store', session).then((result)=>{if(active){setStore(result);setProductDraft(Object.fromEntries((result.products||[]).map((item)=>[item.id,{priceNgn:item.priceNgn,stock:item.stock,published:item.published}])));}}).catch(()=>{});
    return ()=>{active=false;};
  },[session]);

  async function apply(event) {
    event.preventDefault(); setBusy(true); setMessage('');
    try {
      await api('/api/staff-applications', session, {method:'POST',body:JSON.stringify({name})});
      const result=await api('/api/staff-applications',session);
      setStatus(result); setMessage('Your request has been submitted for administrator review.');
    } catch(error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  async function saveProducts() {
    setBusy(true); setMessage('');
    try {
      const products=store.products.map((item)=>({...item,...productDraft[item.id],priceNgn:Number(productDraft[item.id]?.priceNgn)||0,stock:productDraft[item.id]?.stock===''?null:Number(productDraft[item.id]?.stock)}));
      const result=await api('/api/staff-store',session,{method:'PUT',body:JSON.stringify({products})});
      setStore({...store,products:result.products}); setMessage('Store catalogue updated.');
    } catch(error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  async function updateFulfillment(order, fulfillmentStatus) {
    try {
      const result=await api('/api/staff-store',session,{method:'PATCH',body:JSON.stringify({reference:order.reference,fulfillmentStatus})});
      setStore((current)=>({...current,orders:current.orders.map((item)=>item.reference===order.reference?result.order:item)}));
    } catch(error) { setMessage(error.message); }
  }

  if (!session) return <main className="portal-main"><section className="portal-hero"><p className="portal-eyebrow">EMPLOYEE ACCESS</p><h1>FARMCOX staff portal.</h1><p>Employees create an account, then request access. An administrator must approve each request.</p></section><AuthForm session={session} setSession={setSession} staff/></main>;
  return <main className="portal-main"><section className="portal-hero"><p className="portal-eyebrow">EMPLOYEE DASHBOARD</p><h1>Store team workspace.</h1><p>Signed in as {session.user.email}. Store tools are available only after admin approval.</p><button className="portal-button secondary" onClick={logout}>Sign out</button></section>
    {message&&<p className="portal-message" role="status">{message}</p>}
    {status?.approved?<><section className="portal-staff-card"><h2>Store catalogue</h2><p>Update prices and stock. Blank stock means unlimited; zero hides ordering availability.</p><div className="portal-staff-products">{(store?.products||[]).map((product)=><article key={product.id}><strong>{product.name}</strong><label>Price (NGN)<input type="number" min="0" step="1" value={productDraft[product.id]?.priceNgn??0} onChange={(event)=>setProductDraft({...productDraft,[product.id]:{...productDraft[product.id],priceNgn:event.target.value}})}/></label><label>Stock<input type="number" min="0" step="1" value={productDraft[product.id]?.stock??''} onChange={(event)=>setProductDraft({...productDraft,[product.id]:{...productDraft[product.id],stock:event.target.value}})}/></label><label><input type="checkbox" checked={productDraft[product.id]?.published!==false} onChange={(event)=>setProductDraft({...productDraft,[product.id]:{...productDraft[product.id],published:event.target.checked}})}/> Published</label></article>)}</div><button className="portal-button" disabled={busy} onClick={saveProducts}>Save store changes</button></section>
      <section className="portal-staff-card"><h2>Orders</h2>{(store?.orders||[]).map((order)=><article className="portal-staff-order" key={order.reference}><strong>{order.reference}</strong><span>{order.customerName} · {order.items.map((item)=>`${item.name} × ${item.quantity}`).join(', ')}</span><span>NGN {order.totalNgn.toLocaleString()} · payment {status.canViewPayments?order.paymentStatus:'restricted'}</span><label>Fulfilment<select value={order.fulfillmentStatus} onChange={(event)=>updateFulfillment(order,event.target.value)}>{['new','processing','shipped','complete','cancelled'].map((value)=><option key={value}>{value}</option>)}</select></label></article>)}</section>
    </>:status?.application?.status==='pending'?<section className="portal-staff-card"><h2>Request received</h2><p>Your employee access request is pending administrator approval.</p></section>:status?.application?.status==='denied'?<section className="portal-staff-card"><h2>Access request denied</h2><p>Contact the FARMCOX administrator if you believe this is an error.</p></section>:<form className="portal-auth-card" onSubmit={apply}><h2>Request employee access</h2><p>This request will remain pending until an administrator reviews it.</p><label>Full name<input value={name} onChange={(event)=>setName(event.target.value)} required maxLength="120"/></label><button className="portal-button" disabled={busy}>Submit access request</button></form>}
  </main>;
}

function App() {
  const { view, slug } = currentRoute();
  const [session, setSession] = useState(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [content, setContent] = useState(null);
  const [contentError, setContentError] = useState('');

  useEffect(() => {
    getPortalSession().then(setSession).catch((error)=>setContentError(error.message)).finally(()=>setSessionReady(true));
  }, []);

  useEffect(() => {
    if (['account','staff'].includes(view)) return;
    setContentError('');
    const query = view === 'post' ? `?post=${encodeURIComponent(slug)}` : slug ? `?slug=${encodeURIComponent(slug)}` : '';
    fetch(`/api/public-content${query}`, {cache:'no-store'})
      .then(async (response)=>{if(!response.headers.get('content-type')?.includes('application/json'))throw new Error('The website API is unavailable. Use the configured Vercel environment to load this data.');const result=await response.json().catch(()=>({}));if(!response.ok)throw new Error(result.error||'Could not load site content.');return result;})
      .then(setContent).catch((error)=>setContentError(error.message));
  },[view,slug]);

  let page;
  if (!sessionReady) page=<main className="portal-main"><p>Loading account…</p></main>;
  else if (view === 'store') page=<StorePage content={content||{error:contentError}} session={session}/>;
  else if (view === 'blog') page=<BlogPage content={content||{error:contentError}}/>;
  else if (view === 'team') page=<TeamPage content={content||{error:contentError}}/>;
  else if (view === 'pages') page=<PagesPage content={content||{error:contentError}}/>;
  else if (view === 'post') page=<PostPage content={content||{error:contentError}}/>;
  else if (view === 'page') page=<DynamicPage content={content||{error:contentError}} slug={slug} session={session}/>;
  else if (view === 'account') page=<AccountPage session={session} setSession={setSession}/>;
  else if (view === 'staff') page=<StaffPage session={session} setSession={setSession}/>;
  else page=<main className="portal-main"><h1>Page not found</h1></main>;

  return <div className="portal-shell"><Header view={view}/>{page}<SiteFooter/></div>;
}

createRoot(document.getElementById('portal-root')).render(<App/>);
