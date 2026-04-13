import React, { useState, useEffect, useRef } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useFarm } from '../context/FarmContext';
import ChickenAssistant from './ChickenAssistant';
import './Layout.css';

export default function Layout() {
  const { user, logout } = useAuth();
  const { lang, toggleLang, t } = useLanguage();
  const { sensorData, unreadCount, connected, refresh, refreshing } = useFarm();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [bellShake, setBellShake] = useState(false);
  const prevUnread = useRef(unreadCount);

  // Shake bell when new unread notifications arrive
  useEffect(() => {
    if (unreadCount > prevUnread.current) {
      setBellShake(true);
      setTimeout(() => setBellShake(false), 800);
    }
    prevUnread.current = unreadCount;
  }, [unreadCount]);

  const handleLogout = () => { logout(); navigate('/login'); };

  const navItems = [
    { path: '/',              icon: '🏠', label: t('dashboard'),    exact: true },
    { path: '/climate',       icon: '🌡️', label: t('climate') },
    { path: '/water',         icon: '💧', label: t('water') },
    { path: '/food',          icon: '🌾', label: t('food') },
    { path: '/fire',          icon: '🔥', label: t('fire') },
    { path: '/notifications', icon: '🔔', label: t('notifications') },
    { path: '/settings',      icon: '⚙️', label: t('settings') },
    { path: '/ai',            icon: '📊', label: t('aiAssistant') },
    ...(user?.role === 'admin' ? [{ path: '/admin', icon: '👑', label: t('admin') }] : []),
  ];

  return (
    <div className={`layout ${lang === 'ar' ? 'rtl' : 'ltr'}`}>
      <aside className={`sidebar ${sidebarOpen ? 'open' : 'closed'}`}>
        <div className="sidebar-header">
          <div className="logo">
            <span className="logo-icon">🐔</span>
            {sidebarOpen && <span className="logo-text">{t('appName')}</span>}
          </div>
          <button className="toggle-btn" onClick={() => setSidebarOpen(!sidebarOpen)}>
            {sidebarOpen ? '◀' : '▶'}
          </button>
        </div>

        {sidebarOpen && (
          <div className="user-info">
            <div className={`user-avatar ${user?.role === 'admin' ? 'admin-avatar' : ''}`}>
              {user?.role === 'admin' ? '🛡️' : user?.email?.[0]?.toUpperCase()}
            </div>
            <div>
              <div className="user-email">{user?.email}</div>
              <div className={`user-role ${user?.role}`}>{user?.role}</div>
              {user?.farm_name && <div className="farm-name">{user.farm_name}</div>}
            </div>
          </div>
        )}

        <nav className="sidebar-nav">
          {navItems.map(item => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.exact}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <span className="nav-icon">{item.icon}</span>
              {sidebarOpen && (
                <span className="nav-label">
                  {item.label}
                  {item.path === '/notifications' && unreadCount > 0 && (
                    <span className="badge">{unreadCount > 99 ? '99+' : unreadCount}</span>
                  )}
                </span>
              )}
              {!sidebarOpen && item.path === '/notifications' && unreadCount > 0 && (
                <span className="badge-dot" />
              )}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button className="lang-toggle" onClick={toggleLang} title={t('language')}>
            {lang === 'ar' ? '🌐 EN' : '🌐 ع'}
          </button>
          <button className="logout-btn" onClick={handleLogout} title={t('logout')}>
            🚪 {sidebarOpen && t('logout')}
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="top-bar">
          <div className="top-bar-left">
            <div className={`connection-status ${connected ? 'online' : 'offline'}`}>
              <span className="status-dot"></span>
              {connected ? t('online') : t('offline')}
            </div>
            {user?.farm_name && (
              <span className="header-farm-name">🏠 {user.farm_name}</span>
            )}
          </div>
          <div className="top-bar-right">
            <button
              className={`refresh-btn ${refreshing ? 'spinning' : ''}`}
              onClick={refresh}
              title={lang === 'ar' ? 'تحديث البيانات' : 'Refresh data'}
              disabled={refreshing}
            >
              🔄
            </button>
            <button className="lang-toggle-top" onClick={toggleLang}>
              {lang === 'ar' ? '🌐 English' : '🌐 العربية'}
            </button>
            {sensorData.timestamp && (
              <span className="last-update">
                {t('lastUpdate')}: {new Date(sensorData.timestamp).toLocaleTimeString(
                  lang === 'ar' ? 'ar-SA' : 'en-US'
                )}
              </span>
            )}
            {/* Bell button with badge in top bar */}
            <button
              className={`bell-btn ${bellShake ? 'shake' : ''}`}
              onClick={() => navigate('/notifications')}
              title={lang === 'ar' ? 'الإشعارات' : 'Notifications'}
            >
              🔔
              {unreadCount > 0 && (
                <span className="bell-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>
              )}
            </button>
          </div>
        </header>

        <div className="page-content">
          <Outlet />
        </div>
      </main>

      {/* Floating chicken assistant — appears on all pages */}
      <ChickenAssistant />
    </div>
  );
}
