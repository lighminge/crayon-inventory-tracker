import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { getSystemUsers, addSystemUser, updateSystemUser } from '../services/api';
import { hashPassword, verifyPassword } from '../utils/security';
import ThreeCrayonBackdrop from '../components/ThreeCrayonBackdrop';
import { triggerCrayonCelebration } from '../components/ThreeCelebrationBurst';
import type { SystemUser } from '../types';

const LOCKOUT_STORAGE_KEY = 'crayon_login_lockout_v1';
const THREE_BG_STORAGE_KEY = 'crayon_3d_enabled_v1';
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 60 * 1000; // 60 秒鎖定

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

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutUntil, setLockoutUntil] = useState<number>(0);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [login3dEnabled, setLogin3dEnabled] = useState<boolean>(getInitial3DEnabled);
  const { login, currentUser } = useAuth();
  const navigate = useNavigate();

  const toggleLogin3D = () => {
    setLogin3dEnabled(prev => {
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
    if (currentUser) {
      navigate('/');
    }
  }, [currentUser, navigate]);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(LOCKOUT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.lockoutUntil && parsed.lockoutUntil > Date.now()) {
          setLockoutUntil(parsed.lockoutUntil);
          setFailedAttempts(parsed.failedAttempts || MAX_FAILED_ATTEMPTS);
        } else if (parsed.failedAttempts) {
          setFailedAttempts(parsed.failedAttempts);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (lockoutUntil <= Date.now()) {
      setRemainingSeconds(0);
      return;
    }
    const updateTimer = () => {
      const diff = Math.ceil((lockoutUntil - Date.now()) / 1000);
      if (diff <= 0) {
        setRemainingSeconds(0);
        setLockoutUntil(0);
        setFailedAttempts(0);
        sessionStorage.removeItem(LOCKOUT_STORAGE_KEY);
      } else {
        setRemainingSeconds(diff);
      }
    };
    updateTimer();
    const timer = setInterval(updateTimer, 500);
    return () => clearInterval(timer);
  }, [lockoutUntil]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (lockoutUntil > Date.now()) {
      const sec = Math.ceil((lockoutUntil - Date.now()) / 1000);
      setError(`登入失敗次數過多，請等待 ${sec} 秒後再試`);
      return;
    }

    setLoading(true);

    try {
      const users = await getSystemUsers();

      // Seed default admin with hashed password if no users exist
      if (users.length === 0) {
        const hashedAdminPassword = await hashPassword('admin', 'admin');
        const defaultAdmin: Omit<SystemUser, 'id'> = {
          username: 'admin',
          password: hashedAdminPassword,
          name: '系統管理員',
          permissions: {
            dashboard: 'edit',
            dispatch: 'edit',
            tickets: 'edit',
            workflowTickets: 'edit',
            tasks: 'edit',
            workflow: 'edit',
            materials: 'edit',
            itemDetails: 'edit',
            personnel: 'edit',
            statistics: 'edit',
            system: 'edit',
            calendar: 'edit'
          }
        };
        const newUser = await addSystemUser(defaultAdmin);
        users.push(newUser);
      }

      const trimmedUsername = username.trim();
      const candidate = users.find(u => u.username === trimmedUsername);

      let isAuthenticated = false;
      let shouldUpgradeHash = false;

      if (candidate) {
        const check = await verifyPassword(password, candidate.password, candidate.username);
        isAuthenticated = check.valid;
        shouldUpgradeHash = check.needsUpgrade;
      }

      if (candidate && isAuthenticated) {
        // 若資料庫仍為舊版明文密碼，登入成功時自動升級為 SHA-256 雜湊儲存
        if (shouldUpgradeHash) {
          try {
            const upgradedHash = await hashPassword(password, candidate.username);
            await updateSystemUser(candidate.id, { password: upgradedHash });
          } catch (upgradeErr) {
            console.warn('Password hash upgrade warning:', upgradeErr);
          }
        }

        sessionStorage.removeItem(LOCKOUT_STORAGE_KEY);
        setFailedAttempts(0);
        setLockoutUntil(0);

        const { password: _removed, ...safeUser } = candidate;
        await login(safeUser as SystemUser);
        triggerCrayonCelebration('normal');
        navigate('/');
      } else {
        const nextFailed = failedAttempts + 1;
        setFailedAttempts(nextFailed);
        if (nextFailed >= MAX_FAILED_ATTEMPTS) {
          const until = Date.now() + LOCKOUT_DURATION_MS;
          setLockoutUntil(until);
          sessionStorage.setItem(
            LOCKOUT_STORAGE_KEY,
            JSON.stringify({ failedAttempts: nextFailed, lockoutUntil: until })
          );
          setError(`連續登入錯誤達 ${MAX_FAILED_ATTEMPTS} 次，帳號已暫時鎖定 60 秒`);
        } else {
          sessionStorage.setItem(
            LOCKOUT_STORAGE_KEY,
            JSON.stringify({ failedAttempts: nextFailed, lockoutUntil: 0 })
          );
          setError(`帳號或密碼錯誤（剩餘嘗試次數：${MAX_FAILED_ATTEMPTS - nextFailed} 次）`);
        }
      }
    } catch (err) {
      console.error(err);
      setError('登入系統發生錯誤，請稍後再試');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="crayon-login-stage">
      {/* Three.js 3D 蠟筆與星星互動舞台背景 */}
      <ThreeCrayonBackdrop mode="login" enabled={login3dEnabled} accentColor="#f58634" />

      {/* 右上角 3D 動畫開關按鈕 */}
      <button
        type="button"
        className={`crayon-3d-toggle crayon-3d-toggle-floating ${login3dEnabled ? 'is-on' : 'is-off'}`}
        onClick={toggleLogin3D}
        title={login3dEnabled ? '暫停 3D 蠟筆背景動畫' : '開啟 3D 蠟筆背景動畫'}
      >
        {login3dEnabled ? '✨ 3D動畫：開' : '⏸️ 3D動畫：關'}
      </button>

      {/* Decorative Hand-Drawn Background Doodles */}
      <svg
        aria-hidden="true"
        width="130"
        height="130"
        viewBox="0 0 130 130"
        fill="none"
        style={{ position: 'fixed', top: '48px', left: '40px', opacity: 0.35, pointerEvents: 'none' }}
      >
        <path
          d="M65 14L75 44L107 44L81 62L91 92L65 74L39 92L49 62L23 44L55 44L65 14Z"
          fill="#ffe066"
          stroke="#2c2a29"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <circle cx="106" cy="24" r="6" fill="#ff7aa2" stroke="#2c2a29" strokeWidth="2" />
      </svg>

      <svg
        aria-hidden="true"
        width="150"
        height="110"
        viewBox="0 0 150 110"
        fill="none"
        style={{ position: 'fixed', bottom: '36px', right: '42px', opacity: 0.35, pointerEvents: 'none' }}
      >
        <path
          d="M20 75C20 58 34 48 48 50C54 32 76 24 94 34C108 32 126 42 128 58C138 62 140 78 128 84H32C24 84 20 80 20 75Z"
          fill="#d6ecff"
          stroke="#2c2a29"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path d="M18 96C46 89 82 103 132 94" stroke="#f58634" strokeWidth="4" strokeLinecap="round" />
      </svg>

      <form onSubmit={handleLogin} className="doodle-border crayon-login-card">
        {/* Top Washi Tape Holding Login Card */}
        <span
          className="crayon-tape"
          aria-hidden="true"
          style={{ top: '-12px', left: '50%', transform: 'translateX(-50%) rotate(-2deg)', width: '112px' }}
        />

        {/* Hand-Drawn Crayon Box Emblem */}
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '10px' }}>
          <svg width="88" height="62" viewBox="0 0 88 62" fill="none" aria-hidden="true">
            {[
              { x: 10, y: 12, rot: -10, color: '#e84a5f' },
              { x: 26, y: 6, rot: -3, color: '#ffe066' },
              { x: 43, y: 4, rot: 2, color: '#2ecc71' },
              { x: 60, y: 10, rot: 9, color: '#2f80ed' }
            ].map((c, idx) => (
              <g key={idx} transform={`translate(${c.x}, ${c.y}) rotate(${c.rot})`}>
                <polygon points="7,0 13,10 1,10" fill={c.color} stroke="#2c2a29" strokeWidth="2.2" strokeLinejoin="round" />
                <rect x="1" y="10" width="12" height="32" rx="2" fill={c.color} stroke="#2c2a29" strokeWidth="2.2" />
                <line x1="1" y1="17" x2="13" y2="17" stroke="#2c2a29" strokeWidth="2" />
                <line x1="1" y1="32" x2="13" y2="32" stroke="#2c2a29" strokeWidth="2" />
              </g>
            ))}
            <rect x="8" y="34" width="72" height="24" rx="5" fill="#fff7e0" stroke="#2c2a29" strokeWidth="2.6" />
            <text x="44" y="50" textAnchor="middle" fill="#2c2a29" fontSize="11" fontWeight="bold">
              CRAYON
            </text>
          </svg>
        </div>

        <div
          style={{
            display: 'inline-block',
            backgroundColor: 'var(--crayon-yellow)',
            border: '2px dashed var(--crayon-dark)',
            borderRadius: '18px',
            padding: '2px 14px',
            fontSize: '0.92rem',
            fontWeight: 'bold',
            marginBottom: '8px',
            transform: 'rotate(-1deg)'
          }}
        >
          🖍️ 塗鴉風盤點派發管理系統
        </div>

        <h2 style={{ color: 'var(--crayon-dark)', marginTop: '4px', marginBottom: '6px', fontSize: '1.9rem' }}>
          🔐 系統登入
        </h2>
        <p style={{ color: '#6b635b', marginBottom: '22px', fontSize: '1rem' }}>
          歡迎回來！請輸入您的帳號與密碼開始盤點手帳
        </p>

        {error && (
          <div
            style={{
              backgroundColor: '#ffebee',
              color: '#c62828',
              padding: '10px 14px',
              borderRadius: '10px',
              border: '2px dashed var(--crayon-red)',
              marginBottom: '20px',
              fontWeight: 'bold'
            }}
          >
            ⚠️ {error}
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', textAlign: 'left' }}>
          <div>
            <label htmlFor="login-username" style={{ display: 'block', fontWeight: 'bold', marginBottom: '5px', fontSize: '0.98rem' }}>
              👤 登入帳號
            </label>
            <input
              id="login-username"
              className="doodle-input"
              type="text"
              placeholder="請輸入帳號"
              autoComplete="username"
              value={username}
              onChange={e => setUsername(e.target.value)}
              disabled={remainingSeconds > 0}
              required
            />
          </div>
          <div>
            <label htmlFor="login-password" style={{ display: 'block', fontWeight: 'bold', marginBottom: '5px', fontSize: '0.98rem' }}>
              🔑 登入密碼
            </label>
            <input
              id="login-password"
              className="doodle-input"
              type="password"
              placeholder="請輸入密碼"
              autoComplete="current-password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              disabled={remainingSeconds > 0}
              required
            />
          </div>
          <button
            type="submit"
            className="doodle-button"
            style={{ width: '100%', marginTop: '8px', padding: '11px 16px', fontSize: '1.2rem' }}
            disabled={loading || remainingSeconds > 0}
          >
            {remainingSeconds > 0
              ? `⏳ 請稍候 (${remainingSeconds}s)`
              : loading
              ? '🎨 登入中...'
              : '🚀 進入系統'}
          </button>
        </div>
      </form>
    </div>
  );
}
