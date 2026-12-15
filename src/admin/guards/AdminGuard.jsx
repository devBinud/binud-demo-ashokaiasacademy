import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Loader from '../../components/ui/Loader';

export default function AdminGuard({ children }) {
  const { user, isAdmin } = useAuth();

  if (user === undefined) {
    return <Loader fullscreen text="Authenticating..." />;
  }

  // Not signed in, or signed in with an account that isn't an admin
  if (!user || !isAdmin) return <Navigate to="/admin/login" replace />;

  return children;
}
