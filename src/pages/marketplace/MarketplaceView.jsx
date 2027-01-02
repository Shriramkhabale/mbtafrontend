import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { API_URL } from '../../utils/apiClient';

const API_BASE = API_URL;

const getAuthHeaders = () => {
  const token = localStorage.getItem('sessionToken') || '';
  const userStr = localStorage.getItem('user');
  let userId = '';
  try {
    userId = userStr ? JSON.parse(userStr)?.userId || '' : '';
  } catch {
    userId = '';
  }
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (userId) headers['x-user-id'] = userId;
  return headers;
};

const resolveImg = (p) => {
  if (!p) return '';
  if (p.startsWith('http://') || p.startsWith('https://')) return p;
  return `${API_BASE}${p}`;
};

export default function MarketplaceView() {
  const navigate = useNavigate();
  const [tab, setTab] = useState('store'); // 'store' | 'orders' | 'sell' | 'sellRequests'
  const [banners, setBanners] = useState([]);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [sellRequests, setSellRequests] = useState([]);
  const [earnings, setEarnings] = useState({ grossSales: 0, totalCommission: 0, netEarnings: 0, transactions: [] });

  const [selectedCategory, setSelectedCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('featured');
  const [loading, setLoading] = useState(false);

  const [selectedProduct, setSelectedProduct] = useState(null);
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [qty, setQty] = useState(1);

  const [cart, setCart] = useState([]);
  const [showCart, setShowCart] = useState(false);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [checkingOut, setCheckingOut] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  // Sell With Us form
  const [sellForm, setSellForm] = useState({
    productName: '',
    category: 'Print & Stationery',
    subcategory: '',
    description: '',
    specifications: '',
    expectedPrice: '',
    stock: '',
    contactDetails: '',
    remarks: '',
  });
  const [sellImages, setSellImages] = useState([]);
  const [submittingSell, setSubmittingSell] = useState(false);

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedCategory !== 'All') params.set('category', selectedCategory);
      if (search.trim()) params.set('search', search.trim());
      if (sort !== 'featured') params.set('sort', sort);

      const [bRes, cRes, pRes] = await Promise.all([
        fetch(`${API_BASE}/api/marketplace/banners`),
        fetch(`${API_BASE}/api/marketplace/categories`),
        fetch(`${API_BASE}/api/marketplace/products?${params.toString()}`),
      ]);
      const [bData, cData, pData] = await Promise.all([bRes.json(), cRes.json(), pRes.json()]);
      if (bData.success) setBanners(bData.data || []);
      if (cData.success) setCategories(cData.data || []);
      if (pData.success) setProducts(pData.data || []);
    } catch (err) {
      console.error('Marketplace load error:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, search, sort]);

  const fetchMyOrders = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/marketplace/orders/my`, { headers: getAuthHeaders() });
      const data = await res.json();
      if (data.success) setOrders(data.data || []);
    } catch {}
  }, []);

  const fetchMySellRequests = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/marketplace/sell-requests/my`, { headers: getAuthHeaders() });
      const data = await res.json();
      if (data.success) setSellRequests(data.data || []);
    } catch {}
  }, []);

  const fetchMyEarnings = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/marketplace/earnings/my`, { headers: getAuthHeaders() });
      const data = await res.json();
      if (data.success && data.data) setEarnings(data.data);
    } catch {}
  }, []);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  useEffect(() => {
    fetchMyOrders();
    fetchMySellRequests();
    fetchMyEarnings();
  }, [fetchMyOrders, fetchMySellRequests, fetchMyEarnings]);

  const addToCart = (prod, quantity = 1) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === prod._id);
      if (existing) {
        const nextQty = Math.min(prod.stock, existing.quantity + quantity);
        return prev.map((i) => (i.productId === prod._id ? { ...i, quantity: nextQty } : i));
      }
      return [...prev, { productId: prod._id, product: prod, quantity: Math.min(prod.stock, quantity) }];
    });
    setMsg({ type: 'success', text: `${prod.title} added to cart.` });
    setTimeout(() => setMsg({ type: '', text: '' }), 2200);
  };

  const handleBuyNow = (prod, quantity = 1) => {
    addToCart(prod, quantity);
    setShowCart(true);
  };

  const cartTotal = cart.reduce((sum, i) => {
    const unit = Math.max(0, Number(i.product.sellingPrice || 0) - Number(i.product.discount || 0));
    return sum + unit * i.quantity;
  }, 0);

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setCheckingOut(true);
    setMsg({ type: '', text: '' });
    try {
      const res = await fetch(`${API_BASE}/api/marketplace/orders/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({
          items: cart.map((i) => ({ productId: i.productId, quantity: i.quantity })),
          deliveryAddress,
          paymentMethod: 'Wallet',
        }),
      });
      const data = await res.json();
      if (data.success) {
        setCart([]);
        setDeliveryAddress('');
        setShowCart(false);
        setTab('orders');
        fetchMyOrders();
        fetchCatalog();
        setMsg({ type: 'success', text: data.message });
      } else {
        setMsg({ type: 'error', text: data.message || 'Checkout failed.' });
      }
    } catch {
      setMsg({ type: 'error', text: 'Network error during checkout.' });
    } finally {
      setCheckingOut(false);
    }
  };

  const handleSubmitSellRequest = async (e) => {
    e.preventDefault();
    setSubmittingSell(true);
    setMsg({ type: '', text: '' });
    try {
      const fd = new FormData();
      Object.entries(sellForm).forEach(([k, v]) => fd.append(k, v));
      sellImages.forEach((f) => fd.append('images', f));

      const res = await fetch(`${API_BASE}/api/marketplace/sell-requests`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: fd,
      });
      const data = await res.json();
      if (data.success) {
        setMsg({ type: 'success', text: data.message });
        setSellForm({
          productName: '',
          category: 'Print & Stationery',
          subcategory: '',
          description: '',
          specifications: '',
          expectedPrice: '',
          stock: '',
          contactDetails: '',
          remarks: '',
        });
        setSellImages([]);
        fetchMySellRequests();
        setTab('sellRequests');
      } else {
        setMsg({ type: 'error', text: data.message || 'Failed to submit sell request.' });
      }
    } catch {
      setMsg({ type: 'error', text: 'Network error while submitting.' });
    } finally {
      setSubmittingSell(false);
    }
  };

  return (
    <div style={{ padding: '20px', width: '100%', boxSizing: 'border-box', maxHeight: 'calc(100vh - 120px)', overflowY: 'auto' }}>
      {/* Header */}
      <div
        style={{
          background: 'linear-gradient(135deg, #0A4BB5 0%, #1D4ED8 60%, #1E3A8A 100%)',
          borderRadius: '14px',
          padding: '18px 24px',
          color: '#FFFFFF',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          marginBottom: '18px',
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 700, color: '#FFFFFF' }}>🛒 MB Mitra Store</h2>
          <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'rgba(255,255,255,0.88)' }}>
            Buy B2B supplies &amp; travel kits or sell your own products on MB Mitra One.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" onClick={() => { setTab('store'); setSelectedProduct(null); }} style={navBtnStyle(tab === 'store')}>Store</button>
          <button type="button" onClick={() => { setTab('orders'); setSelectedProduct(null); fetchMyOrders(); }} style={navBtnStyle(tab === 'orders')}>My Orders ({orders.length})</button>
          <button type="button" onClick={() => { setTab('sell'); setSelectedProduct(null); }} style={navBtnStyle(tab === 'sell')}>+ Sell With Us</button>
          <button type="button" onClick={() => { setTab('sellRequests'); setSelectedProduct(null); fetchMySellRequests(); }} style={navBtnStyle(tab === 'sellRequests')}>My Sell Requests ({sellRequests.length})</button>
          <button type="button" onClick={() => { setTab('earnings'); setSelectedProduct(null); fetchMyEarnings(); }} style={navBtnStyle(tab === 'earnings')}>My Earnings</button>
          <button type="button" onClick={() => setShowCart(true)} style={{ ...navBtnStyle(false), background: '#16A34A' }}>
            🛍️ Cart ({cart.reduce((s, i) => s + i.quantity, 0)})
          </button>
          <button type="button" onClick={() => (selectedProduct ? setSelectedProduct(null) : navigate(-1))} style={{ ...navBtnStyle(false), border: '1px solid rgba(255,255,255,0.45)', background: 'transparent' }}>
            {selectedProduct ? '← Back to Store' : '← Back to Dashboard'}
          </button>
        </div>
      </div>

      {msg.text && (
        <div style={{ padding: '10px 14px', borderRadius: '8px', marginBottom: '14px', fontSize: '13.5px', fontWeight: 600, background: msg.type === 'success' ? '#ECFDF5' : '#FEF2F2', color: msg.type === 'success' ? '#065F46' : '#991B1B' }}>
          {msg.text}
        </div>
      )}

      {tab === 'store' && selectedProduct ? (
        <div style={{ background: '#FFFFFF', borderRadius: '14px', padding: '24px', border: '1px solid #E2E8F0' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '24px' }}>
            <div>
              <div style={{ height: '300px', borderRadius: '12px', background: '#F1F5F9', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {selectedProduct.images?.[activeImgIdx] ? (
                  <img src={resolveImg(selectedProduct.images[activeImgIdx])} alt={selectedProduct.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <span style={{ color: '#94A3B8' }}>No Image</span>
                )}
              </div>
              {selectedProduct.images?.length > 1 && (
                <div style={{ display: 'flex', gap: '8px', marginTop: '10px', flexWrap: 'wrap' }}>
                  {selectedProduct.images.map((img, i) => (
                    <img key={i} src={resolveImg(img)} alt="" onClick={() => setActiveImgIdx(i)} style={{ width: '60px', height: '48px', objectFit: 'cover', borderRadius: '6px', cursor: 'pointer', border: i === activeImgIdx ? '2px solid #F97316' : '1px solid #CBD5E1' }} />
                  ))}
                </div>
              )}
            </div>
            <div>
              <span style={{ padding: '4px 10px', borderRadius: '999px', background: '#EFF6FF', color: '#1D4ED8', fontSize: '12px', fontWeight: 700 }}>{selectedProduct.categoryName}</span>
              <h2 style={{ margin: '10px 0 6px', color: '#0F172A' }}>{selectedProduct.title}</h2>
              <div style={{ fontSize: '22px', fontWeight: 800, color: '#EA580C', marginBottom: '10px' }}>
                ₹{Math.max(0, Number(selectedProduct.sellingPrice || 0) - Number(selectedProduct.discount || 0)).toLocaleString('en-IN')}
                {selectedProduct.discount > 0 && (
                  <span style={{ fontSize: '14px', color: '#94A3B8', textDecoration: 'line-through', marginLeft: '10px' }}>
                    ₹{Number(selectedProduct.sellingPrice).toLocaleString('en-IN')}
                  </span>
                )}
              </div>
              <div style={{ fontSize: '13px', color: selectedProduct.stock > 0 ? '#16A34A' : '#DC2626', fontWeight: 600, marginBottom: '12px' }}>
                {selectedProduct.stock > 0 ? `In Stock (${selectedProduct.stock} available)` : 'Out of Stock'}
              </div>
              <p style={{ fontSize: '14px', color: '#334155', lineHeight: 1.6 }}>{selectedProduct.description}</p>
              {selectedProduct.specifications && (
                <div style={{ background: '#F8FAFC', padding: '12px', borderRadius: '8px', fontSize: '13px', marginBottom: '14px' }}>
                  <strong>Specifications:</strong> {selectedProduct.specifications}
                </div>
              )}
              {selectedProduct.stock > 0 && (
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginTop: '14px' }}>
                  <input type="number" min="1" max={selectedProduct.stock} value={qty} onChange={(e) => setQty(Math.max(1, Math.min(selectedProduct.stock, Number(e.target.value) || 1)))} style={{ width: '70px', padding: '9px', borderRadius: '8px', border: '1px solid #CBD5E1' }} />
                  <button type="button" onClick={() => addToCart(selectedProduct, qty)} style={{ padding: '10px 18px', borderRadius: '8px', border: '1px solid #F97316', background: '#FFF7ED', color: '#C2410C', fontWeight: 700, cursor: 'pointer' }}>Add to Cart</button>
                  <button type="button" onClick={() => handleBuyNow(selectedProduct, qty)} style={{ padding: '10px 20px', borderRadius: '8px', border: 'none', background: '#F97316', color: '#FFFFFF', fontWeight: 700, cursor: 'pointer' }}>Buy Now</button>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : tab === 'store' ? (
        <div>
          {banners.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px', marginBottom: '18px' }}>
              {banners.map((b) => (
                <div key={b._id} onClick={() => b.targetCategory && setSelectedCategory(b.targetCategory)} style={{ background: 'linear-gradient(135deg, #F97316 0%, #EA580C 100%)', borderRadius: '12px', padding: '18px', color: '#FFFFFF', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '17px' }}>{b.title}</div>
                    {b.subtitle && <div style={{ fontSize: '12.5px', opacity: 0.9 }}>{b.subtitle}</div>}
                  </div>
                  {b.image && <img src={resolveImg(b.image)} alt="" style={{ width: '64px', height: '64px', objectFit: 'cover', borderRadius: '8px' }} />}
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button type="button" onClick={() => setSelectedCategory('All')} style={catPillStyle(selectedCategory === 'All')}>All</button>
              {categories.map((c) => (
                <button key={c._id} type="button" onClick={() => setSelectedCategory(c.name)} style={catPillStyle(selectedCategory === c.name)}>
                  {c.icon} {c.name}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products..." style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px' }} />
              <select value={sort} onChange={(e) => setSort(e.target.value)} style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px' }}>
                <option value="featured">Featured</option>
                <option value="newest">Newest</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
            </div>
          </div>

          {loading ? (
            <p style={{ textAlign: 'center', color: '#64748B', padding: '32px' }}>Loading products...</p>
          ) : products.length === 0 ? (
            <div style={{ background: '#FFFFFF', borderRadius: '14px', padding: '40px', textAlign: 'center', color: '#64748B', border: '1px solid #E2E8F0' }}>
              No products available in this category yet.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '18px' }}>
              {products.map((p) => (
                <div key={p._id} style={{ background: '#FFFFFF', borderRadius: '14px', border: '1px solid #E2E8F0', overflow: 'hidden', display: 'flex', flexDirection: 'column', boxShadow: '0 4px 12px rgba(15,23,42,0.05)' }}>
                  <div onClick={() => { setSelectedProduct(p); setActiveImgIdx(0); setQty(1); }} style={{ height: '170px', background: '#F1F5F9', cursor: 'pointer', position: 'relative' }}>
                    {p.images?.[0] ? (
                      <img src={resolveImg(p.images[0])} alt={p.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8' }}>No Image</div>
                    )}
                    <span style={{ position: 'absolute', top: '10px', left: '10px', padding: '3px 9px', borderRadius: '999px', background: 'rgba(15,23,42,0.78)', color: '#FFF', fontSize: '11px', fontWeight: 600 }}>{p.categoryName}</span>
                  </div>
                  <div style={{ padding: '14px', flex: 1, display: 'flex', flexDirection: 'column' }}>
                    <h4 style={{ margin: '0 0 4px', fontSize: '15.5px', color: '#0F172A' }}>{p.title}</h4>
                    <div style={{ fontSize: '12px', color: '#64748B', marginBottom: '8px' }}>Stock: {p.stock}</div>
                    <div style={{ fontSize: '18px', fontWeight: 800, color: '#EA580C', marginTop: 'auto', marginBottom: '10px' }}>
                      ₹{Math.max(0, Number(p.sellingPrice || 0) - Number(p.discount || 0)).toLocaleString('en-IN')}
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button type="button" onClick={() => { setSelectedProduct(p); setActiveImgIdx(0); setQty(1); }} style={{ flex: 1, padding: '7px', borderRadius: '7px', border: '1px solid #CBD5E1', background: '#FFF', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}>Details</button>
                      <button type="button" disabled={p.stock < 1} onClick={() => addToCart(p, 1)} style={{ flex: 1, padding: '7px', borderRadius: '7px', border: 'none', background: p.stock > 0 ? '#F97316' : '#CBD5E1', color: '#FFF', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}>Add</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : tab === 'orders' ? (
        <div style={{ background: '#FFFFFF', borderRadius: '14px', padding: '20px', border: '1px solid #E2E8F0', overflowX: 'auto' }}>
          <h3 style={{ margin: '0 0 14px' }}>My Orders</h3>
          {orders.length === 0 ? (
            <p style={{ color: '#64748B' }}>No orders placed yet.</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: '#F8FAFC', textAlign: 'left', color: '#475569' }}>
                  <th style={thStyle}>Order ID</th>
                  <th style={thStyle}>Items</th>
                  <th style={thStyle}>Amount</th>
                  <th style={thStyle}>Payment</th>
                  <th style={thStyle}>Status</th>
                  <th style={thStyle}>Tracking</th>
                  <th style={thStyle}>Date</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o._id} style={{ borderTop: '1px solid #E2E8F0' }}>
                    <td style={tdStyle}><strong>{o.orderId}</strong></td>
                    <td style={tdStyle}>{(o.items || []).map((i) => `${i.title} × ${i.quantity}`).join(', ')}</td>
                    <td style={tdStyle}><strong>₹{Number(o.finalAmount || 0).toFixed(2)}</strong></td>
                    <td style={tdStyle}>{o.paymentStatus}</td>
                    <td style={tdStyle}><strong>{o.orderStatus}</strong></td>
                    <td style={tdStyle}>{o.courierName ? `${o.courierName}: ${o.trackingId}` : '—'}</td>
                    <td style={tdStyle}>{new Date(o.createdAt).toLocaleDateString('en-GB')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : tab === 'sell' ? (
        <div style={{ background: '#FFFFFF', borderRadius: '14px', padding: '24px', border: '1px solid #E2E8F0', maxWidth: '760px' }}>
          <h3 style={{ margin: '0 0 14px' }}>Sell With Us — Submit Product for Approval</h3>
          <form onSubmit={handleSubmitSellRequest}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div><label style={labelStyle}>Product Name *</label><input type="text" required value={sellForm.productName} onChange={(e) => setSellForm({ ...sellForm, productName: e.target.value })} style={inputStyle} /></div>
              <div>
                <label style={labelStyle}>Category *</label>
                <select value={sellForm.category} onChange={(e) => setSellForm({ ...sellForm, category: e.target.value })} style={inputStyle}>
                  {categories.map((c) => <option key={c._id} value={c.name}>{c.name}</option>)}
                </select>
              </div>
              <div><label style={labelStyle}>Expected Selling Price (₹) *</label><input type="number" min="0" required value={sellForm.expectedPrice} onChange={(e) => setSellForm({ ...sellForm, expectedPrice: e.target.value })} style={inputStyle} /></div>
              <div><label style={labelStyle}>Available Stock *</label><input type="number" min="1" required value={sellForm.stock} onChange={(e) => setSellForm({ ...sellForm, stock: e.target.value })} style={inputStyle} /></div>
              <div><label style={labelStyle}>Contact Details *</label><input type="text" required value={sellForm.contactDetails} onChange={(e) => setSellForm({ ...sellForm, contactDetails: e.target.value })} placeholder="Mobile / Email" style={inputStyle} /></div>
              <div><label style={labelStyle}>Product Images</label><input type="file" accept="image/*" multiple onChange={(e) => setSellImages(Array.from(e.target.files || []))} style={inputStyle} /></div>
            </div>
            <div style={{ marginTop: '12px' }}><label style={labelStyle}>Description</label><textarea rows={3} value={sellForm.description} onChange={(e) => setSellForm({ ...sellForm, description: e.target.value })} style={inputStyle} /></div>
            <div style={{ marginTop: '12px' }}><label style={labelStyle}>Specifications</label><textarea rows={2} value={sellForm.specifications} onChange={(e) => setSellForm({ ...sellForm, specifications: e.target.value })} style={inputStyle} /></div>
            <button type="submit" disabled={submittingSell} style={{ marginTop: '16px', padding: '10px 24px', borderRadius: '8px', border: 'none', background: '#F97316', color: '#FFF', fontWeight: 700, cursor: 'pointer' }}>
              {submittingSell ? 'Submitting...' : 'Submit for Admin Approval'}
            </button>
          </form>
        </div>
      ) : (
        <div style={{ background: '#FFFFFF', borderRadius: '14px', padding: '20px', border: '1px solid #E2E8F0', overflowX: 'auto' }}>
          <h3 style={{ margin: '0 0 14px' }}>My Sell Requests</h3>
          {sellRequests.length === 0 ? (
            <p style={{ color: '#64748B' }}>No sell requests submitted yet.</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: '#F8FAFC', textAlign: 'left', color: '#475569' }}>
                  <th style={thStyle}>Request ID</th>
                  <th style={thStyle}>Product</th>
                  <th style={thStyle}>Expected Price</th>
                  <th style={thStyle}>Stock</th>
                  <th style={thStyle}>Admin Commission</th>
                  <th style={thStyle}>Retailer Payout</th>
                  <th style={thStyle}>Status</th>
                  <th style={thStyle}>Admin Remarks</th>
                </tr>
              </thead>
              <tbody>
                {sellRequests.map((sr) => (
                  <tr key={sr._id} style={{ borderTop: '1px solid #E2E8F0' }}>
                    <td style={tdStyle}><strong>{sr.requestId}</strong></td>
                    <td style={tdStyle}>{sr.productName}</td>
                    <td style={tdStyle}>₹{Number(sr.expectedPrice || 0).toFixed(2)}</td>
                    <td style={tdStyle}>{sr.stock}</td>
                    <td style={tdStyle}>
                      {sr.status === 'Published' || sr.status === 'Approved'
                        ? `₹${Number(sr.adminCommissionAmount || 0).toFixed(2)}`
                        : '—'}
                    </td>
                    <td style={tdStyle}>
                      {sr.status === 'Published' || sr.status === 'Approved'
                        ? <strong style={{ color: '#065F46' }}>₹{Number(sr.retailerPayout || 0).toFixed(2)}</strong>
                        : '—'}
                    </td>
                    <td style={tdStyle}><strong>{sr.status}</strong></td>
                    <td style={tdStyle}>{sr.adminRemarks || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
      {tab === 'earnings' && (
        <div style={{ display: 'grid', gap: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', textAlign: 'left' }}>
            <div style={{ background: '#FFFFFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Gross Sales</div>
              <div style={{ fontSize: '24px', fontWeight: 800, color: '#1E3A8A', marginTop: '6px' }}>₹{Number(earnings.grossSales || 0).toLocaleString('en-IN')}</div>
            </div>
            <div style={{ background: '#FFFFFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Admin Commission</div>
              <div style={{ fontSize: '24px', fontWeight: 800, color: '#B45309', marginTop: '6px' }}>₹{Number(earnings.totalCommission || 0).toLocaleString('en-IN')}</div>
            </div>
            <div style={{ background: '#FFFFFF', padding: '18px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Net Retailer Earnings</div>
              <div style={{ fontSize: '24px', fontWeight: 800, color: '#065F46', marginTop: '6px' }}>₹{Number(earnings.netEarnings || 0).toLocaleString('en-IN')}</div>
            </div>
          </div>

          <div style={{ background: '#FFFFFF', borderRadius: '14px', padding: '20px', border: '1px solid #E2E8F0', overflowX: 'auto' }}>
            <h3 style={{ margin: '0 0 14px' }}>Earnings Transaction History</h3>
            {(earnings.transactions || []).length === 0 ? (
              <p style={{ color: '#64748B', margin: 0 }}>No settled sales earnings recorded yet.</p>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead>
                  <tr style={{ background: '#F8FAFC', textAlign: 'left', color: '#475569' }}>
                    <th style={thStyle}>Order ID</th>
                    <th style={thStyle}>Date</th>
                    <th style={thStyle}>Product</th>
                    <th style={thStyle}>Qty</th>
                    <th style={thStyle}>Gross Amount</th>
                    <th style={thStyle}>Admin Commission</th>
                    <th style={thStyle}>Retailer Payout</th>
                    <th style={thStyle}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {earnings.transactions.map((tx, idx) => (
                    <tr key={`${tx.orderId}-${idx}`} style={{ borderTop: '1px solid #E2E8F0' }}>
                      <td style={tdStyle}><strong>{tx.orderId}</strong></td>
                      <td style={tdStyle}>{tx.orderDate ? new Date(tx.orderDate).toLocaleDateString('en-IN') : '—'}</td>
                      <td style={tdStyle}>{tx.productTitle}</td>
                      <td style={tdStyle}>{tx.quantity}</td>
                      <td style={tdStyle}>₹{Number(tx.grossAmount || 0).toFixed(2)}</td>
                      <td style={tdStyle}>₹{Number(tx.adminCommission || 0).toFixed(2)}</td>
                      <td style={tdStyle}><strong style={{ color: '#065F46' }}>₹{Number(tx.retailerPayout || 0).toFixed(2)}</strong></td>
                      <td style={tdStyle}>{tx.orderStatus}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Cart & Checkout Modal */}

      {/* Cart & Checkout Modal */}
      {showCart && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '16px' }}>
          <div style={{ background: '#FFFFFF', borderRadius: '14px', maxWidth: '540px', width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: '22px', color: '#0F172A' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ margin: 0 }}>Shopping Cart &amp; Checkout</h3>
              <button type="button" onClick={() => setShowCart(false)} style={{ border: 'none', background: 'transparent', fontSize: '20px', cursor: 'pointer' }}>×</button>
            </div>
            {cart.length === 0 ? (
              <p style={{ color: '#64748B' }}>Your cart is empty.</p>
            ) : (
              <form onSubmit={handleCheckout}>
                {cart.map((item) => (
                  <div key={item.productId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid #E2E8F0', fontSize: '13px' }}>
                    <div><strong>{item.product.title}</strong> × {item.quantity}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span>₹{(Math.max(0, item.product.sellingPrice - (item.product.discount || 0)) * item.quantity).toFixed(2)}</span>
                      <button type="button" onClick={() => setCart(cart.filter((c) => c.productId !== item.productId))} style={{ border: 'none', background: '#FEE2E2', color: '#DC2626', borderRadius: '4px', padding: '2px 6px', cursor: 'pointer' }}>×</button>
                    </div>
                  </div>
                ))}
                <div style={{ marginTop: '12px', fontWeight: 800, fontSize: '16px', textAlign: 'right' }}>
                  Total Payable: ₹{cartTotal.toFixed(2)}
                </div>
                <div style={{ marginTop: '12px' }}>
                  <label style={labelStyle}>Delivery Address *</label>
                  <textarea rows={2} required value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.target.value)} placeholder="Enter complete delivery address" style={inputStyle} />
                </div>
                <button type="submit" disabled={checkingOut} style={{ marginTop: '14px', width: '100%', padding: '11px', borderRadius: '8px', border: 'none', background: '#F97316', color: '#FFF', fontWeight: 700, cursor: 'pointer' }}>
                  {checkingOut ? 'Processing...' : `Pay ₹${cartTotal.toFixed(2)} via MB Mitra Wallet`}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const navBtnStyle = (active) => ({
  padding: '8px 14px',
  borderRadius: '8px',
  border: 'none',
  cursor: 'pointer',
  fontWeight: 600,
  fontSize: '12.5px',
  background: active ? '#F97316' : 'rgba(255,255,255,0.16)',
  color: '#FFFFFF',
});

const catPillStyle = (active) => ({
  padding: '7px 14px',
  borderRadius: '999px',
  border: active ? 'none' : '1px solid #CBD5E1',
  background: active ? '#F97316' : '#FFFFFF',
  color: active ? '#FFFFFF' : '#334155',
  fontWeight: 600,
  fontSize: '12.5px',
  cursor: 'pointer',
});

const thStyle = { padding: '10px 12px', fontWeight: 600, whiteSpace: 'nowrap' };
const tdStyle = { padding: '10px 12px', verticalAlign: 'middle' };
const labelStyle = { display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '4px' };
const inputStyle = { width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' };
