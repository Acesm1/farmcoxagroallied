import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../styles.css';
import { BRAND_LOGO } from './brand.js';
import dressCodeImage from './assets/farmcox-dress-code.jpg';
import officeImage from './assets/farmcox-office.jpg';
import welcomeBrochureImage from './assets/farmcox-welcome-brochure.jpg';
import productRangeImage from './assets/farmcox-product-range.jpg';

const products = [
  { name: 'FARMCOX Anticoccidiosis Formula', number: 'A9-102746', category: 'Anticoccidial' },
  { name: 'FARMCOX (Procaine Penicillin G, Streptomycin Sulphate & Multivitamin) WSP', number: 'A9-102778', category: 'Veterinary antibiotic' },
  { name: 'FARMCOX Super Vitamin', number: 'A9-102777', category: 'Vitamin supplement' },
  { name: 'FARMCOX Chick Formula', number: 'A9-102780', category: 'Chick support' },
  { name: 'FARMCOX Antibiotics', number: 'A9-102873', category: 'Antibiotic' },
  { name: 'FARMCOX Antibacterial Plus', number: 'A9-102874', category: 'Antibacterial support' },
  { name: 'FARMCOX Super Weight Plus', number: 'A9-102872', category: 'Growth support' },
];

const qualityStandards = [
  'Standard operating procedures and batch manufacturing records',
  'Material, storage, cleaning and calibration controls',
  'In-process checks and finished-product assessment',
  'Traceability documentation and laboratory support',
];

function Brand({ footer = false }) {
  return (
    <span className={`brand${footer ? ' footer-brand' : ''}`}>
      <img className="brand-logo" src={BRAND_LOGO} alt="FARMCOX" />
    </span>
  );
}

function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [formStatus, setFormStatus] = useState('');
  const [publicContent, setPublicContent] = useState(null);

  useEffect(() => {
    let active = true;
    fetch('/api/public-content', { cache: 'no-store' })
      .then(async (response) => {
        if (!response.headers.get('content-type')?.includes('application/json')) {
          throw new Error('The website API is unavailable.');
        }
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || 'Could not load published website content.');
        return result;
      })
      .then((result) => { if (active) setPublicContent(result); })
      .catch((error) => console.error('Published site content could not be loaded:', error));
    return () => { active = false; };
  }, []);

  function handleSubmit(event) {
    event.preventDefault();
    setFormStatus('Thank you. Your enquiry is ready to be sent.');
  }

  function closeMenu() {
    setMenuOpen(false);
  }

  const displayedProducts = publicContent ? publicContent.products : products;

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-header" id="top">
        <div className="container nav-wrap">
          <a className="brand" href="#top" aria-label="FARMCOX home"><Brand /></a>
          <button
            className="menu-toggle"
            type="button"
            aria-expanded={menuOpen}
            aria-controls="main-nav"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span /><span /><span /><span className="sr-only">Menu</span>
          </button>
          <nav className={`main-nav${menuOpen ? ' open' : ''}`} id="main-nav" aria-label="Main navigation">
            <a href="#about" onClick={closeMenu}>About</a>
            <a href="#products" onClick={closeMenu}>Products</a>
            <a href="#quality" onClick={closeMenu}>Quality</a>
            <a href="#partners" onClick={closeMenu}>Partners</a>
            <a href="/store" onClick={closeMenu}>Store</a>
            <a href="/blog" onClick={closeMenu}>Blog</a>
            <a className="nav-contact" href="#contact" onClick={closeMenu}>Contact us</a>
          </nav>
        </div>
      </header>

      <main id="main">
        <section className="hero">
          <div className="hero-pattern" aria-hidden="true" />
          <div className="container hero-grid">
            <div className="hero-copy">
              <p className="eyebrow">Affordable <span>•</span> Reliable</p>
              <h1>{publicContent?.pages?.headline || <>Animal health.<br /><em>Dependable support.</em></>}</h1>
              <p className="hero-lead">{publicContent?.pages?.intro || 'Practical veterinary pharmaceutical and animal-health products for poultry and livestock production across Nigeria.'}</p>
              <div className="hero-actions">
                <a className="button button-primary" href="#products">Explore products <span aria-hidden="true">→</span></a>
                <a className="button button-secondary" href="#contact">Talk to our team</a>
              </div>
            </div>
            <div className="hero-visual" aria-label="FARMCOX agricultural support">
              <div className="visual-ring ring-one" /><div className="visual-ring ring-two" />
              <div className="hero-card">
                <span className="card-kicker">Built for</span>
                <strong>Better<br />Animal Care</strong>
                <div className="card-stat"><span>Quality</span><span>Responsibility</span><span>Support</span></div>
              </div>
              <div className="leaf leaf-one" aria-hidden="true" /><div className="leaf leaf-two" aria-hidden="true" />
            </div>
          </div>
        </section>

        <section className="trust-bar" aria-label="Company values">
          <div className="container trust-grid">
            <div><span>01</span><strong>Quality focused</strong></div>
            <div><span>02</span><strong>Responsible use</strong></div>
            <div><span>03</span><strong>Nationwide support</strong></div>
          </div>
        </section>

        <section className="section about" id="about">
          <div className="container about-grid">
            <div><p className="section-label">About FARMCOX</p><h2>Practical solutions for a stronger livestock sector.</h2></div>
            <div className="about-copy">
              <p>{publicContent?.pages?.about || 'FARMCOX AGRO-ALLIED LTD is committed to making practical animal-health products accessible to the livestock sector.'}</p>
              <p>Our approach is built around documented processes, quality oversight, accurate product information and strong relationships throughout the animal-health value chain.</p>
            </div>
          </div>
          <div className="container vision-grid">
            <article><span className="icon">◈</span><h3>Our vision</h3><p>To become a trusted Nigerian animal-health and agro-allied brand recognised for dependable products, responsible business practices and strong customer relationships.</p></article>
            <article><span className="icon">◎</span><h3>Our commitment</h3><p>We build dependable partnerships with farmers, veterinary professionals, retailers, wholesalers and distributors through quality and customer support.</p></article>
          </div>
        </section>

        <section className="brand-gallery" aria-label="FARMCOX company gallery">
          <div className="container">
            <div className="gallery-grid">
              <figure className="gallery-main"><img src={officeImage} alt="FARMCOX office reception and welcome area" /><figcaption>Our brand, presented professionally</figcaption></figure>
              <figure><img src={welcomeBrochureImage} alt="FARMCOX company welcome brochure" /><figcaption>Company profile and service overview</figcaption></figure>
              <figure><img src={dressCodeImage} alt="FARMCOX official factory and sales dress code" /><figcaption>Official dress code</figcaption></figure>
            </div>
          </div>
        </section>

        <section className="section products" id="products">
          <div className="container">
            <div className="section-heading">
              <div><p className="section-label">Our products</p><h2>Animal-health solutions you can review.</h2></div>
              <p>{displayedProducts.length} products are listed below with their NAFDAC registration numbers.</p>
            </div>
            <div className="product-feature">
              <img src={productRangeImage} alt="FARMCOX product range" />
              <div className="product-feature-copy">
                <p className="section-label">Product range</p>
                <h3>Practical support across poultry and livestock care.</h3>
                <p>{publicContent?.pages?.productsIntro || 'Explore the FARMCOX range for nutritional support, anticoccidiosis, antibacterial care and respiratory or growth support.'}</p>
                <a className="text-link dark-link" href="#contact">Enquire about a product <span>→</span></a>
              </div>
            </div>
            <div className="product-table" role="table" aria-label="FARMCOX product regulatory status">
              <div className="product-row table-head" role="row">
                <span role="columnheader">Product</span><span role="columnheader">Category</span><span role="columnheader">Regulatory status</span><span role="columnheader">NAFDAC number</span>
              </div>
              {displayedProducts.map((product) => {
                const registered = Boolean(product.number);
                return (
                  <div className="product-row" role="row" key={product.name}>
                    <strong role="cell">{product.name}</strong>
                    <span className="category" role="cell">{product.category}</span>
                    <span className={`status ${registered ? 'registered' : 'pending'}`} role="cell"><i />{registered ? 'NAFDAC Registered' : 'Registration Pending'}</span>
                    <span className="number" role="cell">{product.number || '—'}</span>
                  </div>
                );
              })}
            </div>
            <div className="regulatory-note"><strong>Important:</strong> Product compositions, indications, dosage instructions, pack sizes and other claims are governed by each product’s approved label. Consult the product pack and a qualified veterinary professional for appropriate use.</div>
          </div>
        </section>

        <section className="section quality" id="quality">
          <div className="container quality-grid">
            <div className="quality-copy">
              <p className="section-label light">Quality assurance</p>
              <h2>Controlled processes.<br />Accountable standards.</h2>
              <p>Product quality depends on controlled processes, suitable premises, trained personnel, documented records and effective quality oversight.</p>
              <a className="text-link" href="#contact">Discuss quality requirements <span>→</span></a>
            </div>
            <div className="quality-list">
              {qualityStandards.map((standard, index) => (
                <article key={standard}><span>{`0${index + 1}`}</span><p>{standard}</p></article>
              ))}
            </div>
          </div>
          <div className="container lab-note"><p><strong>Laboratory capability:</strong> Our quality-control laboratory is being further developed. Where required, testing and Certificates of Analysis have been supported through an independent qualified laboratory while in-house capability is strengthened.</p></div>
        </section>

        <section className="section partners" id="partners">
          <div className="container partners-grid">
            <div><p className="section-label">Distribution</p><h2>Let’s grow dependable partnerships.</h2></div>
            <div>
              <p>We welcome enquiries from agro-veterinary wholesalers, retailers, commercial farms and qualified regional distributors.</p>
              <p>Contact FARMCOX to discuss product availability, distribution opportunities, commercial terms and customer support.</p>
              <a className="button button-dark" href="#contact">Become a partner <span>→</span></a>
            </div>
          </div>
        </section>

        <section className="section contact" id="contact">
          <div className="container">
            <p className="section-label">Contact us</p><h2>Start a conversation.</h2>
            <div className="contact-grid">
              <div className="contact-details">
                <article><span>Head office</span><p>No. 2 Sanuolu Street, Somolu,<br />Lagos State, Nigeria</p></article>
                <article><span>Factory</span><p>No. 5B Kanfrie Street, Bayan Dutse,<br />Narayi, Kaduna State, Nigeria</p></article>
                <article><span>Telephone</span><a href="tel:+2348069684794">08069684794</a></article>
                <article><span>Email</span><a href="mailto:rokahaco@gmail.com">rokahaco@gmail.com</a></article>
                <article><span>Website</span><a href="https://www.farmcoxagroallied.com">www.farmcoxagroallied.com</a></article>
              </div>
              <form className="contact-form" onSubmit={handleSubmit}>
                <label>Full name<input type="text" name="name" required /></label>
                <label>Business email<input type="email" name="email" required /></label>
                <label>Enquiry type<select name="type"><option>Product information</option><option>Distribution opportunity</option><option>Commercial partnership</option><option>General enquiry</option></select></label>
                <label>Message<textarea name="message" rows="5" required /></label>
                <button className="button button-primary" type="submit">Send enquiry <span>→</span></button>
                <p className="form-status" role="status">{formStatus}</p>
              </form>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="container footer-grid">
          <div className="footer-about">
            <Brand footer />
            <p>Dependable veterinary pharmaceutical and animal-health solutions for poultry and livestock producers across Nigeria.</p>
            <p className="footer-motto">Affordable <span>•</span> Reliable</p>
          </div>

          <div className="footer-links">
            <h3>Explore</h3>
            <a href="#about">About us</a><br></br>
            <a href="#products">Our products</a><br></br>
            <a href="/store">Online store</a><br></br>
            <a href="/blog">Blog</a><br></br>
            <a href="/team">Our team</a><br></br>
            <a href="#quality">Quality assurance</a><br></br>
            <a href="#partners">Distribution partners</a><br></br>
          </div>

          <div className="footer-contact">
            <h3>Get in touch</h3>
            <p>No. 2 Sanuolu Street, Somolu, Lagos State, Nigeria</p>
            <a href="tel:+2348069684794">08069684794</a><br></br>
            <a href="mailto:rokahaco@gmail.com">rokahaco@gmail.com</a><br></br>
            <p>RC 843416</p>
          </div>
        </div>

        <div className="container footer-bottom">
          <p>© {new Date().getFullYear()} FARMCOX AGRO-ALLIED LTD. All rights reserved.</p>
          <a href="#top">Back to top ↑</a>
        </div>
      </footer>
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
