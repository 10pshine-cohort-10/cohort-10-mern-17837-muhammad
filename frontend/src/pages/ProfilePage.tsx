import { useEffect, useState, type ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, FileText, LogOut, Mail, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { notesApi } from '../api/notesApi';
import { extractApiError } from '../api/axiosClient';
import { formatDate } from '../utils/dateUtils';
import AppLayout from '../components/layout/AppLayout';
import Button from '../components/common/Button';

export function ProfilePage(): ReactElement {
  const { user, logout } = useAuth();
  const { showSuccess, showError } = useToast();
  const navigate = useNavigate();

  const [totalNotes, setTotalNotes] = useState<number | null>(null);
  const [loggingOut, setLoggingOut] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    const loadSummary = async (): Promise<void> => {
      try {
        const response = await notesApi.getNotes();
        if (active) {
          setTotalNotes(response?.data?.notes?.length ?? 0);
        }
      } catch (_error: unknown) {
        if (active) {
          setTotalNotes(null);
        }
      }
    };
    void loadSummary();
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async (): Promise<void> => {
    setLoggingOut(true);
    try {
      await logout();
      showSuccess('Signed out successfully.');
      navigate('/login', { replace: true });
    } catch (error: unknown) {
      const { message } = extractApiError(error, 'Failed to sign out.');
      showError(message);
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <AppLayout>
      <div className="profile-page">
        <div className="profile-header">
          <h1 className="page-title">Account Profile</h1>
          <p className="page-subtitle">Manage your personal workspace details.</p>
        </div>

        <section className="profile-card" aria-label="User account information">
          <div className="profile-identity">
            <div className="profile-avatar-lg" aria-hidden="true">
              {user?.name ? user.name.slice(0, 2).toUpperCase() : 'U'}
            </div>
            <div>
              <h2 className="profile-name">{user?.name || 'User'}</h2>
              <p className="profile-email">{user?.email || 'No email provided'}</p>
            </div>
          </div>

          <dl className="profile-details-grid">
            <div className="profile-detail-item">
              <dt className="profile-detail-label">
                <User size={15} aria-hidden="true" />
                <span>Full Name</span>
              </dt>
              <dd className="profile-detail-value">{user?.name || '—'}</dd>
            </div>

            <div className="profile-detail-item">
              <dt className="profile-detail-label">
                <Mail size={15} aria-hidden="true" />
                <span>Email Address</span>
              </dt>
              <dd className="profile-detail-value">{user?.email || '—'}</dd>
            </div>

            <div className="profile-detail-item">
              <dt className="profile-detail-label">
                <Calendar size={15} aria-hidden="true" />
                <span>Member Since</span>
              </dt>
              <dd className="profile-detail-value">{formatDate(user?.createdAt)}</dd>
            </div>

            <div className="profile-detail-item">
              <dt className="profile-detail-label">
                <FileText size={15} aria-hidden="true" />
                <span>Total Notes</span>
              </dt>
              <dd className="profile-detail-value">
                {totalNotes === null ? '—' : totalNotes}
              </dd>
            </div>
          </dl>

          <div className="profile-actions">
            <Button variant="danger" onClick={() => void handleLogout()} loading={loggingOut}>
              <LogOut size={16} aria-hidden="true" />
              {loggingOut ? 'Signing out...' : 'Sign Out'}
            </Button>
          </div>
        </section>
      </div>
    </AppLayout>
  );
}

export default ProfilePage;
