import { useState, useEffect, useRef } from 'react'
import { useSelector, useDispatch } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { MdCameraAlt, MdPerson, MdEmail, MdPhone, MdCalendarToday, MdLogout } from 'react-icons/md'
import { getUserProfileApi, uploadProfileImageApi } from '../../api/authApi'
import { logout } from '../../store/slices/authSlice'
import BottomNav from '../../components/common/BottomNav'
import './profile.css'

// Base URL for profile images — proxied through Vite
const IMAGE_BASE = ''

const ProfileScreen = () => {
  const [profile,    setProfile]    = useState(null)
  const [loading,    setLoading]    = useState(true)
  const [error,      setError]      = useState('')
  const [uploading,  setUploading]  = useState(false)
  const [uploadMsg,  setUploadMsg]  = useState('')

  const fileInputRef = useRef(null)
  const { userId }   = useSelector((state) => state.auth)
  const dispatch     = useDispatch()
  const navigate     = useNavigate()

  useEffect(() => { loadProfile() }, [])

  const loadProfile = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await getUserProfileApi(userId)
      setProfile(res.data)
    } catch {
      setError('Failed to load profile.')
    } finally {
      setLoading(false)
    }
  }

  // ── Upload profile image ───────────────────────────────────────────────────
  const handleImageClick = () => fileInputRef.current?.click()

  const handleFileChange = async (e) => {
    const file = e.target.files[0]
    if (!file) return

    // Validate — only images
    if (!file.type.startsWith('image/')) {
      setUploadMsg('Please select an image file.')
      return
    }

    setUploading(true)
    setUploadMsg('')
    try {
      const res = await uploadProfileImageApi(userId, file)
      // Update profile image in state with new path
      setProfile((prev) => ({ ...prev, ProfileImage: res.data.ImagePath }))
      setUploadMsg('Profile picture updated!')
    } catch {
      setUploadMsg('Failed to upload image. Try again.')
    } finally {
      setUploading(false)
      // Reset file input so same file can be selected again
      e.target.value = ''
    }
  }

  // ── Logout ────────────────────────────────────────────────────────────────
  const handleLogout = () => {
    dispatch(logout())
    navigate('/login')
  }

  // ── Get initials for avatar fallback ─────────────────────────────────────
  const getInitials = (name) =>
    name?.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2) || '?'

  // ── Format date ───────────────────────────────────────────────────────────
  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A'
    const d = new Date(dateStr)
    return d.toLocaleDateString('en-PK', {
      year: 'numeric', month: 'long', day: 'numeric',
    })
  }

  return (
    <div className="profile-screen">

      {/* ── Blue Header with Avatar ─────────────────────────────────────── */}
      <div className="profile-header">
        <div className="avatar-wrapper" onClick={handleImageClick}>
          {profile?.ProfileImage ? (
            <img
              src={`${IMAGE_BASE}/${profile.ProfileImage}`}
              alt="Profile"
              className="avatar-img"
            />
          ) : (
            <div className="avatar-initials">
              {getInitials(profile?.FullName)}
            </div>
          )}
          {/* Camera icon overlay */}
          <div className="camera-overlay">
            {uploading ? <span className="upload-spinner" /> : <MdCameraAlt size={18} />}
          </div>
        </div>

        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />

        {!loading && profile && (
          <h2 className="profile-name">{profile.FullName}</h2>
        )}

        {uploadMsg && (
          <p className={`upload-msg ${uploadMsg.includes('updated') ? 'success' : 'error'}`}>
            {uploadMsg}
          </p>
        )}
      </div>

      {/* ── Profile Info Card ───────────────────────────────────────────── */}
      <div className="profile-content">

        {loading && (
          <div className="center-state">
            <div className="spinner" />
            <p>Loading profile...</p>
          </div>
        )}

        {!loading && error && (
          <div className="center-state">
            <p className="err-text">{error}</p>
            <button className="retry-btn" onClick={loadProfile}>Retry</button>
          </div>
        )}

        {!loading && !error && profile && (
          <div className="info-card">

            {/* Full Name */}
            <div className="info-row">
              <div className="info-icon"><MdPerson size={20} /></div>
              <div className="info-text">
                <span className="info-label">Full Name</span>
                <span className="info-value">{profile.FullName}</span>
              </div>
            </div>

            <div className="info-divider" />

            {/* Email */}
            <div className="info-row">
              <div className="info-icon"><MdEmail size={20} /></div>
              <div className="info-text">
                <span className="info-label">Email</span>
                <span className="info-value">{profile.Email}</span>
              </div>
            </div>

            <div className="info-divider" />

            {/* Phone */}
            <div className="info-row">
              <div className="info-icon"><MdPhone size={20} /></div>
              <div className="info-text">
                <span className="info-label">Phone Number</span>
                <span className="info-value">{profile.PhoneNo || 'Not provided'}</span>
              </div>
            </div>

            <div className="info-divider" />

            {/* Joined date */}
            <div className="info-row">
              <div className="info-icon"><MdCalendarToday size={20} /></div>
              <div className="info-text">
                <span className="info-label">Member Since</span>
                <span className="info-value">{formatDate(profile.CreatedAt)}</span>
              </div>
            </div>

          </div>
        )}

        {/* ── Logout Button ───────────────────────────────────────────────── */}
        {!loading && !error && (
          <button className="logout-btn" onClick={handleLogout}>
            <MdLogout size={18} />
            Logout
          </button>
        )}

      </div>

      <BottomNav />
    </div>
  )
}

export default ProfileScreen