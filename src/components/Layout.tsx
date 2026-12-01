import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { getTaiwanDateInfo } from '../utils/taiwanFestivals';
import type { TaiwanDateInfo } from '../utils/taiwanFestivals';
import FloatingCalculator from './FloatingCalculator';
import { useAuth } from '../contexts/AuthContext';

const navAccent = (color: string): CSSProperties =>
  ({ '--nav-crayon-color': color } as CSSProperties);

export default function Layout() {
  const navigate = useNavigate();
  const { hasPermission, logout, currentUser } = useAuth();
  const [dateInfo, setDateInfo] = useState<TaiwanDateInfo | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);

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
        <aside className="sidebar doodle-border">
          {/* Sketchbook Binder Punch Holes */}
          <div className="sidebar-holes" aria-hidden="true">
            {Array.from({ length: 10 }).map((_, idx) => (
              <span key={idx} className="sidebar-hole" />
            ))}
          </div>

          <div className="sidebar-section-label">
            <span>📌 功能目錄</span>
            <span style={{ fontSize: '0.8rem', color: 'var(--crayon-orange)' }}>✎ 手帳</span>
          </div>

          <nav style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {hasPermission('dashboard', 'view') && (
              <NavLink to="/" end style={navAccent('#2f80ed')} className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
                <span className="nav-icon" aria-hidden="true">📊</span>
                <span>儀表板</span>
              </NavLink>
            )}
            {hasPermission('dispatch', 'view') && (
              <NavLink to="/dispatch" style={navAccent('#f58634')} className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
                <span className="nav-icon" aria-hidden="true">📤</span>
                <span>盤點單派送</span>
              </NavLink>
            )}
            {hasPermission('tickets', 'view') && (
              <NavLink to="/tickets" style={navAccent('#e84a5f')} className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
                <span className="nav-icon" aria-hidden="true">📝</span>
                <span>盤點單管理</span>
              </NavLink>
            )}
            {hasPermission('workflowTickets', 'view') && (
              <NavLink to="/workflow-tickets" style={navAccent('#8e54e9')} className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
                <span className="nav-icon" aria-hidden="true">🔄</span>
                <span>盤點單流程</span>
              </NavLink>
            )}
            {hasPermission('tasks', 'view') && (
              <NavLink to="/tasks" style={navAccent('#2ecc71')} className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
                <span className="nav-icon" aria-hidden="true">🎯</span>
                <span>盤點任務</span>
              </NavLink>
            )}
            {hasPermission('tickets', 'view') && (
              <NavLink to="/additional-tickets" style={navAccent('#ff7aa2')} className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
                <span className="nav-icon" aria-hidden="true">➕</span>
                <span>追加盤點</span>
              </NavLink>
            )}
            {hasPermission('workflow', 'view') && (
              <NavLink to="/workflow" style={navAccent('#1aa6a6')} className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
                <span className="nav-icon" aria-hidden="true">🔀</span>
                <span>流程管理</span>
              </NavLink>
            )}
            {hasPermission('materials', 'view') && (
              <NavLink to="/materials" style={navAccent('#f58634')} className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
                <span className="nav-icon" aria-hidden="true">📦</span>
                <span>物料庫存</span>
              </NavLink>
            )}
            {hasPermission('itemDetails', 'view') && (
              <NavLink to="/item-details" style={navAccent('#2f80ed')} className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
                <span className="nav-icon" aria-hidden="true">📑</span>
                <span>盤點項目明細</span>
              </NavLink>
            )}
            {hasPermission('statistics', 'view') && (
              <NavLink to="/statistics" style={navAccent('#e84a5f')} className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
                <span className="nav-icon" aria-hidden="true">📈</span>
                <span>統計作業</span>
              </NavLink>
            )}
            {hasPermission('personnel', 'view') && (
              <NavLink to="/personnel" style={navAccent('#2ecc71')} className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
                <span className="nav-icon" aria-hidden="true">👥</span>
                <span>人員管理</span>
              </NavLink>
            )}
            {hasPermission('system', 'view') && (
              <NavLink to="/system" style={navAccent('#8e54e9')} className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
                <span className="nav-icon" aria-hidden="true">⚙️</span>
                <span>系統管理</span>
              </NavLink>
            )}
          </nav>

          {/* Cute Mini Crayon Box Footer */}
          <div className="crayon-palette-bar" aria-hidden="true">
            <svg width="168" height="32" viewBox="0 0 168 32" fill="none">
              {[
                { x: 6, color: '#e84a5f' },
                { x: 34, color: '#f58634' },
                { x: 62, color: '#ffe066' },
                { x: 90, color: '#2ecc71' },
                { x: 118, color: '#2f80ed' },
                { x: 146, color: '#8e54e9' }
              ].map((c, idx) => (
                <g key={idx} transform={`translate(${c.x}, 0)`}>
                  <polygon points="8,2 14,10 2,10" fill={c.color} stroke="#2c2a29" strokeWidth="1.8" strokeLinejoin="round" />
                  <rect x="2" y="10" width="12" height="19" rx="2" fill={c.color} stroke="#2c2a29" strokeWidth="1.8" />
                  <line x1="2" y1="15" x2="14" y2="15" stroke="#2c2a29" strokeWidth="1.6" />
                  <line x1="2" y1="24" x2="14" y2="24" stroke="#2c2a29" strokeWidth="1.6" />
                </g>
              ))}
            </svg>
            <span style={{ fontSize: '0.78rem', color: '#847b72', fontWeight: 'bold', letterSpacing: '0.08em' }}>
              🖍️ CRAYON TRACKER
            </span>
          </div>
        </aside>

        <main className="main-content doodle-border">
          <Outlet />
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
