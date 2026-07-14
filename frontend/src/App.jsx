import React, { useState, useEffect, useRef } from 'react';
import { 
  Home, 
  User as UserIcon, 
  Plus, 
  Search, 
  MessageSquare, 
  LogOut, 
  Trash2, 
  Check, 
  X, 
  Lock, 
  Mail, 
  MapPin, 
  DollarSign, 
  Calendar, 
  Shield, 
  Activity, 
  Sparkles, 
  Info,
  CheckCircle,
  AlertTriangle,
  Upload,
  UserCheck
} from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3001/api';
const WS_BASE = import.meta.env.VITE_WS_BASE || 'ws://localhost:3001';

export default function App() {
  // Global States
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [currentUser, setCurrentUser] = useState(null);
  const [activePage, setActivePage] = useState('login'); // login, register, dashboard, chats, admin
  const [notification, setNotification] = useState(null); // { message, type: 'success'|'error' }
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showAddRoomModal, setShowAddRoomModal] = useState(false);

  // Authentication validation
  useEffect(() => {
    if (token) {
      localStorage.setItem('token', token);
      fetchCurrentUser();
    } else {
      localStorage.removeItem('token');
      setCurrentUser(null);
      setActivePage('login');
    }
  }, [token]);

  // Toast Notification auto-dismiss
  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  const showToast = (message, type = 'success') => {
    setNotification({ message, type });
  };

  const fetchCurrentUser = async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/me`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setCurrentUser(data.user);
        if (activePage === 'login' || activePage === 'register') {
          if (data.user.role === 'ADMIN') {
            setActivePage('admin');
          } else {
            setActivePage('dashboard');
          }
        }
      } else {
        setToken('');
      }
    } catch (err) {
      console.error(err);
      showToast('Backend connection error', 'error');
    }
  };

  const handleLogout = () => {
    setToken('');
    setCurrentUser(null);
    setActivePage('login');
    showToast('Logged out successfully');
  };

  // Rendering Helper for active screen
  const renderPage = () => {
    if (!token) {
      if (activePage === 'register') {
        return <Register setToken={setToken} setActivePage={setActivePage} showToast={showToast} />;
      }
      return <Login setToken={setToken} setActivePage={setActivePage} showToast={showToast} />;
    }

    switch (activePage) {
      case 'dashboard':
        if (currentUser?.role === 'TENANT') {
          return (
            <TenantDashboard 
              token={token} 
              currentUser={currentUser} 
              fetchCurrentUser={fetchCurrentUser}
              showToast={showToast}
              setActivePage={setActivePage}
              setShowProfileModal={setShowProfileModal}
            />
          );
        } else if (currentUser?.role === 'OWNER') {
          return (
            <OwnerDashboard 
              token={token} 
              currentUser={currentUser} 
              showToast={showToast} 
              setActivePage={setActivePage}
              showAddRoomModal={showAddRoomModal}
              setShowAddRoomModal={setShowAddRoomModal}
            />
          );
        }
        return null;
      case 'chats':
        return <ChatsPage token={token} currentUser={currentUser} showToast={showToast} />;
      case 'admin':
        return <AdminDashboard token={token} currentUser={currentUser} showToast={showToast} />;
      default:
        return <Login setToken={setToken} setActivePage={setActivePage} showToast={showToast} />;
    }
  };

  return (
    <div className="app-container">
      {/* Top Navigation */}
      <nav className="navbar">
        <div className="nav-brand">
          <Home size={24} />
          <span>NestMatch</span>
        </div>
        
        {currentUser && (
          <ul className="nav-links">
            {currentUser.role !== 'ADMIN' && (
              <li>
                <button 
                  onClick={() => setActivePage('dashboard')} 
                  className={`btn btn-secondary btn-sm ${activePage === 'dashboard' ? 'primary-gradient' : ''}`}
                  style={activePage === 'dashboard' ? {background: 'var(--primary-gradient)', color: 'white', border: 'none'} : {}}
                >
                  Dashboard
                </button>
              </li>
            )}
            {currentUser.role !== 'ADMIN' && (
              <li>
                <button 
                  onClick={() => setActivePage('chats')} 
                  className={`btn btn-secondary btn-sm ${activePage === 'chats' ? 'primary-gradient' : ''}`}
                  style={activePage === 'chats' ? {background: 'var(--primary-gradient)', color: 'white', border: 'none'} : {}}
                >
                  <MessageSquare size={16} /> Chats
                </button>
              </li>
            )}
            {currentUser.role === 'TENANT' && (
              <li>
                <button onClick={() => setShowProfileModal(true)} className="btn btn-secondary btn-sm">
                  <UserIcon size={16} /> Profile
                </button>
              </li>
            )}
            {currentUser.role === 'OWNER' && (
              <li>
                <button onClick={() => setShowAddRoomModal(true)} className="btn btn-primary btn-sm">
                  <Plus size={16} /> List Room
                </button>
              </li>
            )}
          </ul>
        )}

        {currentUser ? (
          <div className="nav-user">
            <div className="nav-user-info">
              <div className="nav-username">{currentUser.name}</div>
              <div className="nav-role">{currentUser.role}</div>
            </div>
            <button onClick={handleLogout} className="btn btn-secondary btn-sm" title="Logout">
              <LogOut size={16} />
            </button>
          </div>
        ) : (
          <div className="nav-user">
            {activePage === 'register' ? (
              <button onClick={() => setActivePage('login')} className="btn btn-secondary btn-sm">Login</button>
            ) : (
              <button onClick={() => setActivePage('register')} className="btn btn-primary btn-sm">Register</button>
            )}
          </div>
        )}
      </nav>

      {/* Global Notifications Alert Toast */}
      {notification && (
        <div style={{
          position: 'fixed',
          top: '80px',
          right: '20px',
          backgroundColor: notification.type === 'error' ? 'var(--danger)' : 'var(--success)',
          color: 'white',
          padding: '0.75rem 1.5rem',
          borderRadius: '8px',
          boxShadow: 'var(--shadow-lg)',
          zIndex: 2000,
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          fontWeight: 600,
          animation: 'fadeIn 0.2s ease-out'
        }}>
          {notification.type === 'error' ? <AlertTriangle size={18} /> : <CheckCircle size={18} />}
          <span>{notification.message}</span>
        </div>
      )}

      {/* Main Content Router */}
      <main className="main-content">
        {renderPage()}
      </main>

      {/* Tenant Profile Modal */}
      {showProfileModal && (
        <ProfileModal 
          token={token} 
          profile={currentUser?.tenantProfile} 
          onClose={() => setShowProfileModal(false)} 
          fetchCurrentUser={fetchCurrentUser}
          showToast={showToast}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------
// AUTHENTICATION COMPONENTS
// ---------------------------------------------------------

function Login({ setToken, setActivePage, showToast }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (res.ok) {
        setToken(data.token);
        showToast('Welcome back!');
      } else {
        showToast(data.error || 'Login failed', 'error');
      }
    } catch (err) {
      showToast('Network error, please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <div className="auth-header">
          <h2>Welcome to NestMatch</h2>
          <p>Find the perfect roommate & rental</p>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Email Address</label>
            <div style={{ position: 'relative' }}>
              <input 
                type="email" 
                className="form-control" 
                placeholder="you@example.com" 
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="form-group">
            <label>Password</label>
            <input 
              type="password" 
              className="form-control" 
              placeholder="••••••••" 
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
            {loading ? 'Logging in...' : 'Sign In'}
          </button>
        </form>
        <p style={{ marginTop: '1.5rem', textAlign: 'center', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
          Don't have an account?{' '}
          <a href="#" onClick={(e) => { e.preventDefault(); setActivePage('register'); }}>Register here</a>
        </p>
      </div>
    </div>
  );
}

function Register({ setToken, setActivePage, showToast }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('TENANT');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, role })
      });
      const data = await res.json();
      if (res.ok) {
        setToken(data.token);
        showToast('Registration successful!');
      } else {
        showToast(data.error || 'Registration failed', 'error');
      }
    } catch (err) {
      showToast('Network error, please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <div className="auth-header">
          <h2>Create Account</h2>
          <p>Get started with NestMatch today</p>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Full Name</label>
            <input 
              type="text" 
              className="form-control" 
              placeholder="John Doe" 
              value={name}
              onChange={e => setName(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label>Email Address</label>
            <input 
              type="email" 
              className="form-control" 
              placeholder="you@example.com" 
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input 
              type="password" 
              className="form-control" 
              placeholder="Min. 6 characters" 
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              minLength={6}
            />
          </div>
          <div className="form-group">
            <label>I am registering as a...</label>
            <select className="form-control" value={role} onChange={e => setRole(e.target.value)}>
              <option value="TENANT">Tenant (Looking for Room)</option>
              <option value="OWNER">Owner (Renting out Room)</option>
            </select>
          </div>
          <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
            {loading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>
        <p style={{ marginTop: '1.5rem', textAlign: 'center', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
          Already have an account?{' '}
          <a href="#" onClick={(e) => { e.preventDefault(); setActivePage('login'); }}>Sign in here</a>
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------
// TENANT DASHBOARD & WORKFLOW
// ---------------------------------------------------------

function TenantDashboard({ token, currentUser, fetchCurrentUser, showToast, setActivePage, setShowProfileModal }) {
  const [listings, setListings] = useState([]);
  const [interests, setInterests] = useState([]);
  const [loadingListings, setLoadingListings] = useState(true);
  const [profileIncomplete, setProfileIncomplete] = useState(false);
  const [selectedListing, setSelectedListing] = useState(null);

  // Filters state
  const [locFilter, setLocFilter] = useState('');
  const [rentFilter, setRentFilter] = useState('');

  useEffect(() => {
    fetchListings();
    fetchMyInterests();
  }, [locFilter, rentFilter]);

  const fetchListings = async () => {
    setLoadingListings(true);
    try {
      let url = `${API_BASE}/listings?`;
      if (locFilter) url += `location=${encodeURIComponent(locFilter)}&`;
      if (rentFilter) url += `maxRent=${rentFilter}&`;

      const res = await fetch(url, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setListings(data.listings);
        setProfileIncomplete(data.profileIncomplete);
      }
    } catch (e) {
      console.error(e);
      showToast('Error loading listings', 'error');
    } finally {
      setLoadingListings(false);
    }
  };

  const fetchMyInterests = async () => {
    try {
      const res = await fetch(`${API_BASE}/interests`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setInterests(data.interests);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleSendInterest = async (listingId) => {
    try {
      const res = await fetch(`${API_BASE}/interests/${listingId}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        showToast('Interest expressed! Owner has been notified.');
        fetchMyInterests();
        setSelectedListing(null);
      } else {
        showToast(data.error || 'Failed to express interest', 'error');
      }
    } catch (err) {
      showToast('Network error', 'error');
    }
  };

  const getInterestForListing = (listingId) => {
    return interests.find(i => i.listingId === listingId);
  };

  return (
    <div>
      {profileIncomplete && (
        <div style={{
          backgroundColor: 'rgba(245, 158, 11, 0.1)',
          border: '1px solid rgba(245, 158, 11, 0.4)',
          borderRadius: '12px',
          padding: '1.25rem',
          marginBottom: '2rem',
          display: 'flex',
          justifyContent: 'between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1 }}>
            <Sparkles style={{ color: 'var(--warning)' }} size={24} />
            <div>
              <h4 style={{ color: 'var(--text-primary)', fontWeight: 700 }}>Complete Your Profile!</h4>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Fill in your preferred location and budget range to compute AI compatibility scores for all rooms.</p>
            </div>
          </div>
          <button onClick={() => setShowProfileModal(true)} className="btn btn-primary btn-sm">
            Setup Profile
          </button>
        </div>
      )}

      <div className="dashboard-header">
        <div className="dashboard-title">
          <h1>Find Your Next Room</h1>
          <p>Rooms sorted and ranked by AI compatibility scoring</p>
        </div>
      </div>

      {/* Filter panel */}
      <div className="filter-bar">
        <div className="filter-group">
          <label>Filter by Location</label>
          <input 
            type="text" 
            className="form-control" 
            placeholder="e.g. Downtown" 
            value={locFilter}
            onChange={e => setLocFilter(e.target.value)}
          />
        </div>
        <div className="filter-group">
          <label>Max Rent ($)</label>
          <input 
            type="number" 
            className="form-control" 
            placeholder="e.g. 1000" 
            value={rentFilter}
            onChange={e => setRentFilter(e.target.value)}
          />
        </div>
        <button onClick={() => { setLocFilter(''); setRentFilter(''); }} className="btn btn-secondary" style={{height: '42px'}}>
          Clear Filters
        </button>
      </div>

      {/* Listings list */}
      {loadingListings ? (
        <div className="empty-state"><h3>Loading matching rooms...</h3></div>
      ) : listings.length === 0 ? (
        <div className="empty-state">
          <h3>No rooms found</h3>
          <p>Try resetting or adjusting your search filters.</p>
        </div>
      ) : (
        <div className="rooms-grid">
          {listings.map(listing => {
            const hasExpressedInterest = getInterestForListing(listing.id);
            const score = listing.compatibility?.score;
            
            return (
              <div key={listing.id} className="room-card">
                {score !== null && score !== undefined && (
                  <div className={`compatibility-badge ${score >= 80 ? 'high' : ''}`}>
                    <Sparkles size={14} />
                    <span>{score}% Match</span>
                  </div>
                )}
                
                <div className="room-image-wrapper">
                  <img 
                    src={listing.photoUrl ? `${API_BASE.replace('/api', '')}${listing.photoUrl}` : 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=500&q=80'} 
                    alt="Room" 
                    className="room-image"
                  />
                  <div className="room-card-badge">{listing.roomType}</div>
                </div>

                <div className="room-card-content">
                  <div className="room-price-row">
                    <div className="room-price">${listing.rent}<span>/month</span></div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      Available: {new Date(listing.availableFrom).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="room-location">
                    <MapPin size={18} style={{ color: 'var(--primary)' }} />
                    <span>{listing.location}</span>
                  </div>

                  <div className="room-meta">
                    <div className="room-meta-item">
                      <span className="room-type">{listing.furnishingStatus}</span>
                    </div>
                    <div className="room-meta-item">
                      <span>Owner: {listing.owner?.name}</span>
                    </div>
                  </div>

                  {listing.compatibility?.explanation && (
                    <div className="compatibility-explanation">
                      <strong>AI Match:</strong> {listing.compatibility.explanation}
                    </div>
                  )}

                  <div style={{ marginTop: 'auto', display: 'flex', gap: '0.5rem' }}>
                    <button onClick={() => setSelectedListing(listing)} className="btn btn-secondary btn-block">
                      View Details
                    </button>
                    
                    {hasExpressedInterest ? (
                      <button 
                        disabled 
                        className="btn btn-secondary btn-block"
                        style={{ opacity: 0.7, color: 'var(--text-muted)' }}
                      >
                        {hasExpressedInterest.status === 'ACCEPTED' ? (
                          <span style={{color: 'var(--success)', display: 'flex', alignItems: 'center', gap: '0.25rem'}}>
                            <Check size={14} /> Accepted
                          </span>
                        ) : hasExpressedInterest.status === 'DECLINED' ? (
                          <span style={{color: 'var(--danger)'}}>Declined</span>
                        ) : 'Interest Sent'}
                      </button>
                    ) : (
                      <button onClick={() => handleSendInterest(listing.id)} className="btn btn-primary btn-block">
                        Express Interest
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detail & Compatibility Modal */}
      {selectedListing && (
        <div className="modal-overlay" onClick={() => setSelectedListing(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Room Details & Matching Explanation</h3>
              <button className="modal-close" onClick={() => setSelectedListing(null)}><X size={20} /></button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '1.5rem' }}>
                <img 
                  src={selectedListing.photoUrl ? `${API_BASE.replace('/api', '')}${selectedListing.photoUrl}` : 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=500&q=80'} 
                  alt="Room" 
                  style={{ width: '100%', height: '180px', objectFit: 'cover', borderRadius: '12px' }}
                />
                <div>
                  <h4 style={{ fontSize: '1.25rem', marginBottom: '0.5rem' }}>{selectedListing.location}</h4>
                  <div className="room-price" style={{ marginBottom: '0.75rem' }}>${selectedListing.rent}<span style={{fontSize: '0.8rem'}}>/month</span></div>
                  <ul style={{ listStyle: 'none', padding: 0, fontSize: '0.9rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <li><strong>Room Type:</strong> {selectedListing.roomType}</li>
                    <li><strong>Furnishing:</strong> {selectedListing.furnishingStatus}</li>
                    <li><strong>Available From:</strong> {new Date(selectedListing.availableFrom).toLocaleDateString()}</li>
                    <li><strong>Listing Owner:</strong> {selectedListing.owner?.name}</li>
                  </ul>
                </div>
              </div>

              {selectedListing.compatibility?.score !== null && (
                <div style={{
                  backgroundColor: 'rgba(99, 102, 241, 0.08)',
                  border: '1px solid var(--primary)',
                  borderRadius: '12px',
                  padding: '1.25rem',
                  marginBottom: '1.5rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                    <h4 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-primary)' }}>
                      <Sparkles size={18} style={{ color: 'var(--primary)' }} />
                      Compatibility Score Breakdown
                    </h4>
                    <span style={{
                      backgroundColor: 'var(--primary)',
                      color: 'white',
                      fontWeight: 800,
                      padding: '0.35rem 0.75rem',
                      borderRadius: '8px',
                      fontSize: '1.1rem'
                    }}>{selectedListing.compatibility.score}%</span>
                  </div>
                  <p style={{ fontSize: '0.95rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    {selectedListing.compatibility.explanation}
                  </p>
                  {selectedListing.compatibility.isFallback && (
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      fontSize: '0.75rem',
                      color: 'var(--text-muted)',
                      marginTop: '0.75rem'
                    }}>
                      <Info size={12} />
                      <span>Fallback rule engine matched budget overlaps & locations</span>
                    </div>
                  )}
                </div>
              )}

              <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem' }}>
                <button onClick={() => setSelectedListing(null)} className="btn btn-secondary btn-block">Close</button>
                {getInterestForListing(selectedListing.id) ? (
                  <button disabled className="btn btn-secondary btn-block" style={{ opacity: 0.7 }}>
                    Interest Already Expressed
                  </button>
                ) : (
                  <button 
                    onClick={() => handleSendInterest(selectedListing.id)} 
                    className="btn btn-primary btn-block"
                  >
                    Express Interest
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Tenant Profile Setup Modal Component
function ProfileModal({ token, profile, onClose, fetchCurrentUser, showToast }) {
  const [preferredLocation, setPreferredLocation] = useState(profile?.preferredLocation || '');
  const [minBudget, setMinBudget] = useState(profile?.minBudget || 400);
  const [maxBudget, setMaxBudget] = useState(profile?.maxBudget || 1000);
  const [moveInDate, setMoveInDate] = useState(profile?.moveInDate ? new Date(profile.moveInDate).toISOString().split('T')[0] : '');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE}/profiles/tenant`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ preferredLocation, minBudget, maxBudget, moveInDate })
      });
      const data = await res.json();
      if (res.ok) {
        showToast('Profile updated. Compatibility matching is being recalculating.');
        await fetchCurrentUser();
        onClose();
      } else {
        showToast(data.error || 'Failed to save profile', 'error');
      }
    } catch (e) {
      showToast('Network error', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '500px' }}>
        <div className="modal-header">
          <h3>Tenant Preferences Profile</h3>
          <button className="modal-close" onClick={onClose}><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label>Preferred Location</label>
              <input 
                type="text" 
                className="form-control" 
                placeholder="e.g. Downtown" 
                value={preferredLocation}
                onChange={e => setPreferredLocation(e.target.value)}
                required
              />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Min Budget ($)</label>
                <input 
                  type="number" 
                  className="form-control" 
                  value={minBudget}
                  onChange={e => setMinBudget(parseFloat(e.target.value))}
                  required
                />
              </div>
              <div className="form-group">
                <label>Max Budget ($)</label>
                <input 
                  type="number" 
                  className="form-control" 
                  value={maxBudget}
                  onChange={e => setMaxBudget(parseFloat(e.target.value))}
                  required
                />
              </div>
            </div>
            <div className="form-group">
              <label>Move-In Date</label>
              <input 
                type="date" 
                className="form-control" 
                value={moveInDate}
                onChange={e => setMoveInDate(e.target.value)}
                required
              />
            </div>
          </div>
          <div style={{ padding: '1rem 1.5rem', display: 'flex', gap: '1rem', borderTop: '1px solid var(--border-color)', justifyContent: 'flex-end' }}>
            <button type="button" onClick={onClose} className="btn btn-secondary">Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------
// OWNER DASHBOARD & WORKFLOW
// ---------------------------------------------------------

function OwnerDashboard({ token, currentUser, showToast, setActivePage, showAddRoomModal, setShowAddRoomModal }) {
  const [listings, setListings] = useState([]);
  const [interests, setInterests] = useState([]);
  const [loading, setLoading] = useState(true);

  // Listing creation form states
  const [location, setLocation] = useState('');
  const [rent, setRent] = useState('');
  const [availableFrom, setAvailableFrom] = useState('');
  const [roomType, setRoomType] = useState('SINGLE');
  const [furnishingStatus, setFurnishingStatus] = useState('FURNISHED');
  const [photoFile, setPhotoFile] = useState(null);
  const [submittingRoom, setSubmittingRoom] = useState(false);

  useEffect(() => {
    fetchMyListings();
    fetchReceivedInterests();
  }, []);

  const fetchMyListings = async () => {
    try {
      const res = await fetch(`${API_BASE}/listings`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setListings(data.listings);
      }
    } catch (e) {
      console.error(e);
      showToast('Error loading rooms', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchReceivedInterests = async () => {
    try {
      const res = await fetch(`${API_BASE}/interests`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setInterests(data.interests);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleCreateRoomSubmit = async (e) => {
    e.preventDefault();
    setSubmittingRoom(true);

    const formData = new FormData();
    formData.append('location', location);
    formData.append('rent', rent);
    formData.append('availableFrom', availableFrom);
    formData.append('roomType', roomType);
    formData.append('furnishingStatus', furnishingStatus);
    if (photoFile) {
      formData.append('photo', photoFile);
    }

    try {
      const res = await fetch(`${API_BASE}/listings`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });
      const data = await res.json();
      if (res.ok) {
        showToast('Room listing created successfully!');
        fetchMyListings();
        setShowAddRoomModal(false);
        // Clear fields
        setLocation('');
        setRent('');
        setAvailableFrom('');
        setPhotoFile(null);
      } else {
        showToast(data.error || 'Failed to list room', 'error');
      }
    } catch (err) {
      showToast('Network error listing room', 'error');
    } finally {
      setSubmittingRoom(false);
    }
  };

  const handleInterestStatusUpdate = async (interestId, status) => {
    try {
      const res = await fetch(`${API_BASE}/interests/${interestId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status })
      });
      const data = await res.json();
      if (res.ok) {
        showToast(`Interest request ${status.toLowerCase()}ed.`);
        fetchReceivedInterests();
      } else {
        showToast(data.error || 'Failed updating status', 'error');
      }
    } catch (err) {
      showToast('Network error', 'error');
    }
  };

  const handleToggleFilled = async (listingId, currentStatus) => {
    try {
      const res = await fetch(`${API_BASE}/listings/${listingId}/filled`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ isFilled: !currentStatus })
      });
      const data = await res.json();
      if (res.ok) {
        showToast(`Listing marked as ${data.listing.isFilled ? 'filled' : 'vacant'}`);
        fetchMyListings();
      } else {
        showToast(data.error || 'Failed toggling status', 'error');
      }
    } catch (err) {
      showToast('Network error', 'error');
    }
  };

  const handleDeleteListing = async (listingId) => {
    if (!confirm('Are you sure you want to delete this room listing permanently?')) return;
    try {
      const res = await fetch(`${API_BASE}/listings/${listingId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        showToast('Room listing deleted.');
        fetchMyListings();
        fetchReceivedInterests(); // Reload interests as associations might have changed
      }
    } catch (e) {
      showToast('Error deleting listing', 'error');
    }
  };

  return (
    <div>
      <div className="dashboard-header">
        <div className="dashboard-title">
          <h1>Owner Dashboard</h1>
          <p>Manage your listings and received tenant interest requests</p>
        </div>
        <button onClick={() => setShowAddRoomModal(true)} className="btn btn-primary">
          <Plus size={18} /> Post Room Listing
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: '2rem', alignItems: 'flex-start' }} className="form-row">
        {/* Active listings column */}
        <div>
          <h2 style={{ fontSize: '1.25rem', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Home size={20} style={{ color: 'var(--primary)' }} /> My Room Listings
          </h2>
          
          {loading ? (
            <div className="empty-state"><h3>Loading your listings...</h3></div>
          ) : listings.length === 0 ? (
            <div className="empty-state">
              <h3>No listings posted yet</h3>
              <p>Click "Post Room Listing" at the top to publish your first room listing.</p>
            </div>
          ) : (
            <div className="rooms-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
              {listings.map(listing => (
                <div key={listing.id} className="room-card" style={{ opacity: listing.isFilled ? 0.7 : 1 }}>
                  <div className="room-image-wrapper">
                    <img 
                      src={listing.photoUrl ? `${API_BASE.replace('/api', '')}${listing.photoUrl}` : 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=500&q=80'} 
                      alt="Room" 
                      className="room-image"
                    />
                    <div className="room-card-badge">{listing.roomType}</div>
                    {listing.isFilled && (
                      <div className="room-card-badge" style={{ left: '1rem', right: 'auto', backgroundColor: 'var(--danger)' }}>FILLED</div>
                    )}
                  </div>
                  <div className="room-card-content">
                    <div className="room-price-row">
                      <div className="room-price">${listing.rent}<span>/month</span></div>
                    </div>
                    <div className="room-location" style={{ fontSize: '1rem' }}>
                      <MapPin size={16} style={{ color: 'var(--primary)' }} />
                      <span>{listing.location}</span>
                    </div>

                    <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      <button 
                        onClick={() => handleToggleFilled(listing.id, listing.isFilled)} 
                        className={`btn btn-sm ${listing.isFilled ? 'btn-secondary' : 'btn-primary'}`}
                      >
                        {listing.isFilled ? 'Mark Vacant' : 'Mark as Filled'}
                      </button>
                      <button 
                        onClick={() => handleDeleteListing(listing.id)} 
                        className="btn btn-secondary btn-sm"
                        style={{ color: 'var(--danger)', borderColor: 'rgba(239, 68, 68, 0.2)' }}
                      >
                        <Trash2 size={14} /> Delete Listing
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Interests column */}
        <div style={{ background: 'var(--bg-card)', padding: '1.5rem', borderRadius: '16px', border: '1px solid var(--border-color)' }}>
          <h2 style={{ fontSize: '1.25rem', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <UserCheck size={20} style={{ color: 'var(--primary)' }} /> Received Interest
          </h2>

          {interests.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2rem 0', color: 'var(--text-secondary)' }}>
              <p>No tenant interest requests received yet.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {interests.map(interest => (
                <div key={interest.id} style={{
                  border: '1px solid var(--border-color)',
                  borderRadius: '10px',
                  padding: '1rem',
                  backgroundColor: 'rgba(255, 255, 255, 0.02)'
                }}>
                  <div style={{ display: 'flex', justify: 'between', alignItems: 'flex-start', marginBottom: '0.5rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div>
                      <h4 style={{ fontWeight: 700 }}>{interest.tenant.name}</h4>
                      <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Listing: {interest.listing.location}</p>
                    </div>
                    {interest.compatibility?.score !== null && (
                      <span className={`badge ${interest.compatibility.score >= 80 ? 'badge-accepted' : 'badge-pending'}`} style={{ marginLeft: 'auto' }}>
                        {interest.compatibility.score}% Match
                      </span>
                    )}
                  </div>
                  
                  {interest.tenant.tenantProfile && (
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
                      Pref. Loc: {interest.tenant.tenantProfile.preferredLocation} | Budget: ${interest.tenant.tenantProfile.minBudget}-${interest.tenant.tenantProfile.maxBudget}
                    </div>
                  )}

                  {interest.compatibility?.explanation && (
                    <div style={{
                      backgroundColor: 'rgba(255,255,255,0.03)',
                      padding: '0.5rem',
                      borderRadius: '6px',
                      fontSize: '0.75rem',
                      color: 'var(--text-secondary)',
                      marginBottom: '0.75rem',
                      borderLeft: '2px solid var(--primary)'
                    }}>
                      {interest.compatibility.explanation}
                    </div>
                  )}

                  <div style={{ display: 'flex', justify: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                    {interest.status === 'PENDING' ? (
                      <>
                        <button 
                          onClick={() => handleInterestStatusUpdate(interest.id, 'DECLINED')} 
                          className="btn btn-secondary btn-sm"
                          style={{ flex: 1, color: 'var(--danger)' }}
                        >
                          <X size={12} /> Decline
                        </button>
                        <button 
                          onClick={() => handleInterestStatusUpdate(interest.id, 'ACCEPTED')} 
                          className="btn btn-primary btn-sm"
                          style={{ flex: 1 }}
                        >
                          <Check size={12} /> Accept
                        </button>
                      </>
                    ) : (
                      <div style={{ display: 'flex', width: '100%', alignItems: 'center', justify: 'between', gap: '1rem' }}>
                        <span className={interest.status === 'ACCEPTED' ? 'badge badge-accepted' : 'badge badge-declined'}>
                          {interest.status}
                        </span>
                        {interest.status === 'ACCEPTED' && (
                          <button 
                            onClick={() => setActivePage('chats')} 
                            className="btn btn-primary btn-sm"
                            style={{ marginLeft: 'auto', padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
                          >
                            Chat Now
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add Room Modal */}
      {showAddRoomModal && (
        <div className="modal-overlay" onClick={() => setShowAddRoomModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '500px' }}>
            <div className="modal-header">
              <h3>Post Room Listing</h3>
              <button className="modal-close" onClick={() => setShowAddRoomModal(false)}><X size={20} /></button>
            </div>
            <form onSubmit={handleCreateRoomSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Room Location</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    placeholder="e.g. Downtown Core, Metro City" 
                    value={location}
                    onChange={e => setLocation(e.target.value)}
                    required
                  />
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Rent per Month ($)</label>
                    <input 
                      type="number" 
                      className="form-control" 
                      placeholder="e.g. 750" 
                      value={rent}
                      onChange={e => setRent(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Available From</label>
                    <input 
                      type="date" 
                      className="form-control" 
                      value={availableFrom}
                      onChange={e => setAvailableFrom(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Room Type</label>
                    <select className="form-control" value={roomType} onChange={e => setRoomType(e.target.value)}>
                      <option value="SINGLE">Single Room</option>
                      <option value="SHARED">Shared Room</option>
                      <option value="STUDIO">Studio Apartment</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Furnishing Status</label>
                    <select className="form-control" value={furnishingStatus} onChange={e => setFurnishingStatus(e.target.value)}>
                      <option value="FURNISHED">Fully Furnished</option>
                      <option value="SEMI_FURNISHED">Semi Furnished</option>
                      <option value="UNFURNISHED">Unfurnished</option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label>Room Photo</label>
                  <input 
                    type="file" 
                    className="form-control" 
                    accept="image/*"
                    onChange={e => setPhotoFile(e.target.files[0])}
                  />
                  <small style={{ color: 'var(--text-muted)', display: 'block', marginTop: '0.25rem' }}>Optional. JPG, PNG, WEBP (Max 5MB)</small>
                </div>
              </div>
              <div style={{ padding: '1rem 1.5rem', display: 'flex', gap: '1rem', borderTop: '1px solid var(--border-color)', justifyContent: 'flex-end' }}>
                <button type="button" onClick={() => setShowAddRoomModal(false)} className="btn btn-secondary">Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={submittingRoom}>
                  {submittingRoom ? 'Publishing...' : 'Publish Listing'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------
// REAL-TIME CHAT COMPONENT
// ---------------------------------------------------------

function ChatsPage({ token, currentUser, showToast }) {
  const [threads, setThreads] = useState([]);
  const [activeThread, setActiveThread] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [loadingThreads, setLoadingThreads] = useState(true);
  
  const socketRef = useRef(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    fetchChatThreads();
    return () => {
      disconnectWebSocket();
    };
  }, []);

  useEffect(() => {
    if (activeThread) {
      fetchMessageHistory();
      connectWebSocket();
    } else {
      disconnectWebSocket();
      setMessages([]);
    }
  }, [activeThread]);

  // Scroll to bottom when messages update
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const fetchChatThreads = async () => {
    try {
      const res = await fetch(`${API_BASE}/interests`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        // Chat threads are interests that have been ACCEPTED
        const chatThreads = data.interests.filter(i => i.status === 'ACCEPTED');
        setThreads(chatThreads);
      }
    } catch (e) {
      console.error(e);
      showToast('Error loading chats', 'error');
    } finally {
      setLoadingThreads(false);
    }
  };

  const fetchMessageHistory = async () => {
    if (!activeThread) return;
    try {
      const tenantId = activeThread.tenantId;
      const listingId = activeThread.listingId;
      
      const res = await fetch(`${API_BASE}/messages/${listingId}/${tenantId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setMessages(data.messages);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const connectWebSocket = () => {
    disconnectWebSocket(); // Close any active socket first

    const wsUrl = `${WS_BASE}?token=${token}`;
    console.log('[WS] Connecting to: ', wsUrl);
    
    const ws = new WebSocket(wsUrl);
    socketRef.current = ws;

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        console.log('[WS] Message received:', message);

        if (message.type === 'chat_message') {
          const payload = message.payload;
          
          // Append message if it belongs to current active thread
          if (
            payload.listingId === activeThread.listingId &&
            (payload.senderId === activeThread.tenantId || payload.receiverId === activeThread.tenantId)
          ) {
            setMessages(prev => [...prev, payload]);
          }
        } else if (message.type === 'message_sent_ack') {
          // Message was written to DB, replace or append to keep sync
          const payload = message.payload;
          setMessages(prev => [...prev, payload]);
        } else if (message.type === 'error') {
          showToast(message.payload.message, 'error');
        }
      } catch (err) {
        console.error('[WS] Error processing message payload:', err);
      }
    };

    ws.onclose = () => {
      console.log('[WS] Connection closed');
    };

    ws.onerror = (err) => {
      console.error('[WS] WebSocket error:', err);
    };
  };

  const disconnectWebSocket = () => {
    if (socketRef.current) {
      socketRef.current.close();
      socketRef.current = null;
    }
  };

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!inputMessage.trim() || !socketRef.current || !activeThread) return;

    // Identify recipient
    const receiverId = currentUser.role === 'TENANT' 
      ? activeThread.listing.ownerId 
      : activeThread.tenantId;

    const payload = {
      type: 'chat_message',
      payload: {
        listingId: activeThread.listingId,
        receiverId,
        content: inputMessage.trim()
      }
    };

    socketRef.current.send(JSON.stringify(payload));
    setInputMessage('');
  };

  const getThreadDisplayName = (thread) => {
    if (currentUser.role === 'TENANT') {
      return thread.listing.owner.name; // Tenant chats with Owner
    }
    return thread.tenant.name; // Owner chats with Tenant
  };

  return (
    <div className="chat-container">
      {/* Chats Sidebar */}
      <div className="chat-sidebar">
        <div className="chat-sidebar-header">
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Conversations</h3>
        </div>
        <div className="chat-threads-list">
          {loadingThreads ? (
            <p style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>Loading...</p>
          ) : threads.length === 0 ? (
            <p style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
              No active conversations yet. Chat unlocks when interest matches are Accepted!
            </p>
          ) : (
            threads.map(thread => (
              <div 
                key={thread.id} 
                className={`chat-thread-item ${activeThread?.id === thread.id ? 'active' : ''}`}
                onClick={() => setActiveThread(thread)}
              >
                <div className="chat-thread-title">
                  <span>{getThreadDisplayName(thread)}</span>
                  {thread.compatibilityScore && (
                    <span className="badge badge-accepted" style={{ fontSize: '0.7rem' }}>{thread.compatibilityScore}%</span>
                  )}
                </div>
                <div className="chat-thread-subtitle">
                  Room at {thread.listing.location}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Main Chat Thread */}
      <div className="chat-main">
        {activeThread ? (
          <>
            <div className="chat-header">
              <div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>{getThreadDisplayName(activeThread)}</h3>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  Room: {activeThread.listing.location} (${activeThread.listing.rent}/mo)
                </span>
              </div>
            </div>
            
            <div className="chat-messages-area">
              {messages.length === 0 ? (
                <div style={{ margin: 'auto', textAlign: 'center', color: 'var(--text-muted)' }}>
                  <MessageSquare size={36} style={{ marginBottom: '0.5rem' }} />
                  <p>Send a message to start the conversation!</p>
                </div>
              ) : (
                messages.map(msg => {
                  const isSentByMe = msg.senderId === currentUser.id;
                  return (
                    <div 
                      key={msg.id} 
                      className={`chat-message-bubble ${isSentByMe ? 'sent' : 'received'}`}
                    >
                      <div style={{ fontSize: '0.75rem', fontWeight: 600, marginBottom: '0.2rem', opacity: 0.8 }}>
                        {msg.sender.name}
                      </div>
                      <div>{msg.content}</div>
                      <span className="message-time">
                        {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            <div className="chat-input-area">
              <form onSubmit={handleSendMessage} className="chat-input-form">
                <input 
                  type="text" 
                  className="form-control" 
                  placeholder="Type a message..." 
                  value={inputMessage}
                  onChange={e => setInputMessage(e.target.value)}
                  required
                />
                <button type="submit" className="btn btn-primary" style={{ padding: '0.75rem 2rem' }}>Send</button>
              </form>
            </div>
          </>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-secondary)' }}>
            <MessageSquare size={64} style={{ color: 'var(--text-muted)', marginBottom: '1rem' }} />
            <h3>Select a Conversation</h3>
            <p>Choose an accepted thread from the sidebar to chat in real time.</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------
// ADMIN PANEL COMPONENT
// ---------------------------------------------------------

function AdminDashboard({ token, currentUser, showToast }) {
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('stats'); // stats, users, listings

  useEffect(() => {
    fetchAdminData();
  }, []);

  const fetchAdminData = async () => {
    setLoading(true);
    try {
      // Fetch stats
      const statsRes = await fetch(`${API_BASE}/admin/stats`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const statsData = await statsRes.json();
      if (statsRes.ok) setStats(statsData.stats);

      // Fetch users
      const usersRes = await fetch(`${API_BASE}/admin/users`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const usersData = await usersRes.json();
      if (usersRes.ok) setUsers(usersData.users);

      // Fetch listings
      const listingsRes = await fetch(`${API_BASE}/admin/listings`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const listingsData = await listingsRes.json();
      if (listingsRes.ok) setListings(listingsData.listings);

    } catch (e) {
      showToast('Error loading admin content', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!confirm('Are you sure you want to delete this user? This will also remove their profile and listings.')) return;
    try {
      const res = await fetch(`${API_BASE}/admin/users/${userId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        showToast('User deleted.');
        fetchAdminData();
      } else {
        const d = await res.json();
        showToast(d.error || 'Failed deleting user', 'error');
      }
    } catch (err) {
      showToast('Network error', 'error');
    }
  };

  const handleDeleteListing = async (listingId) => {
    if (!confirm('Are you sure you want to delete this room listing permanently?')) return;
    try {
      const res = await fetch(`${API_BASE}/listings/${listingId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        showToast('Room listing deleted.');
        fetchAdminData();
      }
    } catch (err) {
      showToast('Network error', 'error');
    }
  };

  if (loading) {
    return <div className="empty-state"><h3>Loading platform administration controls...</h3></div>;
  }

  return (
    <div>
      <div className="dashboard-header">
        <div className="dashboard-title">
          <h1>Admin Control Panel</h1>
          <p>Manage users, room listings, and audit platform interactions</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button onClick={() => setTab('stats')} className={`btn ${tab === 'stats' ? 'btn-primary' : 'btn-secondary'}`}>Stats</button>
          <button onClick={() => setTab('users')} className={`btn ${tab === 'users' ? 'btn-primary' : 'btn-secondary'}`}>Users</button>
          <button onClick={() => setTab('listings')} className={`btn ${tab === 'listings' ? 'btn-primary' : 'btn-secondary'}`}>Listings</button>
        </div>
      </div>

      {tab === 'stats' && stats && (
        <div>
          {/* Stats overview cards */}
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-label">Total Users</div>
              <div className="stat-value">{stats.users.total}</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                T: {stats.users.tenants} | O: {stats.users.owners} | A: {stats.users.admins}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Room Listings</div>
              <div className="stat-value">{stats.listings.total}</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Active: {stats.listings.active} | Filled: {stats.listings.filled}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Interests Expressed</div>
              <div className="stat-value">{stats.interests.total}</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Acc: {stats.interests.accepted} | Pend: {stats.interests.pending} | Dec: {stats.interests.declined}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Chat Messages</div>
              <div className="stat-value">{stats.messages.total}</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Persisted in SQL Database
              </div>
            </div>
          </div>

          <div style={{ background: 'var(--bg-card)', padding: '2rem', borderRadius: '16px', border: '1px solid var(--border-color)', textAlign: 'center' }}>
            <Shield size={48} style={{ color: 'var(--primary)', marginBottom: '1rem' }} />
            <h3>Platform Activity Audited</h3>
            <p style={{ maxWidth: '600px', margin: '0.5rem auto 1.5rem', color: 'var(--text-secondary)' }}>
              All interactions, database caches, real-time socket connections, and rule evaluations are logged. Review users or listings under the respective tabs.
            </p>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Registered At</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id}>
                  <td style={{ fontWeight: 600 }}>{u.name}</td>
                  <td>{u.email}</td>
                  <td>
                    <span className={`badge ${u.role === 'ADMIN' ? 'badge-accepted' : u.role === 'OWNER' ? 'badge-pending' : ''}`} style={{ textTransform: 'uppercase' }}>
                      {u.role}
                    </span>
                  </td>
                  <td>{new Date(u.createdAt).toLocaleDateString()}</td>
                  <td>
                    {u.role !== 'ADMIN' ? (
                      <button onClick={() => handleDeleteUser(u.id)} className="btn btn-secondary btn-sm" style={{ color: 'var(--danger)', borderColor: 'rgba(239, 68, 68, 0.2)' }}>
                        Delete User
                      </button>
                    ) : (
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Protected</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'listings' && (
        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Location</th>
                <th>Rent</th>
                <th>Owner</th>
                <th>Status</th>
                <th>Interests</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {listings.map(l => (
                <tr key={l.id}>
                  <td style={{ fontWeight: 600 }}>{l.location}</td>
                  <td>${l.rent}/month</td>
                  <td>{l.owner.name} ({l.owner.email})</td>
                  <td>
                    <span className={l.isFilled ? 'badge badge-declined' : 'badge badge-accepted'}>
                      {l.isFilled ? 'Filled' : 'Active'}
                    </span>
                  </td>
                  <td>{l.interests.length} applied</td>
                  <td>
                    <button onClick={() => handleDeleteListing(l.id)} className="btn btn-secondary btn-sm" style={{ color: 'var(--danger)', borderColor: 'rgba(239, 68, 68, 0.2)' }}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
