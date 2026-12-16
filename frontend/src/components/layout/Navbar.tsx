import { useState, type ReactElement } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { BookOpen, LayoutDashboard, LogOut, Menu, Plus, User, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractApiError } from '../../api/axiosClient';

function getUserInitials(name: string | undefined): string {
  if (typeof name !== 'string' || !name.trim()) {
    return 'U';
  }
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Navbar(): ReactElement {
  const { user, logout } = useAuth();
  const { showSuccess, showError } = useToast();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [loggingOut, setLoggingOut] = useState<boolean>(false);

  const handleLogout = async (): Promise<void> => {
    setLoggingOut(true);
    try {
      await logout();
      showSuccess('Signed out successfully.');
      setMobileMenuOpen(false);
      navigate('/login', { replace: true });
    } catch (error: unknown) {
      const { message } = extractApiError(error, 'Could not sign out.');
      showError(message);
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  const closeMenu = (): void => setMobileMenuOpen(false);

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/dashboard" className="navbar-brand" onClick={closeMenu}>
          <span className="brand-mark" aria-hidden="true">
            <BookOpen size={18} />
          </span>
          <span className="brand-text">NoteCraft</span>
        </Link>

        <button
          type="button"
          className="navbar-toggle"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
        >
          {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>

        <nav
          className={`navbar-nav ${mobileMenuOpen ? 'navbar-nav-open' : ''}`}
          aria-label="Primary navigation"
        >
          <NavLink
            to="/dashboard"
            className={({ isActive }: { isActive: boolean }) =>
              `nav-link ${isActive ? 'nav-link-active' : ''}`
            }
            onClick={closeMenu}
          >
            <LayoutDashboard size={16} aria-hidden="true" />
            <span>Dashboard</span>
          </NavLink>

          <Link to="/notes/new" className="btn btn-primary btn-sm nav-new-btn" onClick={closeMenu}>
            <Plus size={16} aria-hidden="true" />
            <span>New Note</span>
          </Link>

          <NavLink
            to="/profile"
            className={({ isActive }: { isActive: boolean }) =>
              `nav-profile-link ${isActive ? 'nav-link-active' : ''}`
            }
            onClick={closeMenu}
          >
            <span className="user-avatar" aria-hidden="true">
              {getUserInitials(user?.name)}
            </span>
            <span className="user-name-label">{user?.name || 'Profile'}</span>
            <User size={14} className="mobile-only-icon" aria-hidden="true" />
          </NavLink>

          <button
            type="button"
            className="nav-logout-btn"
            onClick={handleLogout}
            disabled={loggingOut}
          >
            <LogOut size={16} aria-hidden="true" />
            <span>{loggingOut ? 'Signing out...' : 'Logout'}</span>
          </button>
        </nav>
      </div>
    </header>
  );
}

export default Navbar;
