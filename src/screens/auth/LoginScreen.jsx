import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { MdEmail } from 'react-icons/md'
import { RiLockPasswordLine } from 'react-icons/ri'
import { AiOutlineEye, AiOutlineEyeInvisible } from 'react-icons/ai'
import { setLoading, setError, loginSuccess } from '../../store/slices/authSlice'
import { loginApi } from '../../api/authApi'
import './auth.css'

const LoginScreen = () => {
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)

  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { loading, error } = useSelector((state) => state.auth)

  const handleLogin = async () => {
    // Clear previous error
    dispatch(setError(null))

    // Basic validation
    if (!email || !password) {
      dispatch(setError('Please fill all fields'))
      return
    }

    dispatch(setLoading(true))

    try {
      // Call backend: POST /api/Users/Login
      const res = await loginApi({ Email: email, Password: password })

      // Backend returns: { UserId, status, message }
      dispatch(loginSuccess(res.data.UserId))

      // Navigate to map screen
      navigate('/map')

    } catch (err) {
      // 401 = wrong email/password
      const msg = err.response?.data?.message || 'Login failed. Please try again.'
      dispatch(setError(msg))
    }
  }

  // Allow login on Enter key press
  const handleKeyDown = (e) => {
    if (e.key === 'Enter') handleLogin()
  }

  return (
    <div className="auth-container">
      <div className="auth-card">

        <h1 className="auth-title">Find My Friends</h1>

        {/* Error message */}
        {error && <div className="error-box">{error}</div>}

        {/* Email input */}
        <div className="input-wrapper">
          <MdEmail className="input-icon" />
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={handleKeyDown}
          />
        </div>

        {/* Password input */}
        <div className="input-wrapper">
          <RiLockPasswordLine className="input-icon" />
          <input
            type={showPass ? 'text' : 'password'}
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          <span className="eye-icon" onClick={() => setShowPass(!showPass)}>
            {showPass ? <AiOutlineEyeInvisible /> : <AiOutlineEye />}
          </span>
        </div>

        {/* Sign In button */}
        <button className="btn-primary" onClick={handleLogin} disabled={loading}>
          {loading ? 'Signing In...' : 'Sign In'}
        </button>

        {/* Go to signup */}
        <button className="btn-outline" onClick={() => navigate('/signup')}>
          Create Account
        </button>

      </div>
    </div>
  )
}

export default LoginScreen