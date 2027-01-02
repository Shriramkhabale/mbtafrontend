import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Swal from 'sweetalert2';
import './Dashboard.css';
import logoImg from '../../assets/logo.png';
import WalletModal from '../wallet/WalletModal';
import LedgerView from '../ledger/LedgerView';
import PanCardView from '../pancard/PanCardView';
import QuickLinksView from '../quicklinks/QuickLinksView';
import PdfFormView from '../pdfforms/PdfFormView';
import OfflineWorkView from '../offlinework/OfflineWorkView';
import ToolsView from '../tools/ToolsView';
import CrmView from '../crm/CrmView';
import StatusApiView from '../statusapi/StatusApiView';
import SupportTicketView from '../supportticket/SupportTicketView';
import IdeasFeedbackView from '../feedback/IdeasFeedbackView';
import VideoTrainingView from '../training/VideoTrainingView';
import SlidesBannersView from '../banners/SlidesBannersView';
import ReferEarnView from '../referral/ReferEarnView';
import GroupBookingView from '../groupbooking/GroupBookingView';
import HolidayPackagesView from '../holiday/HolidayPackagesView';
import MarketplaceView from '../marketplace/MarketplaceView';
import RetailerProfileModal from './RetailerProfileModal';
import RechargeView from '../recharge/RechargeView';
import JobUpdatesView from '../jobupdates/JobUpdatesView';
import NotificationBell from '../../context/NotificationBell';
import { API_URL } from '../../utils/apiClient';
import { DYNAMIC_LINK_MENUS, findDynamicMenu, getDynamicMenuForSidebarItem } from '../../utils/dynamicLinkMenus';
import { hasUserAccess, getStoredUserPermissions, getPanTabPermissionKey } from '../../utils/userPermissions';
import { resolveEmployeePhotoUrl } from '../../utils/employeePhoto';

// eslint-disable-next-line no-unused-vars
const Toast = Swal.mixin({
  toast: true,
  position: 'top-end',
  showConfirmButton: false,
  timer: 5000,
  timerProgressBar: true
});

const getMenuIcon = (label, url) => {
  if (!label && !url) return null;
  const dyn = (url ? findDynamicMenu(url) : null) || findDynamicMenu(label);
  if (dyn) {
    let colorClass = 'icon-teal';
    if (dyn.key === 'servicesLink') colorClass = 'icon-orange';
    else if (dyn.key === 'jobLinks') colorClass = 'icon-blue';
    else if (dyn.key === 'admitCard') colorClass = 'icon-purple';
    else if (dyn.key === 'formLinks') colorClass = 'icon-teal';
    else if (dyn.key === 'vedioLink') colorClass = 'icon-orange';
    else if (dyn.key === 'trainingLinks') colorClass = 'icon-blue';
    else if (dyn.key === 'productLinks') colorClass = 'icon-amber';
    else if (dyn.key === 'govtLinks') colorClass = 'icon-purple';
    else if (dyn.key === 'print') colorClass = 'icon-slate';
    else if (dyn.key === 'schorshipLinks') colorClass = 'icon-teal';
    return <span className={`icon-badge ${colorClass}`}>{dyn.icon}</span>;
  }
  const l = label.toLowerCase();
  if (l.includes('dash')) return <span className="icon-badge icon-orange">📊</span>;
  if (l.includes('adhar') || l.includes('aadhaar')) return <span className="icon-badge icon-purple">ID</span>;
  if (l.includes('pan')) return <span className="icon-badge icon-amber">💳</span>;
  if (l.includes('job update')) return <span className="icon-badge icon-blue">💼</span>;
  if (l.includes('report') || l.includes('history')) return <span className="icon-badge icon-blue">📑</span>;
  if (l.includes('link') || l.includes('quick')) return <span className="icon-badge icon-teal">🔗</span>;
  if (l.includes('user') || l.includes('profile')) return <span className="icon-badge icon-teal">👤</span>;
  if (l.includes('setting')) return <span className="icon-badge icon-slate">⚙️</span>;
  if (l.includes('verify') || l.includes('verification')) return <span className="icon-badge icon-teal">✓</span>;
  if (l.includes('pdf')) return <span className="icon-badge icon-orange">📄</span>;
  if (l.includes('offline') || l.includes('work')) return <span className="icon-badge icon-blue">📁</span>;
  if (l.includes('crm')) return <span className="icon-badge icon-purple">👥</span>;
  if (l.includes('support') || l.includes('ticket')) return <span className="icon-badge icon-orange">🎧</span>;
  return <span className="icon-badge icon-orange">⚡</span>;
};

const getTabIcon = (label) => {
  if (!label) return null;
  const l = label.toLowerCase();
  if (l.includes('wallet point') || (l.includes('wallet') && !l.includes('ledger'))) return <span className="tab-icon">💼</span>;
  if (l.includes('ledger') || l.includes('report')) return <span className="tab-icon">📒</span>;
  if (l.includes('dmt') || l.includes('transfer') || l.includes('money')) return <span className="tab-icon">💸</span>;
  if (l.includes('hotel')) return <span className="tab-icon">🏨</span>;
  if (l.includes('recharge') || l.includes('bill')) return <span className="tab-icon">📱</span>;
  if (l.includes('travel') || l.includes('flight') || l.includes('bus') || l.includes('train')) return <span className="tab-icon">✈️</span>;
  if (l.includes('aeps') || l.includes('withdraw')) return <span className="tab-icon">🏧</span>;
  if (l.includes('insurance')) return <span className="tab-icon">🛡️</span>;
  return <span className="tab-icon">🚀</span>;
};

const AccessRestrictedNotice = ({ title = 'Service', onBack }) => (
  <div style={{
    padding: '60px 24px',
    textAlign: 'center',
    background: '#ffffff',
    borderRadius: '18px',
    margin: '30px auto',
    maxWidth: '520px',
    boxShadow: '0 8px 30px rgba(0,0,0,0.06)',
    border: '1.5px solid #fed7aa'
  }}>
    <div style={{ fontSize: '50px', marginBottom: '14px' }}>🔒</div>
    <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#9a3412', marginBottom: '8px' }}>
      Access Restricted
    </h2>
    <p style={{ color: '#64748b', fontSize: '14px', lineHeight: '1.6', margin: '0 auto 22px' }}>
      You do not have permission to access <strong>{title}</strong>. If you need access to this service, please contact your administrator.
    </p>
    {onBack && (
      <button
        type="button"
        onClick={onBack}
        style={{
          padding: '10px 24px',
          borderRadius: '10px',
          background: 'linear-gradient(135deg, #ea580c, #c2410c)',
          color: '#ffffff',
          border: 'none',
          fontWeight: 800,
          cursor: 'pointer',
          boxShadow: '0 4px 12px rgba(234, 88, 12, 0.25)'
        }}
      >
        ← Go to Dashboard
      </button>
    )}
  </div>
);

const Dashboard = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const openActionCardUrl = (url) => {
    const rawUrl = String(url || '').trim();
    if (!rawUrl) return;

    let target;
    try {
      target = new URL(rawUrl, window.location.origin);
    } catch (error) {
      console.error('Invalid action card URL:', error);
      return;
    }

    const hostname = target.hostname.toLowerCase();
    const isOwnSoftwareUrl =
      target.origin === window.location.origin ||
      hostname === 'mbmitra.in' ||
      hostname.endsWith('.mbmitra.in');

    if (isOwnSoftwareUrl) {
      navigate(`${target.pathname}${target.search}${target.hash}`);
    } else if (target.protocol === 'http:' || target.protocol === 'https:') {
      window.open(target.href, '_blank', 'noopener,noreferrer');
    } else {
      console.error('Unsupported action card URL protocol:', target.protocol);
    }
  };
  const isLedgerRoute = location.pathname === '/ledger';
  const isWalletRoute = location.pathname === '/wallet';
  const isPanCardRoute = location.pathname === '/pancard' || location.pathname === '/pan-card' || location.pathname === '/photo-pdf-reducer';
  const isQuickLinksRoute = location.pathname === '/quick-links' || location.pathname === '/view-links';
  const isPdfFormRoute = location.pathname === '/pdf-form';
  const isOfflineWorkRoute = location.pathname === '/offline-work' || location.pathname === '/offlinework';
  const isToolsRoute = location.pathname.toLowerCase() === '/tools';
  const isCrmRoute = location.pathname.toLowerCase() === '/crm' || location.pathname.toLowerCase().startsWith('/crm');
  const isSupportTicketRoute = location.pathname.toLowerCase() === '/support-ticket' || location.pathname.toLowerCase() === '/raise-support-ticket' || location.pathname.toLowerCase().startsWith('/support-ticket');
  const isIdeasFeedbackRoute = location.pathname.toLowerCase().startsWith('/ideas-feedback');
  const isVideoTrainingRoute = location.pathname.toLowerCase().startsWith('/video-training');
  const isSlidesBannersRoute = location.pathname.toLowerCase().startsWith('/slides-banners');
  const isReferEarnRoute = location.pathname.toLowerCase().startsWith('/refer-earn');
  const isGroupBookingRoute = location.pathname.toLowerCase().startsWith('/group-booking');
  const isHolidayPackagesRoute = location.pathname.toLowerCase().startsWith('/holiday-packages');
  const isMarketplaceRoute = location.pathname.toLowerCase().startsWith('/marketplace');
  const isJobUpdatesRoute = location.pathname.toLowerCase() === '/job-updates';
  const isRechargeRoute = location.pathname.toLowerCase() === '/recharge';

  const [userPermissions, setUserPermissions] = useState(getStoredUserPermissions);

  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('appTheme') || 'light';
  });

  const [actionCardsData, setActionCardsData] = useState([]);
  const [topTabsData, setTopTabsData] = useState([]);
  const [hasMoreTopTabs, setHasMoreTopTabs] = useState(false);
  const [sidebarMenuData, setSidebarMenuData] = useState([]);
  const [bannersData, setBannersData] = useState([]);
  const [activeMenuId, setActiveMenuId] = useState(null);
  const [activeTabId, setActiveTabId] = useState(null);

  const activeDynLinkMenu = React.useMemo(() => {
    const isStatusApiRoute = location.pathname.toLowerCase().replace(/\/+$/, '') === '/status-api';
    if (isStatusApiRoute) {
      return {
        key: 'statusApi',
        label: 'Status API',
        icon: '⚡',
        route: '/status-api'
      };
    }
    const std = findDynamicMenu(location.pathname);
    if (std) return std;
    const customMatch = (sidebarMenuData || []).find(m => {
      if (!m.url || !m.url.startsWith('/')) return false;
      const lowerUrl = (m.url || '').toLowerCase();
      const lowerLabel = (m.label || '').toLowerCase();
      if (lowerUrl.includes('offline') || lowerLabel.includes('offline') || lowerUrl.includes('pan') || lowerLabel.includes('pan') || lowerUrl.includes('tool') || lowerLabel.includes('tool') || lowerUrl.includes('crm') || lowerLabel.includes('crm') || lowerUrl.includes('support') || lowerLabel.includes('support') || lowerUrl.includes('ticket') || lowerLabel.includes('ticket') || lowerUrl === '/job-updates' || lowerLabel === 'job updates') {
        return false;
      }
      const cleanPath = location.pathname.toLowerCase().replace(/\/+$/, '');
      const cleanUrl = m.url.toLowerCase().replace(/\/+$/, '');
      return cleanPath === cleanUrl;
    });
    if (customMatch) {
      const customKey = customMatch.url.replace(/^\/+/, '').replace(/[^a-zA-Z0-9]/g, '');
      return {
        key: customKey,
        label: customMatch.label,
        icon: '🌐',
        route: customMatch.url
      };
    }
    return null;
  }, [location.pathname, sidebarMenuData]);
  const isDynLinkMenuRoute = Boolean(activeDynLinkMenu);
  const isStatusApiRoute = location.pathname.toLowerCase().replace(/\/+$/, '') === '/status-api';
  const isStandaloneRoute = isLedgerRoute || isWalletRoute || isPanCardRoute || isQuickLinksRoute || isPdfFormRoute || isDynLinkMenuRoute || isOfflineWorkRoute || isToolsRoute || isCrmRoute || isStatusApiRoute || isSupportTicketRoute || isJobUpdatesRoute;
  const [activeCardId, setActiveCardId] = useState(null);
  const [activeBannerId, setActiveBannerId] = useState(null);

  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showMyProfileModal, setShowMyProfileModal] = useState(false);
  const [showHelpSupportPopup, setShowHelpSupportPopup] = useState(false);
  const [showWalletPopover, setShowWalletPopover] = useState(false);
  const [walletRefreshing, setWalletRefreshing] = useState(false);
  const [showWallet, setShowWallet] = useState(false);
  const [walletTab, setWalletTab] = useState('directPayment');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Sync /wallet URL route with showWallet modal state
  useEffect(() => {
    if (location.pathname === '/wallet') {
      setShowWallet(true);
    } else {
      setShowWallet(false);
    }
  }, [location.pathname]);



  const [walletBalance, setWalletBalance] = useState(0);
  const [retailerShopNameState, setRetailerShopNameState] = useState('');
  const [retailerShopLogoState, setRetailerShopLogoState] = useState('');
  const [retailerName, setRetailerName] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('user') || '{}');
      return stored.fullName || stored.name || stored.shopName || '';
    } catch {
      return '';
    }
  });
  const [showBalance, setShowBalance] = useState(() => {
    return localStorage.getItem('showWalletBalance') === 'true';
  });
  const [marqueeText, setMarqueeText] = useState('WELCOME TO MB MITRA');

  useEffect(() => {
    fetch(`${API_URL}/api/site-settings/dashboard_marquee`)
      .then(res => res.json())
      .then(data => {
        if (data && data.success && data.value) {
          setMarqueeText(data.value);
        }
      })
      .catch(() => { });
  }, []);

  const toggleShowBalance = () => {
    setShowBalance(prev => {
      const nextState = !prev;
      localStorage.setItem('showWalletBalance', String(nextState));
      return nextState;
    });
  };



  useEffect(() => {
    // Fetch Action Cards
    fetch(`${API_URL}/api/action-cards`)
      .then(res => res.json())
      .then(data => {
        setActionCardsData(data);
        if (data.length > 0) setActiveCardId(data[0]._id || data[0].id);
      })
      .catch(err => console.error('Error fetching action-cards:', err));

    // Fetch Top Tabs
    fetch(`${API_URL}/api/top-tabs`)
      .then(res => res.json())
      .then(data => {
        const tabs = Array.isArray(data) ? data.filter(tab => {
          const label = (tab.label || '').toLowerCase();
          return !label.includes('wallet point') && !label.includes('wallet ledger');
        }) : [];
        setTopTabsData(tabs);
        if (tabs.length > 0) setActiveTabId(tabs[0]._id || tabs[0].id);
      })
      .catch(err => console.error('Error fetching top-tabs:', err));

    // Fetch Sidebar Menus
    fetch(`${API_URL}/api/sidebar-menus`)
      .then(res => res.json())
      .then(data => {
        let menus = Array.isArray(data) ? data.filter(m => {
          if (!m.label) return true;
          const l = m.label.toLowerCase();
          return !l.includes('wallet') && !l.includes('ledger') && !l.includes('report');
        }) : [];

        // Ensure Quick Links is present in the sidebar
        const hasQuick = menus.some(m => {
          if (!m.label) return false;
          const matched = getDynamicMenuForSidebarItem(m);
          if (matched) return false;
          const l = m.label.toLowerCase();
          const u = (m.url || '').toLowerCase();
          return l.includes('quick') || l === 'view links' || u === '/quick-links' || u === '/view-links';
        });

        if (!hasQuick) {
          const panIdx = menus.findIndex(m => m.label && m.label.toLowerCase().includes('pan'));
          const quickMenuItem = { _id: 'menu_quick_links', label: 'QUICK LINKS', url: '/quick-links', isActive: false, dynamicActive: true };
          if (panIdx >= 0) {
            menus.splice(panIdx + 1, 0, quickMenuItem);
          } else {
            menus.push(quickMenuItem);
          }
        }

        if (!menus.some(m => (m.url || '').toLowerCase() === '/pdf-form' || (m.label || '').toLowerCase() === 'pdf form')) {
          const quickIdx = menus.findIndex(m => (m.url || '').toLowerCase() === '/quick-links' || (m.label || '').toLowerCase().includes('quick'));
          const pdfFormItem = { _id: 'menu_pdf_form', label: 'PDF FORM', url: '/pdf-form', isActive: true, dynamicActive: true };
          if (quickIdx >= 0) {
            menus.splice(quickIdx + 1, 0, pdfFormItem);
          } else {
            menus.push(pdfFormItem);
          }
        }

        // Ensure CRM menu is present in sidebar
        const hasCrm = menus.some(m => {
          if (!m.label) return false;
          const l = m.label.toLowerCase();
          const u = (m.url || '').toLowerCase();
          return l.includes('crm') || u === '/crm';
        });
        if (!hasCrm) {
          menus.push({ _id: 'menu_crm_item', label: 'CRM', url: '/crm', isActive: true, dynamicActive: true });
        }

        // Ensure Raise Support Ticket menu is present in sidebar
        const hasSupportTicket = menus.some(m => {
          if (!m.label) return false;
          const l = m.label.toLowerCase();
          const u = (m.url || '').toLowerCase();
          return l.includes('support') || l.includes('ticket') || u === '/support-ticket' || u === '/raise-support-ticket';
        });
        if (!hasSupportTicket) {
          menus.push({ _id: 'menu_support_ticket_item', label: 'Raise Support Ticket', url: '/support-ticket', isActive: true, dynamicActive: true });
        }
        const hasTools = menus.some((m) => (m.url || '') === '/tools' || (m.label || '').toLowerCase() === 'tools');
        if (!hasTools) {
          menus.push({ _id: 'menu_tools_item', label: 'Tools', url: '/tools', isActive: true, dynamicActive: true });
        }
        const hasIdeasFeedback = menus.some((m) => (m.url || '') === '/ideas-feedback');
        if (!hasIdeasFeedback) {
          menus.push({ _id: 'menu_ideas_feedback_item', label: 'Ideas & Feedback', url: '/ideas-feedback', isActive: true, dynamicActive: true });
        }
        const hasVideoTraining = menus.some((m) => (m.url || '') === '/video-training');
        if (!hasVideoTraining) {
          menus.push({ _id: 'menu_video_training_item', label: 'Video & Training', url: '/video-training', isActive: true, dynamicActive: true });
        }
        const hasSlidesBanners = menus.some((m) => (m.url || '') === '/slides-banners');
        if (!hasSlidesBanners) {
          menus.push({ _id: 'menu_slides_banners_item', label: 'Slides & Banners', url: '/slides-banners', isActive: true, dynamicActive: true });
        }
        const hasReferEarn = menus.some((m) => (m.url || '') === '/refer-earn');
        if (!hasReferEarn) {
          menus.push({ _id: 'menu_refer_earn_item', label: 'Refer & Earn', url: '/refer-earn', isActive: true, dynamicActive: true });
        }
        const hasGroupBooking = menus.some((m) => (m.url || '') === '/group-booking');
        if (!hasGroupBooking) {
          menus.push({ _id: 'menu_group_booking_item', label: 'Group Booking', url: '/group-booking', isActive: true, dynamicActive: true });
        }
        const hasHolidayPackages = menus.some((m) => (m.url || '') === '/holiday-packages');
        if (!hasHolidayPackages) {
          menus.push({ _id: 'menu_holiday_packages_item', label: 'HOLIDAY PACKAGES', url: '/holiday-packages', isActive: true, dynamicActive: true });
        }
        const hasMarketplace = menus.some((m) => (m.url || '') === '/marketplace');
        if (!hasMarketplace) {
          menus.push({ _id: 'menu_marketplace_item', label: 'Buy & Sell Marketplace', url: '/marketplace', isActive: true, dynamicActive: true });
        }

        // Ensure all 10 standard dynamic link menus are present (without duplicating)
        DYNAMIC_LINK_MENUS.forEach(dyn => {
          const exists = menus.some(m => {
            const matched = getDynamicMenuForSidebarItem(m);
            return matched && matched.key === dyn.key;
          });
          if (!exists) {
            menus.push({
              _id: `dyn_menu_${dyn.key}`,
              label: dyn.label,
              url: dyn.route,
              isActive: false,
              dynamicActive: true
            });
          }
        });

        // Identify any custom dynamic menus in database (items with route starting with / and not Pan/Dash/Quick)
        const customDynMenus = [];
        menus.forEach(m => {
          if (!m.label) return;
          const matchedStandard = getDynamicMenuForSidebarItem(m);
          if (matchedStandard) return;
          const l = m.label.toLowerCase();
          const u = (m.url || '').toLowerCase();
          const isPan = l.includes('pan');
          const isDash = l.includes('dash');
          const isTools = l.includes('tool');
          const isQuick = l.includes('quick') || l === 'view links' || u === '/quick-links' || u === '/view-links';
          if (!isPan && !isDash && !isQuick && !isTools && (m.url && m.url.startsWith('/'))) {
            const customKey = m.url.replace(/^\/+/, '').replace(/[^a-zA-Z0-9]/g, '');
            customDynMenus.push({
              key: customKey,
              label: m.label,
              icon: '🌐',
              route: m.url
            });
          }
        });

        // Deduplicate any menus that match standard or custom dynamic menus or quick links
        const seenKeys = new Set();
        const dedupedMenus = [];
        menus.forEach(m => {
          const matchedDyn = getDynamicMenuForSidebarItem(m, customDynMenus);
          if (matchedDyn) {
            if (!seenKeys.has(matchedDyn.key)) {
              seenKeys.add(matchedDyn.key);
              dedupedMenus.push({
                ...m,
                label: (m.label && m.label.trim()) ? m.label.trim() : matchedDyn.label,
                url: matchedDyn.route,
                isActive: m.isActive !== undefined ? Boolean(m.isActive) : true,
                dynamicActive: m.dynamicActive !== undefined ? Boolean(m.dynamicActive) : true
              });
            }
          } else {
            const l = (m.label || '').toLowerCase();
            const u = (m.url || '').toLowerCase();
            const isQuickItem = l.includes('quick') || l === 'view links' || u === '/quick-links' || u === '/view-links';
            if (isQuickItem) {
              if (!seenKeys.has('quickLinks')) {
                seenKeys.add('quickLinks');
                dedupedMenus.push({
                  ...m,
                  label: (m.label && m.label.trim()) ? m.label.trim() : 'QUICK LINKS',
                  url: '/quick-links',
                  isActive: m.isActive !== undefined ? Boolean(m.isActive) : true,
                  dynamicActive: m.dynamicActive !== undefined ? Boolean(m.dynamicActive) : true
                });
              }
            } else {
              dedupedMenus.push({
                ...m,
                dynamicActive: m.dynamicActive !== undefined ? Boolean(m.dynamicActive) : true
              });
            }
          }
        });

        if (!dedupedMenus.some(m => (m.url || '').toLowerCase() === '/pdf-form' || (m.label || '').toLowerCase() === 'pdf form')) {
          const quickIdx = dedupedMenus.findIndex(m => (m.url || '').toLowerCase() === '/quick-links' || (m.label || '').toLowerCase().includes('quick'));
          const pdfFormItem = { _id: 'menu_pdf_form', label: 'PDF FORM', url: '/pdf-form', isActive: true, dynamicActive: true };
          if (quickIdx >= 0) {
            dedupedMenus.splice(quickIdx + 1, 0, pdfFormItem);
          } else {
            dedupedMenus.push(pdfFormItem);
          }
        }

        setSidebarMenuData(dedupedMenus);
        const activeItem = dedupedMenus.find(m => m.isActive) || dedupedMenus[0];
        if (activeItem) {
          setActiveMenuId(activeItem._id || activeItem.id);
        }
      })
      .catch(err => console.error('Error fetching sidebar-menus:', err));

    // Fetch Banners
    fetch(`${API_URL}/api/banners`)
      .then(res => res.json())
      .then(data => {
        setBannersData(data);
        if (data.length > 0) setActiveBannerId(data[0]._id || data[0].id);
      })
      .catch(err => console.error('Error fetching banners:', err));



    // Fetch Global Search Links (Quick Links & PAN tabs)
    fetch(`${API_URL}/api/quick-links`)
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setQuickLinksData(data);
      })
      .catch(() => { });

    fetch(`${API_URL}/api/pancard/tabs`)
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setPanTabsData(data);
      })
      .catch(() => { });

    fetch(`${API_URL}/api/offline-work/tabs`)
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setOfflineTabsData(data);
      })
      .catch(() => { });

    // Setup an interval to periodically fetch wallet balance
    const currentUser = localStorage.getItem('currentUser');
    if (currentUser) {
      const fetchWalletBalance = () => {
        fetch(`${API_URL}/api/users/${currentUser}`)
          .then(res => res.json())
          .then(data => {
            if (data.walletBalance !== undefined) {
              setWalletBalance(data.walletBalance);
            }
            if (data.name) {
              setRetailerName(data.name);
            } else if (data.shopName) {
              setRetailerName(data.shopName);
            }
            if (data.shopName || data.businessName || data.agencyName) {
              setRetailerShopNameState(data.shopName || data.businessName || data.agencyName);
            }
            if (Object.prototype.hasOwnProperty.call(data, 'shopLogo')) {
              setRetailerShopLogoState(data.shopLogo || '');
            }
            if (Array.isArray(data.permissions)) {
              setUserPermissions(prev => {
                if (JSON.stringify(prev) === JSON.stringify(data.permissions)) return prev;
                return data.permissions;
              });
              localStorage.setItem('userPermissions', JSON.stringify(data.permissions));
            }
            if (data.role) {
              localStorage.setItem('userRole', data.role);
            }
          })
          .catch(err => console.error(err));
      };

      fetchWalletBalance(); // Initial fetch
      const interval = setInterval(fetchWalletBalance, 5000); // Poll every 5 seconds
      return () => clearInterval(interval);
    }
  }, []);

  // Global search state & refs
  const [isSearchExpanded, setIsSearchExpanded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [quickLinksData, setQuickLinksData] = useState([]);
  const [panTabsData, setPanTabsData] = useState([]);
  const [offlineTabsData, setOfflineTabsData] = useState([]);
  const topTabsContainerRef = useRef(null);
  const topTabsRef = useRef(null);
  const searchContainerRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    const container = topTabsContainerRef.current;
    const scroller = topTabsRef.current;
    if (!container || !scroller) {
      setHasMoreTopTabs(false);
      return undefined;
    }

    const updateOverflow = () => {
      setHasMoreTopTabs(scroller.scrollWidth > container.clientWidth + 1);
    };
    updateOverflow();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateOverflow);
      observer.observe(container);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', updateOverflow);
    return () => window.removeEventListener('resize', updateOverflow);
  }, [topTabsData, userPermissions]);

  // Focus input on expand & auto close on click outside
  useEffect(() => {
    if (isSearchExpanded && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isSearchExpanded]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
        setIsSearchExpanded(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Compute all searchable platform services
  const allSearchableServices = [
    // Top Tabs
    ...(topTabsData || []).map(tab => ({
      id: `tab_${tab._id || tab.id || tab.label}`,
      title: tab.label,
      category: 'Top Tab',
      icon: '🚀',
      action: () => {
        const l = (tab.label || '').toLowerCase();
        if (l.includes('wallet point')) {
          setWalletTab('directPayment');
          navigate('/wallet');
        } else if (l.includes('ledger') || l.includes('report')) {
          navigate('/ledger');
        } else {
          setActiveTabId(tab._id || tab.id);
          navigate('/dashboard');
        }
      }
    })),
    // Action Cards
    ...(actionCardsData || []).map(card => ({
      id: `card_${card._id || card.id || card.title}`,
      title: card.title || card.label,
      subtitle: card.category || card.desc,
      category: 'Action Service',
      icon: card.icon || '⚡',
      action: () => {
        if (card.url) {
          openActionCardUrl(card.url);
        } else {
          setActiveCardId(card._id || card.id);
          navigate('/dashboard');
        }
      }
    })),
    // Sidebar Menus (including PAN, Dynamic links, Quick Links)
    ...(sidebarMenuData || []).map(menu => ({
      id: `menu_${menu._id || menu.id || menu.label}`,
      title: menu.label,
      category: 'Menu / Portal',
      icon: '📂',
      action: () => {
        if (menu.url) {
          navigate(menu.url);
        } else {
          setActiveMenuId(menu._id || menu.id);
          navigate('/dashboard');
        }
      }
    })),
    // Dynamic Menus direct entries
    ...DYNAMIC_LINK_MENUS
      .filter(dyn => hasUserAccess(userPermissions, `dyn.${dyn.key}`))
      .map(dyn => ({
        id: `dyn_${dyn.key}`,
        title: dyn.label,
        category: 'Service Category',
        icon: dyn.icon || '🔗',
        action: () => navigate(dyn.route)
      })),
    // PAN Card Services (Dynamic & Standard)
    ...(panTabsData.length > 0 ? panTabsData : [
      { id: 'find_pan_aadhaar', label: 'Find My PAN', icon: '🔍', description: 'Aadhaar to PAN lookup' },
      { id: 'epan_kyc', label: 'E-Pan Kyc', icon: '📲', description: 'Paperless E-Pan Kyc service' },
      { id: 'epan_correction_otp', label: 'E-Pan Correction', icon: '⚡', description: 'Paperless E-Pan Correction OTP Base' },
      { id: 'epan_sign_photo', label: 'EPan (Sign&Photo)', icon: '📸', description: 'Paperless E-Pan Photo & Sign upload' },
      { id: 'epan_correction_sign_photo', label: 'EPan Correction (Sign&Photo)', icon: '🖋️', description: 'Correction with signature & photo' },
      { id: 'manual_new_pan', label: 'Manual New PAN', icon: '📝', description: 'Manual Form 49A application' },
      { id: 'manual_pan_correction', label: 'Manual PAN Correction', icon: '📑', description: 'Manual Form CSF Correction' },
      { id: 'stamp_signature_merger', label: 'Crop Photo / Signature', icon: '✂️', description: 'Crop & Stamp Signature Merger Tool' },
      { id: 'history', label: 'PAN Application History', icon: '📋', description: 'Track submitted PAN applications' }
    ])
      .filter(pan => hasUserAccess(userPermissions, getPanTabPermissionKey(pan.id)))
      .map(pan => ({
        id: `pan_${pan.id || pan._id}`,
        title: pan.label || pan.title,
        subtitle: pan.description || pan.badge || 'PAN Card Service',
        category: 'PAN Card',
        icon: pan.icon || '💳',
        action: () => navigate(`/pancard?tab=${pan.id}`)
      })),
    // Quick Links & Dynamic Service Links
    ...(quickLinksData || []).map(link => ({
      id: `link_${link._id || link.id || link.title}`,
      title: link.title,
      subtitle: link.category ? `${link.category} • ${link.fee ? '₹' + link.fee : 'Free'}` : (link.fee ? '₹' + link.fee : 'Free'),
      category: link.menuKey ? 'Service Link' : 'Quick Link',
      icon: '🔗',
      action: () => {
        if (link.url) {
          window.open(link.url, '_blank', 'noopener,noreferrer');
        }
      }
    })),
    // Offline Work Services (Dynamic)
    ...(offlineTabsData || []).map(off => ({
      id: `offline_${off.id || off._id}`,
      title: off.label || off.title,
      subtitle: off.description || off.badge || 'Offline Work Service',
      category: 'Offline Work',
      icon: off.icon || '📁',
      action: () => navigate('/offline-work')
    }))
  ];

  // Filter matching services deduplicated by title and category
  const filteredServices = searchQuery.trim() === '' ? [] : allSearchableServices.filter((item, idx, self) => {
    const q = searchQuery.toLowerCase().trim();
    const titleMatch = item.title && item.title.toLowerCase().includes(q);
    const subMatch = item.subtitle && item.subtitle.toLowerCase().includes(q);
    const catMatch = item.category && item.category.toLowerCase().includes(q);
    const matches = titleMatch || subMatch || catMatch;
    if (!matches) return false;
    return idx === self.findIndex(t => (t.title || '').trim().toLowerCase() === (item.title || '').trim().toLowerCase());
  }).slice(0, 15); // Show top 15 matches

  return (
    <div className={`dashboard-container-new theme-${theme}`}>
      {/* Ambient Glowing Orbs */}
      <div className="ambient-orb orb-1"></div>
      <div className="ambient-orb orb-2"></div>
      <div className="ambient-orb orb-3"></div>

      {/* Top Header Bar */}
      <div className="dash-top-title">
        <div className="header-left-group" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            className="mobile-hamburger-btn"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label="Toggle Mobile Navigation"
          >
            {isMobileMenuOpen ? '✕' : '☰'}
          </button>
          {(() => {
            let storedUser = {};
            try { storedUser = JSON.parse(localStorage.getItem('userData') || '{}'); } catch (e) {}
            const headerLogo = resolveEmployeePhotoUrl(retailerShopLogoState) || logoImg;
            const headerShopName = retailerShopNameState || storedUser.shopName || storedUser.businessName || storedUser.agencyName || 'MITRA';
            return (
              <div className="header-brand-logo" onClick={() => { setIsMobileMenuOpen(false); navigate('/dashboard'); }} style={{ cursor: 'pointer' }}>
                <div className="header-logo-badge-round">
                  <img src={headerLogo} alt={headerShopName} className="header-logo-img" onError={(e) => { e.target.src = logoImg; }} />
                </div>
                <span className="brand-gold-text">{headerShopName}</span>
              </div>
            );
          })()}
        </div>

        <div className="title-marquee-wrapper">
          <div className="title-marquee-text">
            {marqueeText || 'WELCOME TO MB MITRA'}
          </div>
        </div>

        <div className="header-right-controls">
          {/* Expandable Global Search */}
          <div className="global-header-search" ref={searchContainerRef}>
            <div className={`search-expand-wrapper ${isSearchExpanded ? 'expanded' : ''}`}>
              <button
                type="button"
                className="search-toggle-btn"
                onClick={() => {
                  setIsSearchExpanded(!isSearchExpanded);
                  if (isSearchExpanded) setSearchQuery('');
                }}
                title={isSearchExpanded ? 'Close search' : 'Search all services, forms, links...'}
                aria-label="Search services"
              >
                🔍
              </button>
              {isSearchExpanded && (
                <div className="search-input-field-wrap">
                  <input
                    ref={searchInputRef}
                    type="text"
                    className="search-expand-input"
                    placeholder="Search all services, forms, tabs..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        setIsSearchExpanded(false);
                        setSearchQuery('');
                      }
                    }}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      className="search-clear-btn"
                      onClick={() => setSearchQuery('')}
                      title="Clear search"
                    >
                      ✕
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Global Search Results Dropdown */}
            {isSearchExpanded && searchQuery.trim() !== '' && (
              <div className="global-search-results-dropdown">
                <div className="search-results-header">
                  <span>Found {filteredServices.length} result{filteredServices.length === 1 ? '' : 's'}</span>
                  <span className="search-results-hint">Click item to open</span>
                </div>
                {filteredServices.length === 0 ? (
                  <div className="search-no-results">
                    <span className="search-no-results-icon">🔍</span>
                    <span>No service found matching &quot;{searchQuery}&quot;</span>
                  </div>
                ) : (
                  <div className="search-results-list">
                    {filteredServices.map(item => (
                      <div
                        key={item.id}
                        className="search-result-item"
                        onClick={() => {
                          setIsSearchExpanded(false);
                          setSearchQuery('');
                          item.action();
                        }}
                      >
                        <span className="search-result-icon">{item.icon}</span>
                        <div className="search-result-info">
                          <div className="search-result-title">{item.title}</div>
                          {item.subtitle && <div className="search-result-subtitle">{item.subtitle}</div>}
                        </div>
                        <span className="search-result-tag">{item.category}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <NotificationBell dark={theme === 'dark'} />

          <button
            type="button"
            onClick={() => setShowHelpSupportPopup(prev => !prev)}
            title="Help & Support"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 14px',
              borderRadius: '999px',
              border: '1.5px solid #fed7aa',
              background: '#ffffff',
              color: '#0f172a',
              fontSize: '12.5px',
              fontWeight: '700',
              cursor: 'pointer',
              boxShadow: '0 2px 6px rgba(0, 0, 0, 0.05)',
              whiteSpace: 'nowrap'
            }}
          >
            <span style={{ color: '#ea580c', fontSize: '14px' }}>🎧</span>
            <span>Help &amp; Support</span>
            <span style={{ color: '#ea580c', fontSize: '10px' }}>▾</span>
          </button>

          {hasUserAccess(userPermissions, 'walletModule') && hasUserAccess(userPermissions, 'wallet.balance') && (
            <div
              style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}
              tabIndex={-1}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) {
                  setShowWalletPopover(false);
                }
              }}
            >
              <button
                type="button"
                onClick={() => {
                  if (showWalletPopover) {
                    setShowWalletPopover(false);
                  } else {
                    setWalletRefreshing(true);
                    setShowWalletPopover(true);
                    setTimeout(() => setWalletRefreshing(false), 350);
                  }
                }}
                title="Click to view Available Credit"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '34px',
                  height: '34px',
                  padding: '0',
                  borderRadius: '999px',
                  border: 'none',
                  background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
                  color: '#ffffff',
                  fontSize: '15px',
                  fontWeight: '800',
                  cursor: 'pointer',
                  boxShadow: '0 2px 8px rgba(234, 88, 12, 0.3)'
                }}
              >
                {walletRefreshing ? '↻' : '₹'}
              </button>
              {showWalletPopover && (
                <div
                  style={{
                    position: 'absolute',
                    top: '44px',
                    right: '0',
                    width: '270px',
                    background: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '10px',
                    padding: '10px 12px',
                    boxShadow: '0 12px 30px rgba(15, 23, 42, 0.18)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                    zIndex: 9999,
                    fontSize: '12.5px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '2px 4px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', color: '#475569', fontWeight: '600' }}>
                      <span>💼</span>
                      <span>Wallet Balance</span>
                    </span>
                    <span style={{ color: '#16a34a', fontWeight: '800' }}>
                      : {walletRefreshing ? 'Refreshing...' : `INR ${parseFloat(walletBalance || 0).toFixed(2)}`}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          <button
            className="top-profile-btn"
            onClick={() => setShowProfileMenu(!showProfileMenu)}
          >
            <span className="profile-avatar-icon">👤</span>
            <span>{localStorage.getItem('currentUser') || 'My Profile'}</span>
            <span className="dropdown-caret">▼</span>
          </button>

          {showHelpSupportPopup && (
            <div
              style={{
                position: 'fixed',
                top: '68px',
                right: '24px',
                width: '390px',
                maxWidth: 'calc(100vw - 24px)',
                background: '#ffffff',
                borderRadius: '16px',
                boxShadow: '0 20px 50px rgba(15, 23, 42, 0.28)',
                border: '1.5px solid #fed7aa',
                overflow: 'hidden',
                zIndex: 9999
              }}
            >
              <div style={{ background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px', fontWeight: '800' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
                    <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
                  </svg>
                  <span>Help &amp; Support Center</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowHelpSupportPopup(false)}
                  style={{ background: 'transparent', border: 'none', color: '#ffffff', fontSize: '18px', cursor: 'pointer', lineHeight: 1, padding: '2px 6px' }}
                >
                  ✕
                </button>
              </div>

              <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '7px', background: '#fffaf5' }}>
                {[
                  {
                    icon: (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ea580c" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="4" y="2" width="16" height="20" rx="2" />
                        <path d="M9 22v-4h6v4" />
                        <path d="M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01" />
                      </svg>
                    ),
                    title: 'Office (Head Office)',
                    sub: 'Mon – Sat : 10:00 AM – 6:30 PM',
                    right: '080 6940 9878',
                    pill: true,
                    href: 'tel:08069409878'
                  },
                  {
                    icon: (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ea580c" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                      </svg>
                    ),
                    title: 'Sales Team',
                    sub: 'New Registration, Plans & Partnership',
                    right: '7777 8855 26',
                    href: 'tel:7777885526'
                  },
                  {
                    icon: (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ea580c" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
                        <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
                      </svg>
                    ),
                    title: 'Support',
                    sub: 'Technical Help, Service & Operation',
                    right: '7777 9929 81',
                    href: 'tel:7777992981'
                  },
                  {
                    icon: (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ea580c" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="3" y1="22" x2="21" y2="22" />
                        <line x1="6" y1="18" x2="6" y2="11" />
                        <line x1="10" y1="18" x2="10" y2="11" />
                        <line x1="14" y1="18" x2="14" y2="11" />
                        <line x1="18" y1="18" x2="18" y2="11" />
                        <polygon points="12 2 20 7 4 7" />
                      </svg>
                    ),
                    title: 'Account',
                    sub: 'Wallet, Payment & Settlement',
                    right: '7777 9929 58',
                    href: 'tel:7777992958'
                  },
                  {
                    icon: (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ea580c" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                        <line x1="12" y1="9" x2="12" y2="13" />
                        <line x1="12" y1="17" x2="12.01" y2="17" />
                      </svg>
                    ),
                    title: 'Complaint & Feedback',
                    sub: 'Service Issue, Delay & Suggestions',
                    right: '9988 2212 45',
                    href: 'tel:9988221245'
                  },
                  {
                    icon: (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ea580c" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="2" y="4" width="20" height="16" rx="2" />
                        <path d="M22 6l-10 7L2 6" />
                      </svg>
                    ),
                    title: 'Email Support',
                    sub: 'Write to Our Support Team',
                    right: 'care@mbmitra.com',
                    isEmail: true,
                    href: 'mailto:care@mbmitra.com'
                  }
                ].map((row, idx) => (
                  <a
                    key={idx}
                    href={row.href}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      padding: '8px 10px',
                      background: '#ffffff',
                      borderRadius: '10px',
                      border: '1px solid #ffedd5',
                      textDecoration: 'none',
                      color: '#0f172a',
                      textAlign: 'left',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.03)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, textAlign: 'left' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{row.icon}</span>
                      <div style={{ minWidth: 0, textAlign: 'left' }}>
                        <div style={{ fontSize: '12.5px', fontWeight: '800', color: '#0f172a', lineHeight: 1.2 }}>{row.title}</div>
                        <div style={{ fontSize: '10.5px', color: '#64748b', lineHeight: 1.2 }}>{row.sub}</div>
                      </div>
                    </div>
                    {row.pill ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="#ea580c">
                          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
                        </svg>
                        <span style={{ background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)', color: '#ffffff', padding: '4px 10px', borderRadius: '999px', fontSize: '11.5px', fontWeight: '800', whiteSpace: 'nowrap' }}>
                          {row.right}
                        </span>
                      </span>
                    ) : (
                      <span style={{ fontSize: row.isEmail ? '11.5px' : '12.5px', fontWeight: '800', color: '#0f172a', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: '5px', flexShrink: 0 }}>
                        {row.isEmail ? (
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ea580c" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="2" y="4" width="20" height="16" rx="2" />
                            <path d="M22 6l-10 7L2 6" />
                          </svg>
                        ) : (
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="#ea580c">
                            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
                          </svg>
                        )}
                        <span>{row.right}</span>
                      </span>
                    )}
                  </a>
                ))}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '2px' }}>
                  <a
                    href="https://wa.me/917777885526"
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '9px 10px',
                      borderRadius: '10px',
                      background: 'linear-gradient(135deg, #22c55e 0%, #15803d 100%)',
                      color: '#ffffff',
                      textDecoration: 'none'
                    }}
                  >
                    <span style={{ fontSize: '18px' }}>💬</span>
                    <div>
                      <div style={{ fontSize: '10.5px', fontWeight: '700', opacity: 0.95 }}>WhatsApp Support</div>
                      <div style={{ fontSize: '12.5px', fontWeight: '900' }}>7777 8855 26</div>
                    </div>
                  </a>
                  <button
                    type="button"
                    onClick={() => { setShowHelpSupportPopup(false); navigate('/support-ticket'); }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '9px 10px',
                      borderRadius: '10px',
                      border: 'none',
                      background: 'linear-gradient(135deg, #f97316 0%, #dc2626 100%)',
                      color: '#ffffff',
                      cursor: 'pointer',
                      textAlign: 'left'
                    }}
                  >
                    <span style={{ fontSize: '18px' }}>🎫</span>
                    <div>
                      <div style={{ fontSize: '12.5px', fontWeight: '900' }}>Raise Ticket</div>
                      <div style={{ fontSize: '10px', opacity: 0.95 }}>Create a Complaint / Request</div>
                    </div>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => { setShowHelpSupportPopup(false); navigate('/support-ticket'); }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    border: 'none',
                    background: 'linear-gradient(135deg, #1d4ed8 0%, #1e3a8a 100%)',
                    color: '#ffffff',
                    cursor: 'pointer',
                    textAlign: 'left'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ fontSize: '20px' }}>💬</span>
                    <div>
                      <div style={{ fontSize: '13px', fontWeight: '800' }}>Live Chat</div>
                      <div style={{ fontSize: '10.5px', opacity: 0.9 }}>Chat with Support Team (Live Agent)</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ background: '#22c55e', color: '#ffffff', fontSize: '10.5px', fontWeight: '800', padding: '2px 8px', borderRadius: '999px' }}>● Online</span>
                    <span>›</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => { setShowHelpSupportPopup(false); navigate('/support-ticket'); }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    border: '1px solid #ddd6fe',
                    background: 'linear-gradient(135deg, #f5f3ff 0%, #ede9fe 100%)',
                    color: '#0f172a',
                    cursor: 'pointer',
                    textAlign: 'left'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ fontSize: '20px' }}>🤖</span>
                    <div>
                      <div style={{ fontSize: '13px', fontWeight: '800' }}>Ask MB Mitra (Chatbot)</div>
                      <div style={{ fontSize: '10.5px', color: '#475569' }}>Get instant help, service info &amp; guides</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ background: '#7c3aed', color: '#ffffff', fontSize: '10.5px', fontWeight: '800', padding: '2px 8px', borderRadius: '999px' }}>AI</span>
                    <span>›</span>
                  </div>
                </button>
              </div>
            </div>
          )}

          {showProfileMenu && (
            <div className="profile-dropdown-card">
              {hasUserAccess(userPermissions, 'walletModule') && hasUserAccess(userPermissions, 'wallet.balance') ? (
                <div className="dropdown-user-info">
                  {retailerName && (
                    <div style={{ padding: '4px 0 8px', fontSize: '13px', fontWeight: 700, color: '#ea580c' }}>
                      👤 {retailerName}
                    </div>
                  )}
                  <div className="user-info-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="user-info-label">Wallet Balance</span>
                    <span
                      style={{ cursor: 'pointer', fontSize: '15px' }}
                      onClick={toggleShowBalance}
                      title={showBalance ? "Hide Balance" : "Show Balance"}
                    >
                      {showBalance ? '🔒' : '👁️'}
                    </span>
                  </div>
                  <div className="user-info-amount">
                    {showBalance ? `₹ ${parseFloat(walletBalance).toFixed(2)}` : '₹ •••••'}
                  </div>
                </div>
              ) : retailerName ? (
                <div className="dropdown-user-info" style={{ paddingBottom: '8px' }}>
                  <div style={{ padding: '4px 0', fontSize: '13px', fontWeight: 700, color: '#ea580c' }}>
                    👤 {retailerName}
                  </div>
                </div>
              ) : null}
              {(hasUserAccess(userPermissions, 'walletModule') || hasUserAccess(userPermissions, 'ledgerModule') || hasUserAccess(userPermissions, 'ledger.view')) && (
                <div className="dropdown-divider"></div>
              )}
              {hasUserAccess(userPermissions, 'walletModule') && (
                <button
                  className="dropdown-action-item"
                  onClick={() => { setWalletTab('directPayment'); setShowProfileMenu(false); navigate('/wallet'); }}
                >
                  💼 Load Wallet / Request
                </button>
              )}
              <button
                className="dropdown-action-item"
                onClick={() => { setShowProfileMenu(false); setShowMyProfileModal(true); }}
              >
                👤 My Profile
              </button>
              {(hasUserAccess(userPermissions, 'ledgerModule') || hasUserAccess(userPermissions, 'ledger.view')) && (
                <button
                  className="dropdown-action-item"
                  onClick={() => { setShowProfileMenu(false); navigate('/ledger'); }}
                >
                  📒 Ledger
                </button>
              )}
              <div className="dropdown-divider"></div>
              <div className="dropdown-theme-section">
                <div style={{ padding: '4px 20px', fontSize: '11px', fontWeight: 800, color: theme === 'light' ? '#ea580c' : '#fb923c', letterSpacing: '0.5px' }}>THEME OPTIONS</div>
                <div className="theme-options-row">
                  <button
                    type="button"
                    className={`theme-option-btn ${theme === 'light' ? 'active' : ''}`}
                    onClick={() => { setTheme('light'); localStorage.setItem('appTheme', 'light'); }}
                  >
                    ☀️ White
                  </button>
                  <button
                    type="button"
                    className={`theme-option-btn ${theme === 'dark' ? 'active' : ''}`}
                    onClick={() => { setTheme('dark'); localStorage.setItem('appTheme', 'dark'); }}
                  >
                    🌙 Black
                  </button>
                </div>
              </div>
              <div className="dropdown-divider"></div>
              <button
                className="dropdown-action-item logout-btn"
                onClick={() => {
                  localStorage.removeItem('currentUser');
                  sessionStorage.removeItem('sessionToken');
                  navigate('/');
                }}
              >
                🚪 Logout
              </button>
            </div>
          )}
        </div>
      </div>

      {/* My Wallet Modal Overlay */}
      {!isWalletRoute && (
        <WalletModal
          isOpen={showWallet}
          onClose={() => { setShowWallet(false); navigate('/dashboard'); }}
          currentUser={localStorage.getItem('currentUser')}
          initialTab={walletTab}
          walletBalance={walletBalance}
          onBalanceUpdate={(newBal) => setWalletBalance(newBal)}
          theme={theme}
          userPermissions={userPermissions}
        />
      )}

      {/* Main Layout */}
      <div className="dash-main-new">
        {/* Mobile Backdrop Overlay */}
        {isMobileMenuOpen && (
          <div
            className="sidebar-mobile-backdrop"
            onClick={() => setIsMobileMenuOpen(false)}
          />
        )}

        {/* Left Glass Sidebar */}
        <div className={`sidebar-new ${isMobileMenuOpen ? 'mobile-open' : ''}`}>
          {/* Top Subtle Amber Wave Curve */}
          <svg className="sidebar-wave-overlay" viewBox="0 0 240 160" preserveAspectRatio="none">
            <defs>
              <linearGradient id="amberWaveGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#ea580c" stopOpacity="0.9" />
                <stop offset="50%" stopColor="#c2410c" stopOpacity="0.7" />
                <stop offset="100%" stopColor="#7c2d12" stopOpacity="0.2" />
              </linearGradient>
            </defs>
            <path
              d="M -10,120 C 50,90 100,50 140,30 C 180,10 210,5 250,-5"
              fill="none"
              stroke="url(#amberWaveGrad)"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </svg>

          {(() => {
            let storedUser = {};
            try { storedUser = JSON.parse(localStorage.getItem('user') || '{}'); } catch (e) {}
            const retailerLogo = storedUser.shopLogo || storedUser.logo || storedUser.profileImage || storedUser.avatar || logoImg;
            const retailerShopName = storedUser.shopName || storedUser.businessName || storedUser.agencyName || retailerName || 'MB MITRA';
            return (
              <div className="sidebar-brand-section">
                <div className="sidebar-logo-wrapper">
                  <div className="logo-glowing-ring"></div>
                  <img src={logoImg} alt="MB MITRA" className="sidebar-logo-img" onError={(e) => e.target.style.display = 'none'} />
                </div>
                <span className="sidebar-brand-title">MB MITRA</span>
              </div>
            );
          })()}

          <div className="sidebar-divider-title">
            <span>— • SERVICES • —</span>
          </div>

          <div className="sidebar-menu-new">
            {sidebarMenuData.filter((menu) => {
              if (!menu || !menu.label) return false;
              if (menu.isActive === false) return false; // Respect ON/OFF toggle from Admin Panel
              const matchedDyn = getDynamicMenuForSidebarItem(menu) || findDynamicMenu(menu.url || menu.label);
              if (matchedDyn) return false; // Hide all dynamic links from sidebar

              const l = menu.label.toLowerCase();
              const u = (menu.url || '').toLowerCase();
              const isStatusApi = l.includes('status') || u === '/status-api' || u.includes('status-api');
              if (isStatusApi) return false; // Status API moved to Pan Card services card

              const isDash = l.includes('dash');
              const isPan = l.includes('pan');
              const isOffline = l.includes('offline');
              const isTools = l.includes('tool') || u === '/tools';
              const isQuick = l.includes('quick') || l === 'view links' || u === '/quick-links' || u === '/view-links';
              const isCrm = l.includes('crm') || u === '/crm';
              const isWallet = l.includes('wallet') || u === '/wallet';
              const isLedger = l.includes('ledger') || l.includes('report') || u === '/ledger';
              const isRecharge = l.includes('recharge') || u === '/recharge';
              const isJobUpdates = u === '/job-updates' || l === 'job updates';

              // Check user service access permissions
              if (isPan && !hasUserAccess(userPermissions, 'panCard') && !hasUserAccess(userPermissions, 'pan.access')) return false;
              if (isOffline && !hasUserAccess(userPermissions, 'offlineWork') && !hasUserAccess(userPermissions, 'offlineWork.access')) return false;
              if (isTools && !hasUserAccess(userPermissions, 'toolsModule') && !hasUserAccess(userPermissions, 'tools.view') && !hasUserAccess(userPermissions, 'tools.access')) return false;
              if (isQuick && !hasUserAccess(userPermissions, 'quickLinksModule') && !hasUserAccess(userPermissions, 'quickLinks.view') && !hasUserAccess(userPermissions, 'quicklinks.access')) return false;
              if (isCrm && !hasUserAccess(userPermissions, 'crm') && !hasUserAccess(userPermissions, 'crm.access')) return false;
              if (isWallet && !hasUserAccess(userPermissions, 'walletModule') && !hasUserAccess(userPermissions, 'wallet.balance')) return false;
              if (isLedger && !hasUserAccess(userPermissions, 'ledgerModule') && !hasUserAccess(userPermissions, 'ledger.view') && !hasUserAccess(userPermissions, 'wallet.ledger')) return false;
              if (isDash && !hasUserAccess(userPermissions, 'dashboardNavModule') && !hasUserAccess(userPermissions, 'dashboard.view')) return false;
              if (isRecharge && !hasUserAccess(userPermissions, 'rechargeModule') && !hasUserAccess(userPermissions, 'recharge.view')) return false;
              if (isJobUpdates && !hasUserAccess(userPermissions, 'jobUpdatesModule') && !hasUserAccess(userPermissions, 'jobUpdates.view')) return false;
              // Render all active menus configured in Admin Panel's Sidebar Menus
              return true;
            }).map((menu) => {
              const menuId = menu._id || menu.id;
              const isPan = menu.label && menu.label.toLowerCase().includes('pan');
              const isDash = menu.label && menu.label.toLowerCase().includes('dash');
              const isOffline = menu.label && menu.label.toLowerCase().includes('offline');
              const isTools = menu.label && menu.label.toLowerCase().includes('tool');
              const isCrm = (menu.label && menu.label.toLowerCase().includes('crm')) || menu.url === '/crm';
              const isSupportTicket = (menu.label && (menu.label.toLowerCase().includes('support') || menu.label.toLowerCase().includes('ticket'))) || menu.url === '/support-ticket' || menu.url === '/raise-support-ticket';
              const isRecharge = (menu.label && menu.label.toLowerCase().includes('recharge')) || menu.url === '/recharge';
              const isJobUpdates = menu.url === '/job-updates' || (menu.label && menu.label.toLowerCase() === 'job updates');
              const matchedDyn = getDynamicMenuForSidebarItem(menu) || findDynamicMenu(menu.url || menu.label);
              const isQuick = !matchedDyn && (
                menu.url === '/quick-links' ||
                menu.url === '/view-links' ||
                (menu.label && (menu.label.toLowerCase().includes('quick') || menu.label.toLowerCase() === 'view links'))
              );
              const isDynSelected = matchedDyn && activeDynLinkMenu && matchedDyn.key === activeDynLinkMenu.key;
              const isUrlMatched = Boolean(menu.url && menu.url.trim() !== '' && location.pathname.toLowerCase() === menu.url.trim().toLowerCase());
              const isSelected = isDynSelected ? true : (isUrlMatched ? true : (isPan ? isPanCardRoute : (isOffline ? isOfflineWorkRoute : (isTools ? isToolsRoute : (isQuick ? isQuickLinksRoute : (isCrm ? isCrmRoute : (isSupportTicket ? isSupportTicketRoute : (isRecharge ? isRechargeRoute : (isJobUpdates ? isJobUpdatesRoute : (isDash ? !isStandaloneRoute : activeMenuId === menuId))))))))));

              return (
                <div
                  key={menuId}
                  className={`menu-item-new ${isSelected ? 'active' : ''} ${!menu.label ? 'empty' : ''}`}
                  onClick={() => {
                    setActiveMenuId(menuId);
                    setIsMobileMenuOpen(false);
                    if (isTools || menu.url === '/tools') {
                      navigate('/tools');
                    } else if (isCrm || menu.url === '/crm') {
                      navigate('/crm');
                    } else if (isSupportTicket || menu.url === '/support-ticket' || menu.url === '/raise-support-ticket') {
                      navigate('/support-ticket');
                    } else if (isJobUpdates) {
                      navigate('/job-updates');
                    } else if (matchedDyn) {
                      navigate(matchedDyn.route);
                    } else if (isPan) {
                      navigate('/pancard');
                    } else if (isOffline) {
                      navigate('/offline-work');
                    } else if (isQuick) {
                      navigate('/quick-links');
                    } else if (menu.label && menu.label.toLowerCase().includes('recharge')) {
                      navigate('/recharge');
                    } else if (menu.url && menu.url.trim() !== '') {
                      const targetUrl = menu.url.trim();
                      if (targetUrl.startsWith('http://') || targetUrl.startsWith('https://')) {
                        window.open(targetUrl, '_blank');
                      } else {
                        navigate(targetUrl);
                      }
                    } else if (isDash) {
                      navigate('/dashboard');
                    } else if (menu.label && (menu.label.toLowerCase().includes('report') || menu.label.toLowerCase().includes('ledger'))) {
                      navigate('/ledger');
                    } else if (menu.label && menu.label.toLowerCase().includes('wallet')) {
                      navigate('/wallet');
                    }
                  }}
                >
                  {getMenuIcon(menu.label, menu.url)}
                  <span className="menu-label-text">{menu.label}</span>
                  <span className="active-chevron">›</span>
                </div>
              );
            })}
          </div>

          {/* Bottom Subtle Amber Wave Stroke Lines */}
          <svg className="sidebar-bottom-wave-overlay" viewBox="0 0 240 160" preserveAspectRatio="none">
            <defs>
              <linearGradient id="amberBottomWaveGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#ea580c" stopOpacity="0.9" />
                <stop offset="50%" stopColor="#c2410c" stopOpacity="0.7" />
                <stop offset="100%" stopColor="#7c2d12" stopOpacity="0.2" />
              </linearGradient>
            </defs>
            <path
              d="M 10,160 C 70,135 140,125 245,60"
              fill="none"
              stroke="url(#amberBottomWaveGrad)"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M 50,160 C 100,145 150,135 245,90"
              fill="none"
              stroke="url(#amberBottomWaveGrad)"
              strokeWidth="2"
              opacity="0.6"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* Main Content Area */}
        <div className="content-area-new">

          {/* Top Header Tabs */}
          {hasUserAccess(userPermissions, 'dashboardNavModule') && (hasUserAccess(userPermissions, 'dashboard.topTabs') || hasUserAccess(userPermissions, 'dashboard.view') || hasUserAccess(userPermissions, 'dashboard.stats') || hasUserAccess(userPermissions, 'dashboard.assignedWork') || hasUserAccess(userPermissions, 'dashboard.activitySummary')) && topTabsData.length > 0 && (() => {
            const visibleTopTabs = topTabsData.filter((tab) => {
              const label = (tab.label || '').toLowerCase();
              const url = (tab.url || '').toLowerCase();
              if (label.includes('wallet point') && !hasUserAccess(userPermissions, 'wallet.points') && !hasUserAccess(userPermissions, 'walletModule')) return false;
              if (label.includes('add amount') && !hasUserAccess(userPermissions, 'wallet.addAmount') && !hasUserAccess(userPermissions, 'wallet.requisition') && !hasUserAccess(userPermissions, 'walletModule')) return false;
              if (label.includes('recharge') && !label.includes('dth') && !hasUserAccess(userPermissions, 'wallet.recharge') && !hasUserAccess(userPermissions, 'walletModule')) return false;
              if (label.includes('travel') && !hasUserAccess(userPermissions, 'wallet.travels') && !hasUserAccess(userPermissions, 'walletModule')) return false;
              if ((label.includes('dmt') || label.includes('money transfer')) && !hasUserAccess(userPermissions, 'wallet.dmt') && !hasUserAccess(userPermissions, 'walletModule')) return false;
              if (label.includes('dth') && !hasUserAccess(userPermissions, 'wallet.dth') && !hasUserAccess(userPermissions, 'walletModule')) return false;
              if ((label.includes('ledger') || label.includes('report')) && !hasUserAccess(userPermissions, 'wallet.ledger') && !hasUserAccess(userPermissions, 'ledgerModule') && !hasUserAccess(userPermissions, 'ledger.view')) return false;
              if ((label.includes('tool') || url.includes('/tools')) && !hasUserAccess(userPermissions, 'toolsModule') && !hasUserAccess(userPermissions, 'tools.view')) return false;
              if (label.includes('pan') && !hasUserAccess(userPermissions, 'panCard') && !hasUserAccess(userPermissions, 'pan.access')) return false;
              if (label.includes('offline') && !hasUserAccess(userPermissions, 'offlineWork') && !hasUserAccess(userPermissions, 'offlineWork.access')) return false;
              if (label.includes('wallet') && !label.includes('ledger') && !label.includes('point') && !hasUserAccess(userPermissions, 'walletModule')) return false;
              return true;
            });
            if (visibleTopTabs.length === 0) return null;
            return (
              <div className="top-tabs-scroll-container" ref={topTabsContainerRef}>
                <div className="top-tabs-new" ref={topTabsRef}>
                  {visibleTopTabs.map((tab) => {
                    const tabId = tab._id || tab.id;
                    const label = (tab.label || '').toLowerCase();
                    const isSelected =
                      (isWalletRoute && label.includes('wallet')) ||
                      (isLedgerRoute && label.includes('ledger')) ||
                      (!isStandaloneRoute && activeTabId === tabId);

                    return (
                      <button
                        key={tabId}
                        className={`tab-btn-new ${isSelected ? 'active' : ''}`}
                        onClick={() => {
                          setActiveTabId(tabId);
                          if (label.includes('ledger') || label.includes('report')) {
                            navigate('/ledger');
                          } else if (label.includes('wallet')) {
                            navigate('/wallet');
                          } else if (tab.url) {
                            const rawUrl = tab.url.trim();
                            if (rawUrl.startsWith('/')) {
                              navigate(rawUrl);
                            } else {
                              try {
                                const parsed = new URL(rawUrl);
                                if (
                                  parsed.hostname === window.location.hostname ||
                                  parsed.hostname === 'one.mbmitra.in' ||
                                  parsed.hostname === 'mbmitra.in'
                                ) {
                                  navigate(`${parsed.pathname}${parsed.search}${parsed.hash}`);
                                } else {
                                  window.open(rawUrl, '_blank');
                                }
                              } catch {
                                navigate('/dashboard');
                              }
                            }
                          } else {
                            navigate('/dashboard');
                          }
                        }}
                        style={{ cursor: 'pointer' }}
                      >
                        {getTabIcon(tab.label)}
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
                {hasMoreTopTabs && (
                  <button
                    type="button"
                    className="top-tabs-more"
                    aria-label="Show more dashboard tabs"
                    onClick={() => {
                      const tabsScroller = topTabsRef.current;
                      if (!tabsScroller) return;
                      const maxScroll = tabsScroller.scrollWidth - tabsScroller.clientWidth;
                      if (maxScroll <= 0) return;
                      const nextScroll = tabsScroller.scrollLeft >= maxScroll - 1
                        ? 0
                        : Math.min(tabsScroller.scrollLeft + tabsScroller.clientWidth * 0.8, maxScroll);
                      tabsScroller.scrollTo({ left: nextScroll, behavior: 'smooth' });
                    }}
                  >
                    More <span aria-hidden="true">›</span>
                  </button>
                )}
              </div>
            );
          })()}

          {/* Action Cards Marquee Showcase (Only show on Dashboard, hide on Ledger & Wallet routes) */}
          {!isStandaloneRoute && hasUserAccess(userPermissions, 'dashboardNavModule') && (hasUserAccess(userPermissions, 'dashboard.actionCards') || hasUserAccess(userPermissions, 'dashboard.view') || hasUserAccess(userPermissions, 'dashboard.stats') || hasUserAccess(userPermissions, 'dashboard.assignedWork') || hasUserAccess(userPermissions, 'dashboard.activitySummary')) && (
            <div className="action-cards-container">
              <div className="action-cards-wrapper">
                <div className="action-cards-track-scroll">
                  {[...actionCardsData, ...actionCardsData].map((card, index) => {
                    const cardId = card._id || card.id;
                    const isSelected = activeCardId === cardId;
                    return (
                      <div key={(cardId || 'card') + '-' + index} className="action-card-new">
                        <div
                          className={`action-card-inner ${isSelected ? 'active' : ''}`}
                          style={{ cursor: 'pointer' }}
                          onClick={() => {
                            setActiveCardId(cardId);
                            if (card.url) openActionCardUrl(card.url);
                          }}
                        >
                          <img
                            src={card.img}
                            alt={card.title || 'Service'}
                            className="card-img"
                            onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }}
                          />

                          {card.isAeps ? (
                            <div className="card-fallback aeps-fallback" style={{ display: 'none' }}>
                              <div className="aeps-e">e</div>
                              <div className="aeps-text">A <span>P S</span></div>
                            </div>
                          ) : (
                            <div className="card-fallback" style={{ display: 'none' }}>{card.icon || '💳'}</div>
                          )}

                          <div className="card-hover-overlay">
                            <span className="card-open-btn">Open Service →</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Main Content Display: Ledger View, Wallet View, or Banner Showcase */}
          {isLedgerRoute ? (
            (!hasUserAccess(userPermissions, 'ledgerModule') && !hasUserAccess(userPermissions, 'ledger.view')) ? (
              <AccessRestrictedNotice title="Wallet Ledger" onBack={() => navigate('/dashboard')} />
            ) : (
              <LedgerView currentUser={localStorage.getItem('currentUser')} walletBalance={walletBalance} userPermissions={userPermissions} />
            )
          ) : isWalletRoute ? (
            !hasUserAccess(userPermissions, 'walletModule') ? (
              <AccessRestrictedNotice title="My Wallet" onBack={() => navigate('/dashboard')} />
            ) : (
              <WalletModal
                isOpen={true}
                inlineMode={true}
                onClose={() => navigate('/dashboard')}
                currentUser={localStorage.getItem('currentUser')}
                initialTab={walletTab}
                walletBalance={walletBalance}
                onBalanceUpdate={(newBal) => setWalletBalance(newBal)}
                theme={theme}
                userPermissions={userPermissions}
              />
            )
          ) : isPanCardRoute ? (
            !hasUserAccess(userPermissions, 'panCard') ? (
              <AccessRestrictedNotice title="PAN Card Services" onBack={() => navigate('/dashboard')} />
            ) : (
              <PanCardView
                currentUser={localStorage.getItem('currentUser')}
                walletBalance={walletBalance}
                onClose={() => navigate('/dashboard')}
                theme={theme}
                userPermissions={userPermissions}
              />
            )
          ) : isOfflineWorkRoute ? (
            !hasUserAccess(userPermissions, 'offlineWork') ? (
              <AccessRestrictedNotice title="Offline Work Services" onBack={() => navigate('/dashboard')} />
            ) : (
              <OfflineWorkView
                currentUser={localStorage.getItem('currentUser')}
                walletBalance={walletBalance}
                onClose={() => navigate('/dashboard')}
                theme={theme}
                userPermissions={userPermissions}
              />
            )
          ) : isPdfFormRoute ? (
            <PdfFormView
              theme={theme}
              currentUser={localStorage.getItem('currentUser')}
              onBalanceUpdate={(newBal) => setWalletBalance(newBal)}
            />
          ) : isQuickLinksRoute ? (() => {
            if (!hasUserAccess(userPermissions, 'quickLinksModule') && !hasUserAccess(userPermissions, 'quickLinks.view')) {
              return <AccessRestrictedNotice title="Quick Links" onBack={() => navigate('/dashboard')} />;
            }
            const quickItem = (sidebarMenuData || []).find(m => {
              const d = getDynamicMenuForSidebarItem(m);
              if (d) return false;
              const l = (m.label || '').toLowerCase();
              const u = (m.url || '').toLowerCase();
              return l.includes('quick') || l === 'view links' || u === '/quick-links' || u === '/view-links';
            });
            const quickTitle = (quickItem && quickItem.label && quickItem.label.trim()) || 'Available links';
            return (
              <QuickLinksView
                menuKey="quickLinks"
                pageTitle={quickTitle}
                pageSubtitle="Access important form links, video guides and portals instantly"
                theme={theme}
                currentUser={localStorage.getItem('currentUser')}
                walletBalance={walletBalance}
                onBalanceUpdate={(newBal) => setWalletBalance(newBal)}
                sidebarMenus={sidebarMenuData}
                userPermissions={userPermissions}
              />
            );
          })() : isToolsRoute ? (
            (!hasUserAccess(userPermissions, 'toolsModule') && !hasUserAccess(userPermissions, 'tools.view')) ? (
              <AccessRestrictedNotice title="Tools & AI Utilities" onBack={() => navigate('/dashboard')} />
            ) : (
              <ToolsView
                theme={theme}
                currentUser={localStorage.getItem('currentUser')}
                walletBalance={walletBalance}
                onBalanceUpdate={(newBal) => setWalletBalance(newBal)}
                onClose={() => navigate('/dashboard')}
                userPermissions={userPermissions}
              />
            )
          ) : isCrmRoute ? (
            (!hasUserAccess(userPermissions, 'crm') && !hasUserAccess(userPermissions, 'crm.access')) ? (
              <AccessRestrictedNotice title="CRM Suite" onBack={() => navigate('/dashboard')} />
            ) : (
              <CrmView
                theme={theme}
                currentUser={localStorage.getItem('currentUser')}
                walletBalance={walletBalance}
                onBalanceUpdate={(newBal) => setWalletBalance(newBal)}
                onClose={() => navigate('/dashboard')}
                userPermissions={userPermissions}
              />
            )
          ) : isRechargeRoute ? (
            (!hasUserAccess(userPermissions, 'rechargeModule') && !hasUserAccess(userPermissions, 'recharge.view')) ? (
              <AccessRestrictedNotice title="Recharge Services" onBack={() => navigate('/dashboard')} />
            ) : (
              <RechargeView
                theme={theme}
                currentUser={localStorage.getItem('currentUser')}
                walletBalance={walletBalance}
                onBalanceUpdate={(newBal) => setWalletBalance(newBal)}
                userPermissions={userPermissions}
              />
            )
          ) : isSupportTicketRoute ? (
            <SupportTicketView userPermissions={userPermissions} />
          ) : isIdeasFeedbackRoute ? (
            <IdeasFeedbackView />
          ) : isVideoTrainingRoute ? (
            <VideoTrainingView />
          ) : isSlidesBannersRoute ? (
            <SlidesBannersView />
          ) : isReferEarnRoute ? (
            <ReferEarnView />
          ) : isGroupBookingRoute ? (
            <GroupBookingView />
          ) : isHolidayPackagesRoute ? (
            <HolidayPackagesView />
          ) : isMarketplaceRoute ? (
            <MarketplaceView />
          ) : isJobUpdatesRoute ? (
            (!hasUserAccess(userPermissions, 'jobUpdatesModule') && !hasUserAccess(userPermissions, 'jobUpdates.view')) ? (
              <AccessRestrictedNotice title="Job Updates" onBack={() => navigate('/dashboard')} />
            ) : (
              <JobUpdatesView />
            )
          ) : isDynLinkMenuRoute ? (() => {
            const isStatusApiPortal = location.pathname.toLowerCase().replace(/\/+$/, '') === '/status-api' ||
              activeDynLinkMenu.key.toLowerCase() === 'statusapi' ||
              String(activeDynLinkMenu.label || '').trim().toLowerCase() === 'status api';
            const dynPermKey = isStatusApiPortal ? 'dyn.statusApi' : `dyn.${activeDynLinkMenu.key}`;
            if (!hasUserAccess(userPermissions, dynPermKey)) {
              return <AccessRestrictedNotice title={activeDynLinkMenu.label || 'Dynamic Portal'} onBack={() => navigate('/dashboard')} />;
            }
            if (isStatusApiPortal) {
              return <StatusApiView theme={theme} onBack={() => navigate('/pancard')} />;
            }
            const currentDynItem = (sidebarMenuData || []).find(m => {
              if (m.url && activeDynLinkMenu.route && m.url.toLowerCase().trim() === activeDynLinkMenu.route.toLowerCase().trim()) return true;
              const d = getDynamicMenuForSidebarItem(m);
              return d && d.key === activeDynLinkMenu.key;
            });
            const isMenuOff = currentDynItem && currentDynItem.dynamicActive === false;
            const dynTitle = (currentDynItem && currentDynItem.label && currentDynItem.label.trim()) || activeDynLinkMenu.label;

            if (isMenuOff) {
              return (
                <div style={{ padding: '60px 20px', textAlign: 'center', background: '#ffffff', borderRadius: '16px', margin: '20px', boxShadow: '0 4px 16px rgba(0,0,0,0.06)' }}>
                  <div style={{ fontSize: '48px', marginBottom: '14px' }}>🔒</div>
                  <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#1e293b', marginBottom: '8px' }}>
                    {dynTitle} is Currently Inactive
                  </h2>
                  <p style={{ color: '#64748b', fontSize: '14px', maxWidth: '420px', margin: '0 auto 20px' }}>
                    This menu section has been turned OFF by the administrator.
                  </p>
                  <button
                    onClick={() => navigate('/dashboard')}
                    style={{ padding: '10px 24px', borderRadius: '8px', background: '#3b82f6', color: '#fff', border: 'none', fontWeight: 700, cursor: 'pointer' }}
                  >
                    Go to Dashboard
                  </button>
                </div>
              );
            }

            return (
              <QuickLinksView
                menuKey={activeDynLinkMenu.key}
                pageTitle={dynTitle}
                pageSubtitle={`Available dynamic links and portals for ${dynTitle}`}
                theme={theme}
                currentUser={localStorage.getItem('currentUser')}
                walletBalance={walletBalance}
                onBalanceUpdate={(newBal) => setWalletBalance(newBal)}
                sidebarMenus={sidebarMenuData}
                userPermissions={userPermissions}
              />
            );
          })() : (
            bannersData.length > 0 && hasUserAccess(userPermissions, 'dashboardNavModule') && (hasUserAccess(userPermissions, 'dashboard.banners') || hasUserAccess(userPermissions, 'dashboard.view') || hasUserAccess(userPermissions, 'dashboard.stats') || hasUserAccess(userPermissions, 'dashboard.assignedWork') || hasUserAccess(userPermissions, 'dashboard.activitySummary')) && (
              <div className={`banner-area-new ${activeBannerId ? 'active' : ''}`}>
                {bannersData.map((banner) => {
                  const bannerId = banner._id || banner.id;
                  const isSelected = activeBannerId === bannerId;
                  return (
                    <div
                      key={bannerId}
                      className={`banner-item-wrapper ${isSelected ? 'active' : ''}`}
                      onClick={() => setActiveBannerId(bannerId)}
                      style={{ cursor: 'pointer' }}
                    >
                      <img
                        src={banner.img}
                        alt={banner.alt || 'Banner'}
                        className="banner-img"
                        onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }}
                      />
                      <div className="banner-fallback" style={{ display: 'none' }}>
                        <div className="sun-new"></div>
                        <div className="plane-shadow">{banner.fallbackIcon}</div>
                        <div className="person-shadow">{banner.fallbackPerson}</div>
                      </div>
                      <div className="banner-shine-overlay"></div>
                    </div>
                  );
                })}
              </div>
            )
          )}

        </div>
      </div>

      {!isLedgerRoute && !isWalletRoute && !isPanCardRoute && !isPdfFormRoute && !location.pathname.startsWith('/offline-work') && !location.pathname.startsWith('/quick-links') && !location.pathname.startsWith('/tools') && !location.pathname.startsWith('/crm') && !location.pathname.startsWith('/support-ticket') && !isIdeasFeedbackRoute && !isVideoTrainingRoute && !isSlidesBannersRoute && !isReferEarnRoute && !isGroupBookingRoute && !isHolidayPackagesRoute && !isMarketplaceRoute && !isJobUpdatesRoute && (
        <div
          style={{
            margin: '0 14px 4px',
            background: 'linear-gradient(180deg, #ffffff 0%, #fffaf5 100%)',
            border: '1.5px solid #fed7aa',
            borderRadius: '16px',
            padding: '14px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
            boxShadow: '0 4px 18px rgba(234, 88, 12, 0.1)',
            flexShrink: 0
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '9px', fontWeight: '900', fontSize: '16px', color: '#dc2626', whiteSpace: 'nowrap', letterSpacing: '-0.2px' }}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="#ea580c">
              <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" />
            </svg>
            <span>Why MB Mitra One?</span>
          </div>

          {[
            {
              icon: (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ea580c" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="9" />
                  <polyline points="9 12 11 14 15 10" />
                </svg>
              ),
              line1: 'Single Platform',
              line2: 'Multi Services'
            },
            {
              icon: (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  <polyline points="9 12 11 14 15 10" />
                </svg>
              ),
              line1: 'Fast & Secure',
              line2: 'Transactions'
            },
            {
              icon: (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ea580c" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
                  <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
                </svg>
              ),
              line1: 'Real-time',
              line2: 'Support'
            },
            {
              icon: (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#d97706" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                  <ellipse cx="12" cy="6" rx="7" ry="3" />
                  <path d="M5 6v6c0 1.66 3.13 3 7 3s7-1.34 7-3V6" />
                  <path d="M5 12v6c0 1.66 3.13 3 7 3s7-1.34 7-3v-6" />
                </svg>
              ),
              line1: 'Higher',
              line2: 'Commission'
            },
            {
              icon: (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ea580c" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
                  <polyline points="17 6 23 6 23 12" />
                </svg>
              ),
              line1: 'Retailer',
              line2: 'Growth Tools'
            }
          ].map((item, idx) => (
            <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '9px', paddingLeft: '14px', borderLeft: '2px solid #cbd5e1', textAlign: 'left' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{item.icon}</span>
              <div style={{ lineHeight: 1.2, textAlign: 'left' }}>
                <div style={{ fontSize: '13px', fontWeight: '900', color: '#0f172a', letterSpacing: '-0.1px' }}>{item.line1}</div>
                <div style={{ fontSize: '13px', fontWeight: '900', color: '#0f172a', letterSpacing: '-0.1px' }}>{item.line2}</div>
              </div>
            </div>
          ))}

          <a
            href="https://wa.me/917777885526"
            target="_blank"
            rel="noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '10px',
              padding: '7px 16px',
              borderRadius: '999px',
              background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
              color: '#ffffff',
              textDecoration: 'none',
              fontSize: '12px',
              fontWeight: '800',
              boxShadow: '0 4px 12px rgba(234, 88, 12, 0.35)',
              whiteSpace: 'nowrap',
              textAlign: 'left'
            }}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
            </svg>
            <div style={{ lineHeight: 1.15 }}>
              <div>Join Our</div>
              <div>WhatsApp Community</div>
            </div>
            <span style={{ fontSize: '16px', fontWeight: '900' }}>›</span>
          </a>
        </div>
      )}

      {showMyProfileModal && (
        <RetailerProfileModal
          userId={(() => { try { return JSON.parse(localStorage.getItem('user') || '{}')?.userId || ''; } catch { return ''; } })()}
          onClose={() => setShowMyProfileModal(false)}
        />
      )}
    </div>
  );
};

export default Dashboard;
