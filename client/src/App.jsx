import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { UIProvider } from './context/UIContext';
import { SocketProvider } from './context/SocketContext';
import { ChatProvider } from './context/ChatContext';
import { CallProvider } from './context/CallContext';
import { NotificationProvider } from './context/NotificationContext';
import { useAuth } from './context/AuthContext';
import { Spinner } from './components/common/ui';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import ChatPage from './pages/ChatPage';
import NotFoundPage from './pages/NotFoundPage';

function Protected({ children }) {
  const { user, booting } = useAuth();
  if (booting) {
    return (
      <div className="grid h-full place-items-center bg-panel">
        <Spinner size={30} />
      </div>
    );
  }
  return user ? children : <Navigate to="/login" replace />;
}

function GuestOnly({ children }) {
  const { user, booting } = useAuth();
  if (booting) {
    return (
      <div className="grid h-full place-items-center bg-panel">
        <Spinner size={30} />
      </div>
    );
  }
  return user ? <Navigate to="/" replace /> : children;
}

export default function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <UIProvider>
          <SocketProvider>
            <ChatProvider>
              <CallProvider>
                <NotificationProvider>
                  <BrowserRouter>
                    <Routes>
                      <Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />
                      <Route path="/register" element={<GuestOnly><RegisterPage /></GuestOnly>} />
                      <Route path="/forgot-password" element={<GuestOnly><ForgotPasswordPage /></GuestOnly>} />
                      <Route path="/reset-password" element={<GuestOnly><ResetPasswordPage /></GuestOnly>} />
                      <Route path="/" element={<Protected><ChatPage /></Protected>} />
                      <Route path="*" element={<NotFoundPage />} />
                    </Routes>
                  </BrowserRouter>
                </NotificationProvider>
              </CallProvider>
            </ChatProvider>
          </SocketProvider>
        </UIProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}
