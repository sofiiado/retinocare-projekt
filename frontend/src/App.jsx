import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './hooks/useAuth'
import ProtectedRoute from './ProtectedRoute'
import AppLayout from './components/AppLayout'
import Loading from './components/Loading'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Register from './pages/Register'
import VerifyEmail from './pages/VerifyEmail'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import ChangePassword from './pages/ChangePassword'
import TwoFactorLogin from './pages/TwoFactorLogin'
import SetupTwoFactor from './pages/SetupTwoFactor'
import Consent from './pages/Consent'
const Privacy = lazy(() => import('./pages/Privacy'))
const PatientDashboard = lazy(() => import('./pages/PatientDashboard'))
const PatientSymptoms = lazy(() => import('./pages/PatientSymptoms'))
const PatientLabs = lazy(() => import('./pages/PatientLabs'))
const PatientPhotos = lazy(() => import('./pages/PatientPhotos'))
const PatientMood = lazy(() => import('./pages/PatientMood'))
const PatientPregnancy = lazy(() => import('./pages/PatientPregnancy'))
const DoctorPanel = lazy(() => import('./pages/DoctorPanel'))
const DoctorPatients = lazy(() => import('./pages/DoctorPatients'))
const NewTreatment = lazy(() => import('./pages/NewTreatment'))
const TreatmentDetail = lazy(() => import('./pages/TreatmentDetail'))
const TreatmentReport = lazy(() => import('./pages/TreatmentReport'))
const Messages = lazy(() => import('./pages/Messages'))
const Account = lazy(() => import('./pages/Account'))
const LumiChat = lazy(() => import('./pages/LumiChat'))
const AdminPanel = lazy(() => import('./pages/AdminPanel'))
const AdminAudit = lazy(() => import('./pages/AdminAudit'))
const AdminStats = lazy(() => import('./pages/AdminStats'))

const HOME = { patient: '/patient', doctor: '/doctor', admin: '/admin' }

function Home() {
  const { user, loading } = useAuth()
  if (loading) return <Loading />
  return user ? <Navigate to={HOME[user.role]} replace /> : <Landing />
}

const area = (role) => <ProtectedRoute roles={[role]}><AppLayout /></ProtectedRoute>

export default function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/login/2fa" element={<TwoFactorLogin />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/change-password" element={<ChangePassword />} />
        <Route path="/setup-2fa" element={<SetupTwoFactor />} />
        <Route path="/consent" element={<Consent />} />
        <Route path="/privacy" element={<Privacy />} />

        <Route element={area('patient')}>
          <Route path="/patient" element={<PatientDashboard />} />
          <Route path="/patient/symptoms" element={<PatientSymptoms />} />
          <Route path="/patient/labs" element={<PatientLabs />} />
          <Route path="/patient/photos" element={<PatientPhotos />} />
          <Route path="/patient/mood" element={<PatientMood />} />
          <Route path="/patient/pregnancy" element={<PatientPregnancy />} />
          <Route path="/patient/messages" element={<Messages />} />
        </Route>

        <Route element={area('doctor')}>
          <Route path="/doctor" element={<DoctorPanel />} />
          <Route path="/doctor/patients" element={<DoctorPatients />} />
          <Route path="/doctor/new" element={<NewTreatment />} />
          <Route path="/doctor/treatments/:id" element={<TreatmentDetail />} />
          <Route path="/doctor/messages" element={<Messages />} />
        </Route>

        <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
          <Route path="/account" element={<Account />} />
          <Route path="/lumi" element={<LumiChat />} />
        </Route>

        <Route element={area('admin')}>
          <Route path="/admin" element={<AdminPanel />} />
          <Route path="/admin/stats" element={<AdminStats />} />
          <Route path="/admin/audit" element={<AdminAudit />} />
        </Route>

        <Route path="/report/:id" element={<ProtectedRoute roles={['doctor', 'patient']}><TreatmentReport /></ProtectedRoute>} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
