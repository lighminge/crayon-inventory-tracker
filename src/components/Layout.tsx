import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useEffect, useState, useRef, useCallback } from 'react';
import type { CSSProperties } from 'react';
import { getTaiwanDateInfo } from '../utils/taiwanFestivals';
import type { TaiwanDateInfo } from '../utils/taiwanFestivals';
import FloatingCalculator from './FloatingCalculator';
import ThreeCrayonSidebar from './ThreeCrayonSidebar';
import ThreeSketchbookPageTurn from './ThreeSketchbookPageTurn';
import { useAuth } from '../contexts/AuthContext';
import type { ModulePermissions } from '../types';

const THREE_BG_STORAGE_KEY = 'crayon_3d_enabled_v1';

function getInitial3DEnabled(): boolean {
  try {
    const saved = localStorage.getItem(THREE_BG_STORAGE_KEY);
    if (saved === 'true') return true;
    if (saved === 'false') return false;
  } catch {
    // ignore storage errors
  }
  if (typeof window !== 'undefined' && window.matchMedia) {
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  return true;
}

interface NavCrayonItem {
  to: string;
  end?: boolean;
  permission: keyof ModulePermissions;
  icon: string;
  label: string;
  bodyColor: string;
  wrapperColor: string;
  tipShade: string;
}

const NAV_CRAYONS: NavCrayonItem[] = [
  { to: '/', end: true, permission: 'dashboard', icon: '📊', label: '儀表板', bodyColor: '#e84a5f', wrapperColor: '#ffe0e5', tipShade: '#c63247' },
  { to: '/dispatch', permission: 'dispatch', icon: '📤', label: '盤點單派送', bodyColor: '#f58634', wrapperColor: '#ffead6', tipShade: '#d46819' },
  { to: '/tickets', permission: 'tickets', icon: '📝', label: '盤點單管理', bodyColor: '#f0bd24', wrapperColor: '#fff6cc', tipShade: '#cc9b0e' },
  { to: '/workflow-tickets', permission: 'workflowTickets', icon: '🔄', label: '盤點單流程', bodyColor: '#67b831', wrapperColor: '#e3f7d4', tipShade: '#4d961d' },
  { to: '/tasks', permission: 'tasks', icon: '🎯', label: '盤點任務', bodyColor: '#1ea87a', wrapperColor: '#d3f5e9', tipShade: '#13825d' },
  { to: '/additional-tickets', permission: 'tickets', icon: '➕', label: '追加盤點', bodyColor: '#199cb0', wrapperColor: '#d2f2f7', tipShade: '#0f7a8b' },
  { to: '/workflow', permission: 'workflow', icon: '🔀', label: '流程管理', bodyColor: '#2f80ed', wrapperColor: '#dbeaff', tipShade: '#1d62c4' },
  { to: '/materials', permission: 'materials', icon: '📦', label: '物料庫存', bodyColor: '#5661d6', wrapperColor: '#e1e4ff', tipShade: '#3c46b5' },
  { to: '/item-details', permission: 'itemDetails', icon: '📑', label: '盤點項目明細', bodyColor: '#8e54e9', wrapperColor: '#ede0ff', tipShade: '#6e35c9' },
  { to: '/statistics', permission: 'statistics', icon: '📈', label: '統計作業', bodyColor: '#d946a8', wrapperColor: '#fce0f3', tipShade: '#b52a87' },
  { to: '/personnel', permission: 'personnel', icon: '👥', label: '人員管理', bodyColor: '#ff6f61', wrapperColor: '#ffe2df', tipShade: '#dc4f42' },
  { to: '/system', permission: 'system', icon: '⚙️', label: '系統管理', bodyColor: '#9c6644', wrapperColor: '#f2e3d9', tipShade: '#7a4b2e' }
];

export default function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { hasPermission, logout, currentUser } = useAuth();
  const [dateInfo, setDateInfo] = useState<TaiwanDateInfo | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [threeEnabled, setThreeEnabled] = useState<boolean>(getInitial3DEnabled);
  const [hoveredCrayonIdx, setHoveredCrayonIdx] = useState<number | null>(null);
  const [sidebar3DReady, setSidebar3DReady] = useState(false);
  const trayRef = useRef<HTMLElement | null>(null);
  const crayonItemRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const handleSidebar3DReady = useCallback((ready: boolean) => setSidebar3DReady(ready), []);

  const toggleThreeBackground = () => {
    setThreeEnabled(prev => {
      const next = !prev;
      try {
        localStorage.setItem(THREE_BG_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    const info = getTaiwanDateInfo(new Date());
    setDateInfo(info);
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
      setShowScrollTop(scrollY > window.innerHeight);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const visibleCrayons = NAV_CRAYONS.filter(item => hasPermission(item.permission, 'view'));
  const activeCrayonIndex = visibleCrayons.findIndex(item =>
    item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
  );
  const activeCrayon =
    NAV_CRAYONS.find(item => (item.end ? location.pathname === item.to : location.pathname.startsWith(item.to))) ||
    NAV_CRAYONS[0];

  return (
    <div className="app-container">
      <header className="crayon-header">
        {/* Decorative Washi Tape Strips */}
        <span
          className="crayon-tape"
          aria-hidden="true"
          style={{ top: '-11px', left: '28px', transform: 'rotate(-5deg)' }}
        />
        <span
          className="crayon-tape pink"
          aria-hidden="true"
          style={{ top: '-10px', right: '34px', transform: 'rotate(4deg)' }}
        />

        {/* Brand Title + Hand-Drawn Crayon Scribble Underline */}
        <div className="crayon-brand-wrap">
          <h1 className="crayon-brand-title">
            <svg
              width="38"
              height="38"
              viewBox="0 0 48 48"
              fill="none"
              aria-hidden="true"
              style={{ flexShrink: 0, transform: 'rotate(-8deg)' }}
            >
              <path
                d="M11 33L33 11L39 17L17 39L9 41L11 33Z"
                fill="#ffe066"
                stroke="#2c2a29"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <path
                d="M28 16L34 22"
                stroke="#e84a5f"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
              <path
                d="M16 28L22 34"
                stroke="#2f80ed"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
              <path
                d="M9 41L13 37"
                stroke="#2c2a29"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <circle cx="40" cy="8" r="2.5" fill="#e84a5f" />
              <circle cx="44" cy="14" r="2" fill="#2ecc71" />
            </svg>
            <span>塗鴉風盤點派發管理系統</span>
          </h1>
          {/* Hand-drawn wavy rainbow crayon underline */}
          <svg
            width="280"
            height="12"
            viewBox="0 0 280 12"
            fill="none"
            aria-hidden="true"
            style={{ maxWidth: '100%', marginTop: '-2px' }}
          >
            <path
              d="M4 7C36 2 62 11 96 6C130 1 160 11 196 6C228 2 254 9 276 5"
              stroke="#f58634"
              strokeWidth="4"
              strokeLinecap="round"
              opacity="0.85"
            />
            <path
              d="M12 9C48 5 82 12 120 7C158 3 190 11 232 7C250 5 264 8 272 6"
              stroke="#2f80ed"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeDasharray="6 6"
              opacity="0.7"
            />
          </svg>
          <span className="crayon-brand-subtitle">
            Crayon Sketchbook · 倉儲盤點與派發作業手帳
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '18px', marginLeft: 'auto', flexWrap: 'wrap' }}>
          {currentUser && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div className="crayon-sticky-user">
                  👋 登入人員：{currentUser.name} ({currentUser.username})
                </div>
                {localStorage.getItem('currentLoginTime') && (
                  <div className="crayon-sticky-time">
                    🕒 登入時間：{new Date(parseInt(localStorage.getItem('currentLoginTime')!)).toLocaleString('zh-TW')}
                  </div>
                )}
              </div>
              <button
                type="button"
                className={`crayon-3d-toggle ${threeEnabled ? 'is-on' : 'is-off'}`}
                onClick={toggleThreeBackground}
                title={threeEnabled ? '關閉 3D 蠟筆盒與畫紙效果' : '開啟 3D 蠟筆盒與畫紙效果'}
              >
                {threeEnabled ? '✨ 3D動畫：開' : '⏸️ 3D動畫：關'}
              </button>
              <button
                className="doodle-button danger"
                style={{ padding: '8px 20px', fontSize: '1.08rem', fontWeight: 'bold' }}
                onClick={() => {
                  logout();
                  navigate('/login');
                }}
              >
                🚪 登出
              </button>
            </div>
          )}

          {dateInfo && (
            <div
              onClick={() => navigate('/calendar')}
              className="crayon-desk-calendar"
              title="點擊查看行事曆管理"
            >
              {/* Calendar Header / Binder */}
              <div
                style={{
                  backgroundColor: 'var(--crayon-red)',
                  backgroundImage:
                    'repeating-linear-gradient(-35deg, rgba(255,255,255,0.14) 0px, rgba(255,255,255,0.14) 4px, transparent 4px, transparent 9px)',
                  color: 'white',
                  width: '100%',
                  textAlign: 'center',
                  padding: '6px 0 4px',
                  fontWeight: 'bold',
                  fontSize: '0.96rem',
                  borderBottom: '2px dashed var(--crayon-dark)'
                }}
              >
                {dateInfo.dateStr.split('-')[0]} 年 {dateInfo.dateStr.split('-')[1]} 月
              </div>

              {/* Binder Rings (Decorative) */}
              <div style={{ position: 'absolute', top: '3px', left: '18px', width: '8px', height: '14px', backgroundColor: '#fffdf7', border: '1.5px solid var(--crayon-dark)', borderRadius: '4px' }} />
              <div style={{ position: 'absolute', top: '3px', right: '18px', width: '8px', height: '14px', backgroundColor: '#fffdf7', border: '1.5px solid var(--crayon-dark)', borderRadius: '4px' }} />

              {/* Large Day Number */}
              <div
                style={{
                  fontSize: '3.1rem',
                  fontWeight: 'bold',
                  color: 'var(--crayon-dark)',
                  margin: '4px 0 2px',
                  fontFamily: 'var(--font-doodle-en)',
                  lineHeight: '1',
                  textShadow: '2px 2px 0px rgba(255, 224, 102, 0.8)'
                }}
              >
                {dateInfo.dateStr.split('-')[2]}
              </div>

              {/* Weekday */}
              <div style={{ fontSize: '0.92rem', fontWeight: 'bold', marginBottom: '6px', color: '#595552' }}>
                {dateInfo.weekStr}
              </div>

              {/* Festivals */}
              {dateInfo.festivals.length > 0 && (
                <div
                  style={{
                    width: '100%',
                    backgroundColor: 'var(--crayon-yellow)',
                    color: '#b71c1c',
                    fontWeight: 'bold',
                    fontSize: '0.84rem',
                    textAlign: 'center',
                    padding: '3px 4px',
                    borderTop: '1.5px dashed var(--crayon-dark)'
                  }}
                >
                  ✨ {dateInfo.festivals.join('、')}
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      <div className="layout">
        {/* 左方蠟筆盒功能列 */}
        <aside
          className={`sidebar crayon-box${sidebar3DReady ? ' has-3d-sidebar' : ''}`}
          aria-label="功能蠟筆盒"
        >
          {/* 3D 紙盒左側厚度書背與底部立體紙盒底座 */}
          <span className="crayon-box-3d-spine" aria-hidden="true" />
          <span className="crayon-box-3d-base" aria-hidden="true" />

          {/* 蠟筆盒頂部經典盒蓋（3D 模式下呈現掀蓋折線與指孔缺口） */}
          <div className="crayon-box-lid">
            <span className="crayon-box-lid-flap" aria-hidden="true" />
            <span className="crayon-box-thumb-notch" aria-hidden="true" />
            <div className="crayon-box-brand-stamp" aria-hidden="true">
              WAX CRAYONS · 盒裝
            </div>
            <div className="crayon-box-badge">
              <span>🖍️ {visibleCrayons.length}色 蠟筆盒</span>
            </div>
            <div className="crayon-box-wave" aria-hidden="true" />
          </div>

          {/* 蠟筆盒內槽與每支不同顏色蠟筆（搭配 Three.js 3D 彈簧抽出與滾動動畫） */}
          <nav
            ref={trayRef}
            className="crayon-box-tray"
            onMouseLeave={() => setHoveredCrayonIdx(null)}
          >
            {/* 3D 蠟筆盒左側紙盒擋片（讓蠟筆尾端像真正插在蠟筆盒內） */}
            <span className="crayon-box-front-collar" aria-hidden="true" />
            <ThreeCrayonSidebar
              items={visibleCrayons}
              activeIndex={activeCrayonIndex}
              hoveredIndex={hoveredCrayonIdx}
              enabled={threeEnabled}
              trayRef={trayRef}
              itemRefs={crayonItemRefs}
              onReadyChange={handleSidebar3DReady}
            />
            {visibleCrayons.map((item, idx) => (
              <NavLink
                key={item.to}
                ref={el => {
                  crayonItemRefs.current[idx] = el;
                }}
                to={item.to}
                end={item.end}
                onMouseEnter={() => setHoveredCrayonIdx(idx)}
                onFocus={() => setHoveredCrayonIdx(idx)}
                onBlur={() => setHoveredCrayonIdx(prev => (prev === idx ? null : prev))}
                style={
                  {
                    '--crayon-body': item.bodyColor,
                    '--crayon-wrapper': item.wrapperColor,
                    '--crayon-tip-shade': item.tipShade
                  } as CSSProperties
                }
                className={({ isActive }) => (isActive ? 'crayon-stick active' : 'crayon-stick')}
              >
                {/* 蠟筆左端蠟質尾帽 */}
                <span className="crayon-tail" aria-hidden="true" />
                {/* 蠟筆中段紙套（含雙黑條紋與功能文字） */}
                <span className="crayon-sleeve">
                  <span className="crayon-band left" aria-hidden="true" />
                  <span className="crayon-label-content">
                    <span className="nav-icon" aria-hidden="true">{item.icon}</span>
                    <span className="crayon-label-text">{item.label}</span>
                  </span>
                  <span className="crayon-band right" aria-hidden="true" />
                </span>
                {/* 蠟筆右端尖頭筆尖 */}
                <svg
                  className="crayon-tip-svg"
                  width="32"
                  height="46"
                  viewBox="0 0 32 46"
                  fill="none"
                  aria-hidden="true"
                >
                  {/* 筆頸 */}
                  <path
                    d="M0 2 H8 L29 17.5 C31 19 31 27 29 28.5 L8 44 H0 Z"
                    fill={item.bodyColor}
                  />
                  {/* 下半部立體陰影 */}
                  <path
                    d="M0 26 H9 L29 23.5 C31 25 30.5 27.5 29 28.5 L8 44 H0 Z"
                    fill={item.tipShade}
                    opacity="0.55"
                  />
                  {/* 上緣蠟質反光筆觸 */}
                  <path
                    d="M2 8 H9 L24 18"
                    stroke="rgba(255,255,255,0.58)"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                  {/* 外框炭筆描邊 */}
                  <path
                    d="M0 2 H8 L29 17.5 C31 19 31 27 29 28.5 L8 44 H0"
                    stroke="#2c2a29"
                    strokeWidth="2.6"
                    strokeLinejoin="round"
                  />
                  <line x1="8" y1="2" x2="8" y2="44" stroke="#2c2a29" strokeWidth="2" />
                </svg>
              </NavLink>
            ))}
          </nav>

          {/* 蠟筆盒底緣標牌 */}
          <div className="crayon-box-footer" aria-hidden="true">
            <span className="crayon-box-footer-tag">
              {sidebar3DReady ? '✨ 點選抽出 3D 蠟筆開畫！' : '✨ 點選抽出蠟筆開畫！'}
            </span>
          </div>
        </aside>

        {/* 右方素描畫紙主內容區 */}
        <main
          className={`main-content sketchbook-paper${threeEnabled ? ' has-3d-paper' : ''}`}
          style={{ '--active-crayon-color': activeCrayon.bodyColor } as CSSProperties}
        >
          {/* 3D 立體畫紙簿厚紙疊緣與靜態微翹紙角（無持續動畫） */}
          <span className="sketchbook-3d-page-stack-right" aria-hidden="true" />
          <span className="sketchbook-3d-page-stack-bottom" aria-hidden="true" />
          <span className="sketchbook-3d-corner-curl" aria-hidden="true" />

          {/* 切換功能時觸發的 Three.js 3D 翻頁動畫層（靜止時自動卸載、零背景動畫） */}
          <ThreeSketchbookPageTurn
            routeKey={location.pathname}
            enabled={threeEnabled}
            accentColor={activeCrayon.bodyColor}
          />

          {/* 畫紙左側活頁線圈與打孔 */}
          <div className="paper-spiral-binding" aria-hidden="true">
            {Array.from({ length: 14 }).map((_, idx) => (
              <span key={idx} className="paper-spiral-ring">
                <span className="paper-spiral-wire" />
                <span className="paper-spiral-hole" />
              </span>
            ))}
          </div>

          {/* 畫紙頂部紙膠帶與當前抽出蠟筆手繪波浪線 */}
          <span
            className="crayon-tape blue"
            aria-hidden="true"
            style={{ top: '-11px', left: '44px', transform: 'rotate(-4deg)', width: '88px' }}
          />
          <span
            className="crayon-tape green"
            aria-hidden="true"
            style={{ top: '-10px', right: '40px', transform: 'rotate(5deg)', width: '82px' }}
          />

          <div className="sketchbook-crayon-stroke-bar" aria-hidden="true">
            <svg width="100%" height="14" viewBox="0 0 800 14" preserveAspectRatio="none" fill="none">
              <path
                d="M4 8 C 55 2, 110 13, 175 7 C 240 1, 305 13, 380 7 C 455 2, 520 12, 595 6 C 670 1, 735 12, 796 6"
                stroke={activeCrayon.bodyColor}
                strokeWidth="5.5"
                strokeLinecap="round"
                opacity="0.72"
              />
              <path
                d="M12 10 C 70 5, 130 12, 200 8 C 270 4, 340 12, 420 8 C 500 4, 570 12, 650 7 C 710 4, 755 10, 790 8"
                stroke={activeCrayon.bodyColor}
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeDasharray="10 7"
                opacity="0.45"
              />
            </svg>
          </div>

          <div className="sketchbook-page-inner">
            <div key={location.pathname} className="sketchbook-page-transition">
              <Outlet />
            </div>
          </div>
        </main>
      </div>

      <FloatingCalculator />

      {showScrollTop && (
        <button
          type="button"
          title="回到頂部"
          aria-label="回到頂部"
          className="crayon-scroll-top"
          onClick={() => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
            document.documentElement.scrollTo({ top: 0, behavior: 'smooth' });
            document.body.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 19V5" />
            <path d="M5 12l7-7 7 7" />
          </svg>
        </button>
      )}
    </div>
  );
}
