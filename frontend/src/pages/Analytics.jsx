import { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
  XAxis, YAxis, CartesianGrid, AreaChart, Area
} from 'recharts';
import {
  FiTrendingUp, FiTrendingDown, FiDollarSign, FiBox, FiActivity,
  FiMusic, FiBarChart2, FiRefreshCw,
  FiAlertTriangle
} from 'react-icons/fi';
// Default export — same pattern as CheckIn.jsx
import ToastContext from '../context/ToastContext';

const BASE_URL = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api`;

// ===== AUTH HEADER HELPER =====
// Builds a Bearer token header for JWT-protected admin routes. Accepts any
// known token key so the call works across login flows.
const getAuthHeaders = () => {
  const token =
    localStorage.getItem('token') ||
    localStorage.getItem('adminToken') ||
    localStorage.getItem('authToken');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

// ===== LOCAL KEYFRAMES =====
// Analytics page theme. Follows the scroll rules used on the Check-In page:
// 1. No continuous animations inside charts or lists.
// 2. Card hover changes border/shadow only (no transforms).
// 3. Animations are limited to the header, card entrances, and empty states.
function AnalyticsStyles() {
  return (
    <style>{`
      @keyframes anFadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      @keyframes anSlideUp {
        from { opacity: 0; transform: translateY(20px); }
        to { opacity: 1; transform: translateY(0); }
      }
      @keyframes anRevealUp {
        from { opacity: 0; transform: translateY(28px) scale(0.98); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }
      @keyframes anPopIn {
        0% { opacity: 0; transform: scale(0.85); }
        60% { transform: scale(1.03); }
        100% { opacity: 1; transform: scale(1); }
      }
      @keyframes anRipple {
        from { transform: scale(0); opacity: 0.4; }
        to { transform: scale(1); opacity: 0; }
      }
      @keyframes anBarGrow {
        from { width: 0 !important; }
      }
      /* Icon spin keyframes */
      @keyframes anIconSpinOnce {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
      /* Scroll rule: bars get a one-shot grow animation only */
      .an-bar-fill {
        animation: anBarGrow 0.9s cubic-bezier(0.22, 1, 0.36, 1) both;
      }

      /* ===== BUTTON ICON SPIN RULES =====
         Click triggers a one-shot 360° spin (.spinning);
         external loading keeps it spinning continuously (.spin-loop).
         SVGs need inline-block so transforms apply. */
      .an-btn-content svg {
        display: inline-block;
      }
      .an-btn-content.spinning svg {
        animation: anIconSpinOnce 0.6s cubic-bezier(0.4, 0, 0.2, 1);
      }
      .an-btn-content.spin-loop svg {
        animation: anIconSpinOnce 0.8s linear infinite;
      }
    `}</style>
  );
}

// ===== UNIFIED RIPPLE HOOK =====
// Same ripple logic as the Check-In page: spawns an expanding circle at the
// click coordinates and cleans it up after playback.
function useRipple() {
  const [ripples, setRipples] = useState([]);

  const addRipple = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2;
    const ripple = {
      id: Date.now() + Math.random(),
      size,
      x: e.clientX - rect.left - size / 2,
      y: e.clientY - rect.top - size / 2,
    };
    setRipples((r) => [...r, ripple]);
    setTimeout(() => setRipples((r) => r.filter((item) => item.id !== ripple.id)), 600);
  };

  const rippleLayer = ripples.map((r) => (
    <span
      key={r.id}
      className="absolute rounded-full bg-white/30 pointer-events-none"
      style={{
        width: r.size,
        height: r.size,
        left: r.x,
        top: r.y,
        animation: 'anRipple 0.6s ease-out forwards',
      }}
    ></span>
  ));

  return { addRipple, rippleLayer };
}

// ===== UNIFIED ACTION BUTTON =====
// Shared with the Check-In page. Combines ripple click, shine sweep, active
// press scale, focus ring, icon click spin, and optional spinner state.
// variants: primary (neon) | ghost (dark) | danger (red)
// sizes: sm | md | lg | xl
// iconSpinOnLoad: keeps the icon spinning continuously while external
// loading is in progress; every click restarts a one-shot spin.
function ActionButton({
  children, onClick, type = 'button', disabled = false,
  variant = 'primary', size = 'md', fullWidth = false,
  iconSpinOnLoad = false,
  className = '', ...props
}) {
  const { addRipple, rippleLayer } = useRipple();

  // Counter bumped on every click; changing the key remounts the content
  // wrapper so the spin animation restarts each time.
  const [spinCount, setSpinCount] = useState(0);

  const variants = {
    primary:
      'bg-[#43B062] text-black shadow-[0_4px_14px_-4px_rgba(67,176,98,0.5)] ' +
      'hover:bg-[#4dc76f] hover:shadow-[0_12px_28px_-8px_rgba(67,176,98,0.65),0_0_0_1px_rgba(67,176,98,0.4)]',
    ghost:
      'bg-[#2a2a2a] text-gray-300 border border-[#2a2a2a] ' +
      'hover:bg-[#333] hover:text-white hover:border-[#43B062]/40',
    danger:
      'bg-[#E5604C]/10 text-[#E5604C] border border-[#E5604C]/40 ' +
      'hover:bg-[#E5604C]/20 hover:text-[#ff7a63]',
  };

  const sizes = {
    sm: 'px-3.5 py-1.5 text-[11px] rounded-lg',
    md: 'px-5 py-2 text-xs rounded-xl',
    lg: 'px-6 py-2.5 text-sm rounded-xl',
    xl: 'px-8 py-3 text-sm rounded-xl',
  };

  const base =
    'relative overflow-hidden group/btn inline-flex items-center justify-center gap-2 ' +
    'font-bold cursor-pointer select-none ' +
    'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#43B062] ' +
    'transition-[background-color,color,border-color,box-shadow] duration-300 ease-out ' +
    'active:scale-[0.96] active:duration-75 ' +
    'disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none';

  const handleClick = (e) => {
    if (disabled) return;
    addRipple(e);
    // Bump the counter so the icon spins on each click.
    setSpinCount((c) => c + 1);
    if (onClick) onClick(e);
  };

  // Content wrapper: external loading state takes priority over click spin.
  const contentClass =
    'an-btn-content relative z-10 inline-flex items-center gap-1.5 ' +
    (iconSpinOnLoad ? 'spin-loop' : spinCount > 0 ? 'spinning' : '');

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={handleClick}
      className={`${base} ${variants[variant]} ${sizes[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {/* Shine sweep */}
      <span className="absolute inset-0 pointer-events-none">
        <span className="absolute top-0 left-0 h-full w-1/2 -translate-x-[150%] bg-gradient-to-r from-transparent via-white/25 to-transparent skew-x-[-20deg] transition-transform duration-700 ease-out group-hover/btn:translate-x-[350%]"></span>
      </span>
      {/* Ripple circles */}
      {rippleLayer}
      {/* key={spinCount} remounts the wrapper so the spin animation restarts */}
      <span key={spinCount} className={contentClass}>
        {children}
      </span>
    </button>
  );
}

// ===== BUTTON SPINNER =====
// Used for full-page loading states only; buttons now use the icon spin.
function ButtonSpinner({ dark = true, size = 'w-3.5 h-3.5' }) {
  return (
    <span
      className={`${size} border-2 rounded-full animate-spin ${
        dark ? 'border-black/30 border-t-black' : 'border-[#2a2a2a] border-t-[#43B062]'
      }`}
    />
  );
}

// ===== STAT CARD =====
// Stat container with staggered entrance animation and an icon badge.
function StatCard({ children, icon, iconColor, delay = 0 }) {
  return (
    <div
      className="bg-[#131313] border border-[#2a2a2a] p-6 rounded-xl relative overflow-hidden
                 transition-[border-color,box-shadow] duration-300 hover:border-[#43B062]/30
                 hover:shadow-[0_8px_30px_-12px_rgba(67,176,98,0.15)]"
      style={{ animation: `anRevealUp 0.6s cubic-bezier(0.22,1,0.36,1) ${delay}s backwards` }}
    >
      <div className="flex justify-between items-start">
        <div className="min-w-0">{children}</div>
        <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${iconColor}`}>
          {icon}
        </div>
      </div>
    </div>
  );
}

// ===== CHART EMPTY STATE =====
// Rendered inside a chart panel when there is no data to plot yet.
function ChartEmpty({ icon, message, sub }) {
  return (
    <div className="flex flex-col items-center justify-center h-full text-gray-600">
      <div
        className="w-12 h-12 rounded-full bg-[#1a1a1a] border border-[#2a2a2a] flex items-center justify-center mb-3"
        style={{ animation: 'anPopIn 0.4s ease-out' }}
      >
        {icon}
      </div>
      <p className="text-sm text-gray-500">{message}</p>
      {sub && <p className="text-xs text-gray-600 mt-1">{sub}</p>}
    </div>
  );
}

// ===== MAIN ANALYTICS COMPONENT =====
// Screen #17 — Analytics & Reports. Pulls aggregated booking stats from the
// backend and renders KPI cards, revenue trends, status donut, and top gear.
const Analytics = () => {
  const [chartData, setChartData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState('');

  // Default-imported context with a safe guard so a missing provider never crashes
  const toastCtx = useContext(ToastContext);
  const showToast = (type, title, message) => {
    if (toastCtx && typeof toastCtx.showToast === 'function') {
      toastCtx.showToast(type, title, message);
    }
  };

  // ===== FETCH CHART DATA =====
  // Calls the stats endpoint with the auth header and normalizes the payload
  // into a stable shape (arrays coerced, defaults filled in). Empty data
  // clears any error; 401 and network failures set distinct messages, and
  // user-triggered refreshes show toast feedback.
  const fetchChartData = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const res = await axios.get(`${BASE_URL}/bookings/stats/charts`, {
        headers: getAuthHeaders(),
      });
      const data = res.data?.data || res.data || {};
      setChartData({
        monthlyRevenue: Array.isArray(data.monthlyRevenue) ? data.monthlyRevenue : [],
        revenueByCategory: Array.isArray(data.revenueByCategory) ? data.revenueByCategory : [],
        statusCounts: data.statusCounts || { Active: 0, Completed: 0, Pending: 0 },
        topRented: Array.isArray(data.topRented) ? data.topRented : [],
        growth: data.growth ?? null,
      });
      setFetchError('');
      if (isRefresh) {
        showToast('success', 'Refreshed', 'Analytics data updated successfully.');
      }
    } catch (error) {
      console.error('Error fetching chart data:', error);
      setChartData({
        monthlyRevenue: [],
        revenueByCategory: [],
        statusCounts: { Active: 0, Completed: 0, Pending: 0 },
        topRented: [],
        growth: null,
      });
      if (error.response?.status === 401) {
        setFetchError(
          'Session expired or not logged in as Admin. Please log in again to view analytics.'
        );
        showToast('error', 'Unauthorized', 'Please log in as Admin to view analytics.');
      } else {
        setFetchError('Could not load analytics data. Is the backend server running?');
        if (isRefresh) showToast('error', 'Fetch Failed', 'Could not load analytics data.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchChartData();
  }, []);

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const formattedMonthlyData = (chartData?.monthlyRevenue || []).map((item) => ({
    ...item,
    monthName: monthNames[(item.month || 1) - 1],
  }));

  // ===== DERIVED METRICS =====
  // All headline numbers are computed from the real API response.
  const monthlyRevenue = chartData?.monthlyRevenue || [];
  const statusCounts = chartData?.statusCounts || { Active: 0, Completed: 0, Pending: 0 };

  const totalIncome = monthlyRevenue.reduce((acc, curr) => acc + (Number(curr.revenue) || 0), 0);
  const totalRentals =
    (statusCounts.Active || 0) + (statusCounts.Completed || 0) + (statusCounts.Pending || 0);

  const activeCount = statusCounts.Active || 0;
  const completedCount = statusCounts.Completed || 0;
  const growth = chartData?.growth;
  const topRented = chartData?.topRented || [];

  // Donut only renders segments with a non-zero count.
  const donutData = [
    { name: 'Active', value: activeCount },
    { name: 'Completed', value: completedCount },
  ].filter((d) => d.value > 0);

  /* ===== LOADING SCREEN ===== */
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-gray-500">
        <ButtonSpinner dark={false} size="w-10 h-10" />
        <p className="text-sm tracking-wide mt-4">Loading Analytics...</p>
      </div>
    );
  }

  return (
    <div className="text-white max-w-6xl mx-auto" style={{ animation: 'anFadeIn 0.4s ease-out' }}>
      <AnalyticsStyles />

      {/* ===== HEADER ===== */}
      <div className="mb-10" style={{ animation: 'anSlideUp 0.5s ease-out' }}>
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="h-[1px] w-8 bg-[#43B062]/40"></div>
              <span className="text-gray-500 text-xs font-semibold tracking-[0.25em] uppercase">
                Performance Metrics
              </span>
            </div>
            <div className="flex flex-wrap items-baseline gap-x-3">
              <h1 className="text-3xl md:text-4xl font-serif font-normal text-white tracking-tight">Analytics &amp;</h1>
              <span
                className="font-['Dancing_Script'] text-[#43B062] text-4xl md:text-5xl leading-none
                           drop-shadow-[0_0_10px_rgba(67,176,98,0.35)]"
              >
                Reports
              </span>
            </div>
            <p className="text-gray-400 text-sm mt-2">Overview of business performance and rental metrics.</p>
          </div>

          {/* Refresh button: icon spins continuously while refreshing, plus a one-shot spin on click */}
          <ActionButton
            variant="ghost"
            size="lg"
            iconSpinOnLoad={refreshing}
            onClick={() => fetchChartData(true)}
            disabled={refreshing}
          >
            <FiRefreshCw size={14} /> {refreshing ? 'Refreshing...' : 'Refresh Data'}
          </ActionButton>
        </div>
      </div>

      {/* ===== FETCH ERROR BANNER (401 / NETWORK) ===== */}
      {fetchError && (
        <div
          className="bg-[#131313] border border-[#E5604C]/40 text-[#E5604C] text-xs px-4 py-3 rounded-lg mb-6
                     flex items-start gap-2"
          style={{ animation: 'anSlideUp 0.4s ease-out' }}
        >
          <FiAlertTriangle size={14} className="mt-0.5 shrink-0" />
          <span>{fetchError}</span>
          {/* Retry button: icon spins on click and loops while retrying */}
          <span className="ml-auto shrink-0">
            <ActionButton
              variant="danger"
              size="sm"
              iconSpinOnLoad={refreshing}
              onClick={() => fetchChartData(true)}
              disabled={refreshing}
            >
              <FiRefreshCw size={12} /> {refreshing ? 'Retrying...' : 'Retry'}
            </ActionButton>
          </span>
        </div>
      )}

      {/* ===== TOP STAT CARDS (REAL DATA ONLY) ===== */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <StatCard
          delay={0.1}
          icon={<FiDollarSign size={20} />}
          iconColor="bg-[#43B062]/10 text-[#43B062]"
        >
          <p className="text-gray-400 text-sm mb-1">Total Income</p>
          <h3
            className="text-2xl font-bold text-white"
            style={{ animation: 'anSlideUp 0.4s ease-out 0.2s backwards' }}
          >
            LKR {totalIncome.toLocaleString()}
          </h3>
          {growth !== null && growth !== undefined ? (
            <p className={`text-xs mt-2 flex items-center gap-1 ${growth >= 0 ? 'text-[#43B062]' : 'text-[#E5604C]'}`}>
              {growth >= 0 ? <FiTrendingUp size={12} /> : <FiTrendingDown size={12} />}
              {growth >= 0 ? '+' : ''}{growth}% vs last month
            </p>
          ) : (
            <p className="text-gray-600 text-xs mt-2">Awaiting booking data</p>
          )}
        </StatCard>

        <StatCard
          delay={0.2}
          icon={<FiBox size={20} />}
          iconColor="bg-blue-500/10 text-blue-400"
        >
          <p className="text-gray-400 text-sm mb-1">Total Rentals</p>
          <h3
            className="text-2xl font-bold text-white"
            style={{ animation: 'anSlideUp 0.4s ease-out 0.3s backwards' }}
          >
            {totalRentals}
          </h3>
          <p className="text-gray-600 text-xs mt-2">
            {statusCounts.Pending > 0
              ? `${statusCounts.Pending} pending approval${statusCounts.Pending !== 1 ? 's' : ''}`
              : 'All time bookings'}
          </p>
        </StatCard>

        <StatCard
          delay={0.3}
          icon={<FiActivity size={20} />}
          iconColor="bg-yellow-500/10 text-yellow-400"
        >
          <div className="flex justify-between items-start mb-4 w-full">
            <p className="text-gray-400 text-sm">Active vs Completed</p>
          </div>
          <h3
            className="text-2xl font-bold text-white mb-2"
            style={{ animation: 'anSlideUp 0.4s ease-out 0.4s backwards' }}
          >
            {activeCount} / {completedCount}
          </h3>
          <div className="flex items-center gap-4 text-xs text-gray-400">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#43B062]"></span> Active ({activeCount})
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-blue-500"></span> Completed ({completedCount})
            </span>
          </div>
        </StatCard>
      </div>

      {/* ===== MAIN CHARTS AREA ===== */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        {/* Revenue Trends (Area Chart) */}
        <div
          className="bg-[#131313] border border-[#2a2a2a] p-6 rounded-xl lg:col-span-2
                     transition-[border-color] duration-300 hover:border-[#43B062]/20"
          style={{ animation: 'anRevealUp 0.6s cubic-bezier(0.22,1,0.36,1) 0.35s backwards' }}
        >
          <div className="flex items-center gap-2 mb-6">
            <FiBarChart2 className="text-[#43B062]" size={16} />
            <h3 className="text-base font-bold text-white">Revenue Trends</h3>
          </div>
          <div className="h-72 w-full">
            {formattedMonthlyData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={formattedMonthlyData}>
                  <defs>
                    <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#43B062" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#43B062" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" vertical={false} />
                  <XAxis dataKey="monthName" stroke="#666" tick={{ fill: '#666', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis
                    stroke="#666"
                    tick={{ fill: '#666', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(value) => (value >= 1000 ? `${value / 1000}k` : value)}
                  />
                  <Tooltip
                    cursor={{ stroke: '#43B062', strokeOpacity: 0.2 }}
                    contentStyle={{ backgroundColor: '#1e1e1e', borderColor: '#2a2a2a', borderRadius: '8px' }}
                    labelStyle={{ color: '#fff' }}
                    formatter={(value) => [`LKR ${Number(value).toLocaleString()}`, 'Revenue']}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#43B062"
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#colorRev)"
                    dot={{ r: 3, fill: '#43B062', strokeWidth: 0 }}
                    activeDot={{ r: 5, fill: '#43B062', stroke: '#131313', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <ChartEmpty
                icon={<FiTrendingUp size={20} className="text-gray-600 opacity-60" />}
                message="No revenue data yet"
                sub="Approve bookings to see revenue trends here."
              />
            )}
          </div>
        </div>

        {/* Rental Status (Donut) — real Active/Completed counts */}
        <div
          className="bg-[#131313] border border-[#2a2a2a] p-6 rounded-xl
                     transition-[border-color] duration-300 hover:border-[#43B062]/20"
          style={{ animation: 'anRevealUp 0.6s cubic-bezier(0.22,1,0.36,1) 0.45s backwards' }}
        >
          <div className="flex items-center gap-2 mb-2">
            <FiActivity className="text-[#43B062]" size={16} />
            <h3 className="text-base font-bold text-white">Rental Status</h3>
          </div>
          <div className="h-64 w-full relative">
            {donutData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={donutData}
                    cx="50%"
                    cy="50%"
                    innerRadius={70}
                    outerRadius={90}
                    paddingAngle={5}
                    dataKey="value"
                    nameKey="name"
                    stroke="none"
                  >
                    {donutData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.name === 'Active' ? '#43B062' : '#3b82f6'} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ backgroundColor: '#1e1e1e', borderColor: '#2a2a2a', borderRadius: '8px' }}
                    labelStyle={{ color: '#fff' }}
                    formatter={(value, name) => [`${value} rental${value !== 1 ? 's' : ''}`, name]}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <ChartEmpty
                icon={<FiActivity size={20} className="text-gray-600 opacity-60" />}
                message="No bookings yet"
              />
            )}
            {/* Total centered inside the donut hole */}
            {donutData.length > 0 && (
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none mt-[-20px]">
                <span className="text-2xl font-bold text-white">{totalRentals}</span>
                <span className="text-xs text-gray-500">Total</span>
              </div>
            )}
          </div>
          <div className="flex flex-wrap justify-center gap-3 mt-4">
            {activeCount > 0 && (
              <span className="flex items-center gap-1 text-xs text-gray-400">
                <span className="w-2 h-2 rounded-full bg-[#43B062]"></span> Active ({activeCount})
              </span>
            )}
            {completedCount > 0 && (
              <span className="flex items-center gap-1 text-xs text-gray-400">
                <span className="w-2 h-2 rounded-full bg-blue-500"></span> Completed ({completedCount})
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ===== TOP RENTED EQUIPMENT (REAL DATA BARS) ===== */}
      <div
        className="bg-[#131313] border border-[#2a2a2a] p-6 rounded-xl mb-8
                   transition-[border-color] duration-300 hover:border-[#43B062]/20"
        style={{ animation: 'anRevealUp 0.6s cubic-bezier(0.22,1,0.36,1) 0.55s backwards' }}
      >
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <FiMusic className="text-[#43B062]" size={16} /> Top Rented Equipment
          </h3>
          {topRented.length > 0 && (
            <span className="text-xs text-gray-500 bg-[#1a1a1a] border border-[#2a2a2a] px-3 py-1 rounded-full">
              {topRented.length} item{topRented.length !== 1 ? 's' : ''}
            </span>
          )}
        </div>

        {topRented.length > 0 ? (
          <div className="space-y-5">
            {topRented.map((item, index) => {
              // Bar lengths are relative to the highest rental count.
              const maxRentals = topRented[0].rentals || 1;
              return (
                <div key={index} className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                  <div className="sm:w-72 shrink-0">
                    <p className="text-white font-semibold text-sm">{item.name}</p>
                    <p className="text-gray-500 text-xs mt-0.5">
                      LKR {Number(item.rate || 0).toLocaleString()}/day
                    </p>
                  </div>
                  <div className="h-2.5 bg-[#2a2a2a] rounded-full overflow-hidden flex-1">
                    <div
                      className="h-full rounded-full an-bar-fill"
                      style={{
                        width: `${(item.rentals / maxRentals) * 100}%`,
                        background:
                          index === 0
                            ? 'linear-gradient(90deg, #43B062, #4dc76f)'
                            : '#43B062',
                        animationDelay: `${0.15 * index}s`,
                        boxShadow:
                          index === 0 ? '0 0 12px -2px rgba(67,176,98,0.5)' : 'none',
                      }}
                    ></div>
                  </div>
                  <span className="text-white font-bold text-sm sm:w-24 sm:text-right shrink-0 whitespace-nowrap">
                    {item.rentals} Rental{item.rentals !== 1 ? 's' : ''}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-10">
            <ChartEmpty
              icon={<FiMusic size={20} className="text-gray-600 opacity-60" />}
              message="No rental history yet"
              sub="Completed bookings will rank your most popular gear."
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default Analytics;