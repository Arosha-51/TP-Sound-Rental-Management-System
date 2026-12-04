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
// ✅ DEFAULT import — CheckIn.jsx වගේම
import ToastContext from '../context/ToastContext';

const BASE_URL = 'http://localhost:5000/api';

/* =====================================================================
   AUTH HEADER HELPER — JWT protect කරපු routes වලට Bearer token යවනවා
   ===================================================================== */
const getAuthHeaders = () => {
  const token =
    localStorage.getItem('token') ||
    localStorage.getItem('adminToken') ||
    localStorage.getItem('authToken');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

/* =====================================================================
   LOCAL KEYFRAMES — Analytics page theme
   ✅ SCROLL-SWING RULES (Check-In page එකේම rules):
   1. Charts/Lists ඇතුළේ continuous animations නෑ.
   2. Card hover = border/shadow only (transform නෑ).
   3. Animations HEADER + CARDS entrance + EMPTY states වලට විතරයි.
   ===================================================================== */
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
      /* ⭐ NEW: Icon spin keyframes */
      @keyframes anIconSpinOnce {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }
      /* ✅ SCROLL RULE: bars වලට one-shot grow animation විතරයි */
      .an-bar-fill {
        animation: anBarGrow 0.9s cubic-bezier(0.22, 1, 0.36, 1) both;
      }

      /* =================================================================
         ⭐ BUTTON ICON SPIN RULES
         - Click කරාම  → one-shot 360° spin (an-btn-content.spinning)
         - Loading දී  → continuous spin (an-btn-content.spin-loop)
         - svg වලට inline-block ඕන (transform වැඩ කරන්න)
         ================================================================= */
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

/* =====================================================================
   ⭐ UNIFIED RIPPLE HOOK — Check-In එකේම logic එක
   ===================================================================== */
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

/* =====================================================================
   ⭐ UNIFIED ACTION BUTTON — Check-In එකේ තියෙනමුත් එකම system එක
   Animations: ripple click + shine sweep + active scale press
               + focus ring + ⭐ ICON CLICK SPIN + spinner state
   variants: primary (neon) | ghost (dark) | danger (red)
   sizes: sm | md | lg | xl

   ⭐ NEW PROPS:
   - iconSpinOnLoad: true දීලා external loading state (continuous spin)
   - Click කරන හැම වෙලාවකම ඇතුළේ තියෙන icons one-shot spin වෙනවා
   ===================================================================== */
function ActionButton({
  children, onClick, type = 'button', disabled = false,
  variant = 'primary', size = 'md', fullWidth = false,
  iconSpinOnLoad = false,
  className = '', ...props
}) {
  const { addRipple, rippleLayer } = useRipple();

  // ⭐ Click spin state — හැම click එකකම counter එක වැඩි වෙලා
  //    key එක change වෙන නිසා span එක remount වෙලා animation එක restart වෙනවා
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
    // ⭐ Click කරාම icon එක spin වෙන්න counter එක increment කරනවා
    setSpinCount((c) => c + 1);
    if (onClick) onClick(e);
  };

  // Content wrapper class — spin-loop (external loading) priority එක වැඩියි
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
      {/* ⭐ key={spinCount} → හැම click එකකදීම remount වෙලා spin animation restart වෙනවා */}
      <span key={spinCount} className={contentClass}>
        {children}
      </span>
    </button>
  );
}

/* =====================================================================
   ⭐ SPINNER — full-page loading state වලට විතරක්
   (Buttons ඇතුළේ දැන් icon spin එකම පාවිච්චි වෙනවා)
   ===================================================================== */
function ButtonSpinner({ dark = true, size = 'w-3.5 h-3.5' }) {
  return (
    <span
      className={`${size} border-2 rounded-full animate-spin ${
        dark ? 'border-black/30 border-t-black' : 'border-[#2a2a2a] border-t-[#43B062]'
      }`}
    />
  );
}

/* =====================================================================
   STAT CARD — premium entrance + icon badge
   ===================================================================== */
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

/* =====================================================================
   CHART EMPTY STATE
   ===================================================================== */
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

/* =====================================================================
   MAIN ANALYTICS COMPONENT (Screen #17 — Analytics & Reports)
   ===================================================================== */
const Analytics = () => {
  const [chartData, setChartData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchError, setFetchError] = useState('');

  // ✅ DEFAULT import + safe guard — context නැතුව crash නෑ
  const toastCtx = useContext(ToastContext);
  const showToast = (type, title, message) => {
    if (toastCtx && typeof toastCtx.showToast === 'function') {
      toastCtx.showToast(type, title, message);
    }
  };

  /* ---------- Fetch real chart data (✅ AUTH TOKEN එක්ක) ---------- */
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

  /* ---------- 100% Real Calculations (hardcoded නෑ) ---------- */
  const monthlyRevenue = chartData?.monthlyRevenue || [];
  const statusCounts = chartData?.statusCounts || { Active: 0, Completed: 0, Pending: 0 };

  const totalIncome = monthlyRevenue.reduce((acc, curr) => acc + (Number(curr.revenue) || 0), 0);
  const totalRentals =
    (statusCounts.Active || 0) + (statusCounts.Completed || 0) + (statusCounts.Pending || 0);

  const activeCount = statusCounts.Active || 0;
  const completedCount = statusCounts.Completed || 0;
  const growth = chartData?.growth;
  const topRented = chartData?.topRented || [];

  const donutData = [
    { name: 'Active', value: activeCount },
    { name: 'Completed', value: completedCount },
  ].filter((d) => d.value > 0);

  /* ---------- Premium Loading Screen ---------- */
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

      {/* ============ Cursive Welcome Header (Check-In pattern) ============ */}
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

          {/* ⭐ UNIFIED BUTTON: ghost variant + lg size
              iconSpinOnLoad → refreshing වෙද්දී icon එක continuous spin වෙනවා
              Click කරාමත් icon එක one-shot spin වෙනවා */}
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

      {/* ============ Fetch Error Banner (401 / Network) ============ */}
      {fetchError && (
        <div
          className="bg-[#131313] border border-[#E5604C]/40 text-[#E5604C] text-xs px-4 py-3 rounded-lg mb-6
                     flex items-start gap-2"
          style={{ animation: 'anSlideUp 0.4s ease-out' }}
        >
          <FiAlertTriangle size={14} className="mt-0.5 shrink-0" />
          <span>{fetchError}</span>
          {/* ⭐ Retry button — click කරාම icon spin + retry වෙද්දී continuous spin */}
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

      {/* ============ Top Stat Cards — Real Data Only ============ */}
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

      {/* ============ Main Charts Area ============ */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        {/* ---- Revenue Trends (Area Chart) ---- */}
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

        {/* ---- Rental Status (Donut) — Real Active/Completed counts ---- */}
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

      {/* ============ Top Rented Equipment — Real Data Bars ============ */}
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