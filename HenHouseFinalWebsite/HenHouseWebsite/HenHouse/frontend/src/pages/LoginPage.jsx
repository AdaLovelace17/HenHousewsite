import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import './LoginPage.css';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const { t, lang, toggleLang } = useLanguage();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        login(data.data.user, data.data.token);
        navigate('/');
      } else {
        setError(data.error || data.message || t('loginError'));
      }
    } catch (err) {
      setError(t('loginError'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <button className="login-lang-toggle" onClick={toggleLang}>
        {lang === 'ar' ? '🌐 English' : '🌐 العربية'}
      </button>

      <div className="login-container">
        <div className="login-logo">
          <span className="login-logo-icon">🐔</span>
          <h1 className="login-title">{t('appName')}</h1>
          <p className="login-subtitle">{t('appSubtitle')}</p>
        </div>

        <form className="login-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label>{t('email')}</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="admin@henhouse.com"
              required
            />
          </div>

          <div className="form-group">
            <label>{t('password')}</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </div>

          {error && <div className="login-error">{error}</div>}

          <button type="submit" className="login-btn" disabled={loading}>
            {loading ? '...' : t('loginBtn')}
          </button>
        </form>

        <div className="login-demo">
          <p>Admin: admin@henhouse.com / admin123</p>
          <p>Client: client@henhouse.com / client123</p>
        </div>
      </div>
    </div>
  );
}
