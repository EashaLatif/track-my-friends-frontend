import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import LoginScreen           from '../screens/auth/LoginScreen'
import SignupScreen          from '../screens/auth/SignupScreen'
import MapScreen             from '../screens/map/MapScreen'
import FriendsScreen         from '../screens/friends/FriendsScreen'
import NotificationScreen    from '../screens/notification/NotificationScreen'
import LocationHistoryScreen from '../screens/location/LocationHistoryScreen'
import ProfileScreen         from '../screens/profile/ProfileScreen'
import ProtectedRoute        from './ProtectedRoute'

const AppRouter = () => (
  <BrowserRouter>
    <Routes>
      {/* Public */}
      <Route path="/login"  element={<LoginScreen />} />
      <Route path="/signup" element={<SignupScreen />} />

      {/* Protected */}
      <Route path="/map" element={
        <ProtectedRoute><MapScreen /></ProtectedRoute>
      } />
      <Route path="/friends" element={
        <ProtectedRoute><FriendsScreen /></ProtectedRoute>
      } />
      <Route path="/notifications" element={
        <ProtectedRoute><NotificationScreen /></ProtectedRoute>
      } />
      <Route path="/location" element={
        <ProtectedRoute><LocationHistoryScreen /></ProtectedRoute>
      } />
      <Route path="/profile" element={
        <ProtectedRoute><ProfileScreen /></ProtectedRoute>
      } />

      {/* Default */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  </BrowserRouter>
)

export default AppRouter