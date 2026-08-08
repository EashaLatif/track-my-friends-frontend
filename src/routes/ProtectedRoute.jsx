import { Navigate } from 'react-router-dom'
import { useSelector } from 'react-redux'

// If user is not logged in → redirect to /login
// If user is logged in → show the screen normally
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated } = useSelector((state) => state.auth)

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  return children
}

export default ProtectedRoute