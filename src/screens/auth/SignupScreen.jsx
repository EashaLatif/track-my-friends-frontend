import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MdEmail, MdPerson, MdPhone } from 'react-icons/md'
import { RiLockPasswordLine } from 'react-icons/ri'
import { AiOutlineEye, AiOutlineEyeInvisible, AiOutlineArrowLeft } from 'react-icons/ai'
import { signupApi } from '../../api/authApi'
import './auth.css'

const SignupScreen = () => {
  const [fullName, setFullName]             = useState('')
  const [email, setEmail]                   = useState('')
  const [phone, setPhone]                   = useState('')
  const [password, setPassword]             = useState('')
  const [confirmPassword, setConfirmPass]   = useState('')
  const [showPass, setShowPass]             = useState(false)
  const [showConfirmPass, setShowConfirmPass] = useState(false)
  const [loading, setLoading]               = useState(false)
  const [error, setError]                   = useState('')

  const navigate = useNavigate()

  const handleSignup = async () => {
    setError('')

    // Validation
    if (!fullName || !email || !phone || !password || !confirmPassword) {
      setError('Please fill all fields')
      return
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match')
      return
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters')
      return
    }

    setLoading(true)

    try {
      // Call backend: POST /api/Users/Signup
      // Matches the User model: FullName, Email, Password, PhoneNo
      await signupApi({
        FullName: fullName,
        Email:    email,
        Password: password,
        PhoneNo:  phone,
      })

      // Success → go to login
      alert('Account created successfully! Please sign in.')
      navigate('/login')

    } catch (err) {
      // 409 = email already exists
      const msg = err.response?.data?.message || 'Signup failed. Please try again.'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-container">
      <div className="auth-card">

        {/* Back arrow */}
        <div className="back-arrow" onClick={() => navigate('/login')}>
          <AiOutlineArrowLeft size={22} />
        </div>

        <h1 className="auth-title">Find My Friends</h1>

        {/* Error message */}
        {error && <div className="error-box">{error}</div>}

        {/* Full Name */}
        <div className="input-wrapper">
          <MdPerson className="input-icon" />
          <input
            type="text"
            placeholder="Full Name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
        </div>

        {/* Email */}
        <div className="input-wrapper">
          <MdEmail className="input-icon" />
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        {/* Phone Number */}
        <div className="input-wrapper">
          <MdPhone className="input-icon" />
          <input
            type="tel"
            placeholder="Phone Number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>

        {/* Password */}
        <div className="input-wrapper">
          <RiLockPasswordLine className="input-icon" />
          <input
            type={showPass ? 'text' : 'password'}
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <span className="eye-icon" onClick={() => setShowPass(!showPass)}>
            {showPass ? <AiOutlineEyeInvisible /> : <AiOutlineEye />}
          </span>
        </div>

        {/* Confirm Password */}
        <div className="input-wrapper">
          <RiLockPasswordLine className="input-icon" />
          <input
            type={showConfirmPass ? 'text' : 'password'}
            placeholder="Confirm Password"
            value={confirmPassword}
            onChange={(e) => setConfirmPass(e.target.value)}
          />
          <span className="eye-icon" onClick={() => setShowConfirmPass(!showConfirmPass)}>
            {showConfirmPass ? <AiOutlineEyeInvisible /> : <AiOutlineEye />}
          </span>
        </div>

        {/* Create Account button */}
        <button className="btn-primary" onClick={handleSignup} disabled={loading}>
          {loading ? 'Creating Account...' : 'Create Account'}
        </button>

      </div>
    </div>
  )
}

export default SignupScreen