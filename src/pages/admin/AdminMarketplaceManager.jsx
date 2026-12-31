import React, { useState, useEffect, useCallback } from 'react';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000';
const ORDER_STATUSES = [
  'Pending Payment',
  'Payment Confirmed',
  'Processing',
  'Packed',
  'Dispatched',
  'Shipped',
  'Delivered',
  'Cancelled',
  'Refund Pending',
  'Refunded',
];

export default function AdminMarketplaceManager() {
  const [tab, setTab] = useState('dashboard'); // 'dashboard'|'products'|'categories'|'sellRequests'|'orders'|'commissions'|'banners'
  const [stats, setStats] = useState({});
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [sellRequests, setSellRequests] = useState([]);
  const [orders, setOrders] = useState([]);
  const [commissions, setCommissions] = useState([]);
  const [banners, setBanners] = useState([]);

  const [prodForm, setProdForm] = useState({
    title: '',
    sku: '',
    categoryName: 'Print & Stationery',
    subcategoryName: '',
    purchasePrice: '',
    sellingPrice: '',
    discount: '0',
    stock: '',
    minStockLevel: '5',
    description: '',
    specifications: '',
  });
  const [prodImages, setProdImages] = useState([]);
  const [catForm, setCatForm] = useState({ name: '', icon: '🛍️', subcategories: '' });
  const [reviewReq, setReviewReq] = useState(null);
  const [editingProduct, setEditingProduct] = useState(null);
  const [editProdForm, setEditProdForm] = useState({
    title: '',
    categoryName: '',
    sellingPrice: '',
    stock: '',
    description: '',
    specifications: '',
    isActive: true,
    isFeatured: false,
  });
  const [reviewData, setReviewData] = useState({
    finalListingPrice: '',
    commissionType: 'percentage',
    commissionValue: '0',
    stock: '',
    adminRemarks: '',
  });
  const [editOrder, setEditOrder] = useState(null);
  const [orderForm, setOrderForm] = useState({ orderStatus: 'Processing', courierName: '', trackingId: '', remark: '' });
  const [commForm, setCommForm] = useState({ name: '', categoryName: 'All', commissionType: 'percentage', commissionValue: '' });
  const [bannerForm, setBannerForm] = useState({ title: '', subtitle: '', targetCategory: '' });
  const [bannerFile, setBannerFile] = useState(null);

  const fetchAll = useCallback(async () => {
    try {
      const [sRes, pRes, cRes, srRes, oRes, cmRes, bRes] = await Promise.all([
        fetch(`${API_BASE}/api/marketplace/admin/stats`),
        fetch(`${API_BASE}/api/marketplace/admin/products`),
        fetch(`${API_BASE}/api/marketplace/admin/categories`),
        fetch(`${API_BASE}/api/marketplace/admin/sell-requests`),
        fetch(`${API_BASE}/api/marketplace/admin/orders`),
        fetch(`${API_BASE}/api/marketplace/admin/commissions`),
        fetch(`${API_BASE}/api/marketplace/admin/banners`),
      ]);
      const [s, p, c, sr, o, cm, b] = await Promise.all([
        sRes.json(),
        pRes.json(),
        cRes.json(),
        srRes.json(),
        oRes.json(),
        cmRes.json(),
        bRes.json(),
      ]);
      if (s.success) setStats(s.data || {});
      if (p.success) setProducts(p.data || []);
      if (c.success) setCategories(c.data || []);
      if (sr.success) setSellRequests(sr.data || []);
      if (o.success) setOrders(o.data || []);
      if (cm.success) setCommissions(cm.data || []);
      if (b.success) setBanners(b.data || []);
    } catch (err) {
      console.error('Admin marketplace fetch error:', err);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleAddProduct = async (e) => {
    e.preventDefault();
    const fd = new FormData();
    Object.entries(prodForm).forEach(([k, v]) => fd.append(k, v));
    prodImages.forEach((f) => fd.append('images', f));
    const res = await fetch(`${API_BASE}/api/marketplace/admin/products`, { method: 'POST', body: fd });
    const data = await res.json();
    if (data.success) {
      setProdForm({ title: '', sku: '', categoryName: 'Print & Stationery', subcategoryName: '', purchasePrice: '', sellingPrice: '', discount: '0', stock: '', minStockLevel: '5', description: '', specifications: '' });
      setProdImages([]);
      fetchAll();
    }
  };

  const handleReviewSell = async (action) => {
    if (!reviewReq) return;
    const response = await fetch(`${API_BASE}/api/marketplace/admin/sell-requests/${reviewReq._id}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...reviewData }),
    });
    const data = await response.json();
    if (!response.ok || !data.success) {
      window.alert(data.message || 'Unable to update sell request.');
      return;
    }
    setReviewReq(null);
    fetchAll();
  };

  const handleUpdateProduct = async (event) => {
    event.preventDefault();
    if (!editingProduct) return;
    const response = await fetch(`${API_BASE}/api/marketplace/admin/products/${editingProduct._id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editProdForm),
    });
    const data = await response.json();
    if (!response.ok || !data.success) {
      window.alert(data.message || 'Unable to update product.');
      return;
    }
    setEditingProduct(null);
    fetchAll();
  };

  const handleUpdateOrder = async (e) => {
    e.preventDefault();
    if (!editOrder) return;
    await fetch(`${API_BASE}/api/marketplace/admin/orders/${editOrder._id}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(orderForm),
    });
    setEditOrder(null);
    fetchAll();
  };

  return (
    <div style={{ padding: '20px', maxHeight: 'calc(100vh - 120px)', overflowY: 'auto', color: '#0F172A' }}>
      <div style={{ background: 'linear-gradient(135deg, #0A4BB5 0%, #1D4ED8 60%, #1E3A8A 100%)', borderRadius: '14px', padding: '18px 22px', color: '#FFF', marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '20px', color: '#FFF' }}>🛒 Buy &amp; Sell Marketplace (Admin)</h2>
          <p style={{ margin: '3px 0 0', fontSize: '12.5px', opacity: 0.88 }}>Manage products, categories, retailer sell requests, orders, commissions, and banners.</p>
        </div>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {[
            ['dashboard', 'Dashboard'],
            ['products', `Products (${products.length})`],
            ['categories', 'Categories'],
            ['sellRequests', `Sell Requests (${sellRequests.length})`],
            ['orders', `Orders (${orders.length})`],
            ['commissions', 'Commissions'],
            ['banners', 'Banners'],
          ].map(([id, label]) => (
            <button key={id} type="button" onClick={() => setTab(id)} style={{ padding: '7px 12px', borderRadius: '8px', border: 'none', cursor: 'pointer', fontSize: '12px', fontWeight: 600, background: tab === id ? '#F97316' : 'rgba(255,255,255,0.16)', color: '#FFF' }}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'dashboard' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px' }}>
          {[
            ['Total Products', stats.totalProducts ?? 0],
            ['Active Products', stats.activeProducts ?? 0],
            ['Low Stock Alerts', stats.lowStockProducts ?? 0],
            ['Pending Sell Requests', stats.pendingSellRequests ?? 0],
            ['Total Orders', stats.totalOrders ?? 0],
            ['Pending Orders', stats.pendingOrders ?? 0],
            ['Total Revenue', `₹${Number(stats.totalRevenue || 0).toLocaleString('en-IN')}`],
          ].map(([label, val]) => (
            <div key={label} style={{ background: '#FFF', padding: '18px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
              <div style={{ fontSize: '12px', color: '#64748B', fontWeight: 600 }}>{label}</div>
              <div style={{ fontSize: '24px', fontWeight: 800, color: '#0F172A', marginTop: '6px' }}>{val}</div>
            </div>
          ))}
        </div>
      )}

      {tab === 'products' && (
        <div style={{ display: 'grid', gap: '16px' }}>
          <form onSubmit={handleAddProduct} style={{ background: '#FFF', padding: '18px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
            <h4 style={{ margin: '0 0 12px' }}>+ Add New Product</h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
              <input type="text" required placeholder="Product Title *" value={prodForm.title} onChange={(e) => setProdForm({ ...prodForm, title: e.target.value })} style={inp} />
              <input type="text" placeholder="SKU" value={prodForm.sku} onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })} style={inp} />
              <select value={prodForm.categoryName} onChange={(e) => setProdForm({ ...prodForm, categoryName: e.target.value })} style={inp}>
                {categories.map((c) => <option key={c._id} value={c.name}>{c.name}</option>)}
              </select>
              <input type="number" required min="0" placeholder="Selling Price (₹) *" value={prodForm.sellingPrice} onChange={(e) => setProdForm({ ...prodForm, sellingPrice: e.target.value })} style={inp} />
              <input type="number" min="0" placeholder="Purchase Price (₹)" value={prodForm.purchasePrice} onChange={(e) => setProdForm({ ...prodForm, purchasePrice: e.target.value })} style={inp} />
              <input type="number" min="0" placeholder="Discount (₹)" value={prodForm.discount} onChange={(e) => setProdForm({ ...prodForm, discount: e.target.value })} style={inp} />
              <input type="number" required min="0" placeholder="Stock *" value={prodForm.stock} onChange={(e) => setProdForm({ ...prodForm, stock: e.target.value })} style={inp} />
              <input type="file" accept="image/*" multiple onChange={(e) => setProdImages(Array.from(e.target.files || []))} style={inp} />
            </div>
            <textarea rows={2} placeholder="Description" value={prodForm.description} onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })} style={{ ...inp, marginTop: '10px' }} />
            <button type="submit" style={{ ...btnPrim, marginTop: '10px' }}>Save Product</button>
          </form>

          <div style={{ background: '#FFF', borderRadius: '12px', border: '1px solid #E2E8F0', overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead><tr style={{ background: '#F8FAFC' }}><th style={th}>Title</th><th style={th}>Seller</th><th style={th}>Category</th><th style={th}>Price</th><th style={th}>Stock</th><th style={th}>Action</th></tr></thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p._id} style={{ borderTop: '1px solid #E2E8F0' }}>
                    <td style={td}><strong>{p.title}</strong></td>
                    <td style={td}>{p.sellerName} ({p.sellerType})</td>
                    <td style={td}>{p.categoryName}</td>
                    <td style={td}>₹{p.sellingPrice}</td>
                    <td style={td}>{p.stock}</td>
                    <td style={td}>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProduct(p);
                            setEditProdForm({
                              title: p.title || '',
                              categoryName: p.categoryName || '',
                              sellingPrice: String(p.sellingPrice ?? 0),
                              stock: String(p.stock ?? 0),
                              description: p.description || '',
                              specifications: p.specifications || '',
                              isActive: p.isActive !== false,
                              isFeatured: Boolean(p.isFeatured),
                            });
                          }}
                          style={{ background: '#EFF6FF', color: '#1E3A8A', border: '1px solid #BFDBFE', borderRadius: '6px', padding: '4px 10px', cursor: 'pointer', fontWeight: 600 }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const response = await fetch(`${API_BASE}/api/marketplace/admin/products/${p._id}`, {
                              method: 'PUT',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ isActive: p.isActive === false }),
                            });
                            const data = await response.json();
                            if (!response.ok || !data.success) {
                              window.alert(data.message || 'Unable to update product status.');
                              return;
                            }
                            fetchAll();
                          }}
                          style={{ background: p.isActive !== false ? '#ECFDF5' : '#F1F5F9', color: p.isActive !== false ? '#065F46' : '#475569', border: 'none', borderRadius: '6px', padding: '4px 10px', cursor: 'pointer', fontWeight: 600 }}
                        >
                          {p.isActive !== false ? 'Active' : 'Inactive'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const response = await fetch(`${API_BASE}/api/marketplace/admin/products/${p._id}`, { method: 'DELETE' });
                            const data = await response.json();
                            if (!response.ok) {
                              window.alert(data.message || 'Unable to delete product.');
                              return;
                            }
                            fetchAll();
                          }}
                          style={{ background: '#FEE2E2', color: '#DC2626', border: 'none', borderRadius: '6px', padding: '4px 10px', cursor: 'pointer' }}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'categories' && (
        <div style={{ display: 'grid', gap: '16px' }}>
          <form onSubmit={async (e) => { e.preventDefault(); await fetch(`${API_BASE}/api/marketplace/admin/categories`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(catForm) }); setCatForm({ name: '', icon: '🛍️', subcategories: '' }); fetchAll(); }} style={{ background: '#FFF', padding: '16px', borderRadius: '12px', border: '1px solid #E2E8F0', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <input type="text" required placeholder="Category Name" value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} style={{ ...inp, flex: 1 }} />
            <input type="text" placeholder="Icon (e.g. 🖨️)" value={catForm.icon} onChange={(e) => setCatForm({ ...catForm, icon: e.target.value })} style={{ ...inp, width: '100px' }} />
            <input type="text" placeholder="Subcategories (comma separated)" value={catForm.subcategories} onChange={(e) => setCatForm({ ...catForm, subcategories: e.target.value })} style={{ ...inp, flex: 1 }} />
            <button type="submit" style={btnPrim}>Add Category</button>
          </form>
          <div style={{ background: '#FFF', borderRadius: '12px', border: '1px solid #E2E8F0', padding: '16px' }}>
            {categories.map((c) => (
              <div key={c._id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #F1F5F9' }}>
                <span>{c.icon} <strong>{c.name}</strong> ({(c.subcategories || []).join(', ')})</span>
                <button type="button" onClick={async () => { await fetch(`${API_BASE}/api/marketplace/admin/categories/${c._id}`, { method: 'DELETE' }); fetchAll(); }} style={{ background: '#FEE2E2', color: '#DC2626', border: 'none', borderRadius: '6px', padding: '3px 8px', cursor: 'pointer' }}>Delete</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'sellRequests' && (
        <div style={{ background: '#FFF', borderRadius: '12px', border: '1px solid #E2E8F0', overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead><tr style={{ background: '#F8FAFC' }}><th style={th}>Request ID</th><th style={th}>Retailer</th><th style={th}>Product</th><th style={th}>Expected</th><th style={th}>Stock</th><th style={th}>Status</th><th style={th}>Action</th></tr></thead>
            <tbody>
              {sellRequests.map((sr) => (
                <tr key={sr._id} style={{ borderTop: '1px solid #E2E8F0' }}>
                  <td style={td}><strong>{sr.requestId}</strong></td>
                  <td style={td}>{sr.retailerName} ({sr.userId})</td>
                  <td style={td}>{sr.productName}</td>
                  <td style={td}>₹{sr.expectedPrice}</td>
                  <td style={td}>{sr.stock}</td>
                  <td style={td}><strong>{sr.status}</strong></td>
                  <td style={td}>
                    <button type="button" onClick={() => { setReviewReq(sr); setReviewData({ finalListingPrice: String(sr.expectedPrice), commissionType: 'percentage', commissionValue: '0', stock: String(sr.stock), adminRemarks: sr.adminRemarks || '' }); }} style={btnPrim}>Review</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'orders' && (
        <div style={{ background: '#FFF', borderRadius: '12px', border: '1px solid #E2E8F0', overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead><tr style={{ background: '#F8FAFC' }}><th style={th}>Order ID</th><th style={th}>Retailer</th><th style={th}>Amount</th><th style={th}>Payment</th><th style={th}>Status</th><th style={th}>Tracking</th><th style={th}>Action</th></tr></thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o._id} style={{ borderTop: '1px solid #E2E8F0' }}>
                  <td style={td}><strong>{o.orderId}</strong></td>
                  <td style={td}>{o.retailerName} ({o.userId})</td>
                  <td style={td}>₹{o.finalAmount}</td>
                  <td style={td}>{o.paymentStatus}</td>
                  <td style={td}><strong>{o.orderStatus}</strong></td>
                  <td style={td}>{o.courierName ? `${o.courierName} - ${o.trackingId}` : '—'}</td>
                  <td style={td}><button type="button" onClick={() => { setEditOrder(o); setOrderForm({ orderStatus: o.orderStatus, courierName: o.courierName || '', trackingId: o.trackingId || '', remark: '' }); }} style={btnPrim}>Manage</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'commissions' && (
        <div style={{ display: 'grid', gap: '16px' }}>
          <form onSubmit={async (e) => { e.preventDefault(); await fetch(`${API_BASE}/api/marketplace/admin/commissions`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...commForm, commissionValue: Number(commForm.commissionValue) }) }); setCommForm({ name: '', categoryName: 'All', commissionType: 'percentage', commissionValue: '' }); fetchAll(); }} style={{ background: '#FFF', padding: '16px', borderRadius: '12px', border: '1px solid #E2E8F0', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <input type="text" required placeholder="Rule Name" value={commForm.name} onChange={(e) => setCommForm({ ...commForm, name: e.target.value })} style={inp} />
            <select value={commForm.commissionType} onChange={(e) => setCommForm({ ...commForm, commissionType: e.target.value })} style={inp}>
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed (₹)</option>
            </select>
            <input type="number" required min="0" placeholder="Value" value={commForm.commissionValue} onChange={(e) => setCommForm({ ...commForm, commissionValue: e.target.value })} style={inp} />
            <button type="submit" style={btnPrim}>Add Rule</button>
          </form>
          <div style={{ background: '#FFF', padding: '16px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
            {commissions.map((c) => (
              <div key={c._id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #F1F5F9' }}>
                <span><strong>{c.name}</strong> — {c.commissionValue}{c.commissionType === 'percentage' ? '%' : ' ₹'}</span>
                <button type="button" onClick={async () => { await fetch(`${API_BASE}/api/marketplace/admin/commissions/${c._id}`, { method: 'DELETE' }); fetchAll(); }} style={{ background: '#FEE2E2', color: '#DC2626', border: 'none', borderRadius: '6px', padding: '3px 8px', cursor: 'pointer' }}>Delete</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'banners' && (
        <div style={{ display: 'grid', gap: '16px' }}>
          <form onSubmit={async (e) => { e.preventDefault(); const fd = new FormData(); fd.append('title', bannerForm.title); fd.append('subtitle', bannerForm.subtitle); fd.append('targetCategory', bannerForm.targetCategory); if (bannerFile) fd.append('image', bannerFile); await fetch(`${API_BASE}/api/marketplace/admin/banners`, { method: 'POST', body: fd }); setBannerForm({ title: '', subtitle: '', targetCategory: '' }); setBannerFile(null); fetchAll(); }} style={{ background: '#FFF', padding: '16px', borderRadius: '12px', border: '1px solid #E2E8F0', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <input type="text" required placeholder="Banner Title" value={bannerForm.title} onChange={(e) => setBannerForm({ ...bannerForm, title: e.target.value })} style={inp} />
            <input type="text" placeholder="Subtitle" value={bannerForm.subtitle} onChange={(e) => setBannerForm({ ...bannerForm, subtitle: e.target.value })} style={inp} />
            <input type="file" accept="image/*" onChange={(e) => setBannerFile(e.target.files?.[0] || null)} style={inp} />
            <button type="submit" style={btnPrim}>Add Banner</button>
          </form>
          <div style={{ background: '#FFF', padding: '16px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
            {banners.map((b) => (
              <div key={b._id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #F1F5F9' }}>
                <span><strong>{b.title}</strong> — {b.subtitle}</span>
                <button type="button" onClick={async () => { await fetch(`${API_BASE}/api/marketplace/admin/banners/${b._id}`, { method: 'DELETE' }); fetchAll(); }} style={{ background: '#FEE2E2', color: '#DC2626', border: 'none', borderRadius: '6px', padding: '3px 8px', cursor: 'pointer' }}>Delete</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {reviewReq && (() => {
        const salePrice = Number(reviewData.finalListingPrice || 0);
        const commissionValue = Number(reviewData.commissionValue || 0);
        const adminCommission = reviewData.commissionType === 'fixed'
          ? Math.min(commissionValue, salePrice)
          : Number(((salePrice * commissionValue) / 100).toFixed(2));
        const retailerPayout = Number(Math.max(0, salePrice - adminCommission).toFixed(2));
        return (
        <div style={backdrop}>
          <div style={modal}>
            <h3 style={{ marginTop: 0, color: '#1E3A8A' }}>Review Sell Request — {reviewReq.requestId}</h3>
            <p style={{ fontSize: '13px', margin: '0 0 12px' }}>
              <strong>{reviewReq.productName}</strong> ({reviewReq.category}) by <strong>{reviewReq.retailerName}</strong> ({reviewReq.userId})
            </p>
            <div style={{ display: 'grid', gap: '10px' }}>
              <input type="number" min="1" placeholder="Final Listing Price (₹)" value={reviewData.finalListingPrice} onChange={(e) => setReviewData({ ...reviewData, finalListingPrice: e.target.value })} style={inp} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <select value={reviewData.commissionType} onChange={(e) => setReviewData({ ...reviewData, commissionType: e.target.value })} style={inp}>
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed (₹)</option>
                </select>
                <input type="number" min="0" max={reviewData.commissionType === 'percentage' ? 100 : undefined} placeholder="Commission Value" value={reviewData.commissionValue} onChange={(e) => setReviewData({ ...reviewData, commissionValue: e.target.value })} style={inp} />
              </div>
              <div style={{ background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '10px', padding: '10px 12px', fontSize: '12.5px', display: 'grid', gap: '4px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Product Sale Price:</span><strong>₹{salePrice.toLocaleString('en-IN')}</strong></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#B45309' }}><span>Admin Commission:</span><strong>₹{adminCommission.toLocaleString('en-IN')}</strong></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#065F46' }}><span>Retailer Receives:</span><strong>₹{retailerPayout.toLocaleString('en-IN')}</strong></div>
              </div>
              <input type="number" min="0" placeholder="Confirmed Stock" value={reviewData.stock} onChange={(e) => setReviewData({ ...reviewData, stock: e.target.value })} style={inp} />
              <input type="text" placeholder="Admin Remarks" value={reviewData.adminRemarks} onChange={(e) => setReviewData({ ...reviewData, adminRemarks: e.target.value })} style={inp} />
            </div>
            <div style={{ display: 'flex', gap: '8px', marginTop: '14px' }}>
              <button type="button" onClick={() => handleReviewSell('approve')} style={{ ...btnPrim, background: '#16A34A' }}>Approve &amp; Publish</button>
              <button type="button" onClick={() => handleReviewSell('info')} style={{ ...btnPrim, background: '#D97706' }}>Request Additional Info</button>
              <button type="button" onClick={() => handleReviewSell('changes')} style={{ ...btnPrim, background: '#D97706' }}>Request Changes</button>
              <button type="button" onClick={() => handleReviewSell('reject')} style={{ ...btnPrim, background: '#DC2626' }}>Reject</button>
              <button type="button" onClick={() => setReviewReq(null)} style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#FFF' }}>Close</button>
            </div>
          </div>
        </div>
        );
      })()}

      {editingProduct && (
        <div style={backdrop}>
          <div style={modal}>
            <h3 style={{ marginTop: 0, color: '#1E3A8A' }}>Edit Product</h3>
            <form onSubmit={handleUpdateProduct} style={{ display: 'grid', gap: '10px' }}>
              <input type="text" required placeholder="Product Title" value={editProdForm.title} onChange={(e) => setEditProdForm({ ...editProdForm, title: e.target.value })} style={inp} />
              <input type="text" placeholder="Category" value={editProdForm.categoryName} onChange={(e) => setEditProdForm({ ...editProdForm, categoryName: e.target.value })} style={inp} />
              <input type="number" required min="0" placeholder="Selling Price (₹)" value={editProdForm.sellingPrice} onChange={(e) => setEditProdForm({ ...editProdForm, sellingPrice: e.target.value })} style={inp} />
              <input type="number" required min="0" placeholder="Stock" value={editProdForm.stock} onChange={(e) => setEditProdForm({ ...editProdForm, stock: e.target.value })} style={inp} />
              <textarea rows={2} placeholder="Description" value={editProdForm.description} onChange={(e) => setEditProdForm({ ...editProdForm, description: e.target.value })} style={inp} />
              <textarea rows={2} placeholder="Specifications" value={editProdForm.specifications} onChange={(e) => setEditProdForm({ ...editProdForm, specifications: e.target.value })} style={inp} />
              <div style={{ display: 'flex', gap: '14px', fontSize: '13px' }}>
                <label><input type="checkbox" checked={editProdForm.isActive} onChange={(e) => setEditProdForm({ ...editProdForm, isActive: e.target.checked })} /> Active</label>
                <label><input type="checkbox" checked={editProdForm.isFeatured} onChange={(e) => setEditProdForm({ ...editProdForm, isFeatured: e.target.checked })} /> Featured</label>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="submit" style={btnPrim}>Save Changes</button>
                <button type="button" onClick={() => setEditingProduct(null)} style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#FFF' }}>Close</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editOrder && (
        <div style={backdrop}>
          <div style={modal}>
            <h3 style={{ marginTop: 0 }}>Manage Order — {editOrder.orderId}</h3>
            <form onSubmit={handleUpdateOrder} style={{ display: 'grid', gap: '10px' }}>
              <select value={orderForm.orderStatus} onChange={(e) => setOrderForm({ ...orderForm, orderStatus: e.target.value })} style={inp}>
                {ORDER_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
              <input type="text" placeholder="Courier Name" value={orderForm.courierName} onChange={(e) => setOrderForm({ ...orderForm, courierName: e.target.value })} style={inp} />
              <input type="text" placeholder="Tracking ID" value={orderForm.trackingId} onChange={(e) => setOrderForm({ ...orderForm, trackingId: e.target.value })} style={inp} />
              <input type="text" placeholder="Remark" value={orderForm.remark} onChange={(e) => setOrderForm({ ...orderForm, remark: e.target.value })} style={inp} />
              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="submit" style={btnPrim}>Update Order</button>
                <button type="button" onClick={() => setEditOrder(null)} style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#FFF' }}>Close</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const th = { padding: '10px 12px', fontWeight: 600, textAlign: 'left', whiteSpace: 'nowrap' };
const td = { padding: '10px 12px', color: '#0F172A', textAlign: 'left', whiteSpace: 'nowrap' };
const inp = { padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px', boxSizing: 'border-box' };
const btnPrim = { padding: '8px 14px', borderRadius: '8px', border: 'none', background: '#F97316', color: '#FFF', fontWeight: 600, fontSize: '13px', cursor: 'pointer' };
const backdrop = { position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '16px' };
const modal = { background: '#FFF', borderRadius: '14px', maxWidth: '480px', width: '100%', padding: '22px', color: '#0F172A' };
