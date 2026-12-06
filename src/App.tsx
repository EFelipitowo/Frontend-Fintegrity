import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { useAuth } from "./context/useAuth";

// Páginas Públicas
import { LoginPage } from "./assets/pages/LoginPage";
import { VerifyEmailPage } from "./assets/pages/VerifyEmailPage";
import { ResetPasswordPage } from "./assets/pages/ResetPasswordPage";
import { OnboardingPage } from "./assets/pages/OnboardingPage";

// Páginas Privadas
import { CompaniesPage } from "./assets/pages/CompaniesPage";
import { ConvocatoriasPage } from "./assets/pages/ConvocatoriasPage";
import { ConvocatoriaDetailPage } from "./assets/pages/ConvocatoriaDetailPage";
import { SponsorsPage } from "./assets/pages/SponsorsPage";
import { SponsorProfilePage } from "./assets/pages/SponsorProfilePage";
import { ProfilePage } from "./assets/pages/ProfilePage";
import { SettingsPage } from "./assets/pages/SettingsPage";
import { DynamicFormPage } from "./assets/pages/DynamicFormPage";
import { FormSubmissionDetailPage } from "./assets/pages/FormSubmissionDetailPage";
import { ReportReviewPage } from "./assets/pages/ReportReviewPage";

// Páginas de Admin
import { AdminPage } from "./assets/pages/AdminPage";
import { FormBuilderPage } from "./assets/pages/FormBuilderPage";

// --- COMPONENTE DE PROTECCIÓN DE RUTAS ---
interface RequireAuthProps {
  children: React.ReactNode;
  allowedRoles?: string[];
}

const RequireAuth: React.FC<RequireAuthProps> = ({ children, allowedRoles }) => {
  const { user, token, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7400b8]"></div>
      </div>
    );
  }

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.platformRole || '')) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};

// --- COMPONENTE PRINCIPAL DE RUTAS ---
const AppRoutes = () => {
  return (
    <Routes>
      {/* ==================== RUTAS PÚBLICAS ==================== */}
      <Route path="/" element={<LoginPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/onboarding" element={<OnboardingPage />} />

      {/* ==================== RUTAS PRIVADAS ==================== */}
      <Route path="/companies"
      element={
          <RequireAuth allowedRoles={['SuperAdmin']}>
            <CompaniesPage />
          </RequireAuth>
        }
      />
      <Route path="/convocatorias" element={
          <RequireAuth>
            <ConvocatoriasPage />
          </RequireAuth>
        }
      />
      <Route path="/convocatoria/:id" element={
          <RequireAuth>
            <ConvocatoriaDetailPage />
          </RequireAuth>
        }
      />
      <Route path="/convocatoria/:id/formulario/:formId" element={
          <RequireAuth>
            <FormSubmissionDetailPage />
          </RequireAuth>
        }
      />
      <Route path="/patrocinadores" element={
          <RequireAuth>
            <SponsorsPage />
          </RequireAuth>
        }
      />
      <Route path="/patrocinador/:id" element={
          <RequireAuth>
            <SponsorProfilePage />
          </RequireAuth>
        }
      />
      <Route path="/profile/:id" element={
          <RequireAuth>
            <ProfilePage />
          </RequireAuth>
        }
      />
      <Route path="/settings" element={
          <RequireAuth>
            <SettingsPage />
          </RequireAuth>
        }
      />
      <Route path="/form/:id" element={
          <RequireAuth>
            <DynamicFormPage />
          </RequireAuth>
        }
      />
      <Route path="/reports/:id/review" element={
          <RequireAuth>
            <ReportReviewPage />
          </RequireAuth>
        }
      />

      {/* ==================== RUTAS DE ADMIN (SuperAdmin) ==================== */}
      <Route path="/admin" element={
        <RequireAuth allowedRoles={['SuperAdmin']}>
          <AdminPage />
        </RequireAuth>
      }
      />
      <Route path="/admin/forms/builder/:id" element={
        <RequireAuth allowedRoles={['SuperAdmin']}>
          <FormBuilderPage />
        </RequireAuth>
      }
      />
      <Route path="/forms/builder/:id" element={
        <RequireAuth>
          <FormBuilderPage />
        </RequireAuth>
      }
      />

      {/* ==================== RUTA 404 ==================== */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

// --- APP PRINCIPAL ---
function App() {
  return (
    <AuthProvider>
      <Router>
        <AppRoutes />
      </Router>
    </AuthProvider>
  );
}

export default App;