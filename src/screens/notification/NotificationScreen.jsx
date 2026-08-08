import { useState, useEffect } from 'react'
import { useSelector } from 'react-redux'
import { MdCheck, MdClose, MdRefresh } from 'react-icons/md'
import { getRequestsApi, updateRequestStatusApi, getMySentRequestsApi } from '../../api/authApi'
import BottomNav from '../../components/common/BottomNav'
import './notification.css'

const DURATION_OPTIONS = [
  { label: '15 Minutes', value: 15  },
  { label: '30 Minutes', value: 30  },
  { label: '1 Hour',     value: 60  },
  { label: '8 Hours',    value: 480 },
]

const NotificationScreen = () => {
  const [activeTab,         setActiveTab]         = useState('sent')
  const [locationSubTab,    setLocationSubTab]     = useState('loc_sent')
  const [sentRequests,      setSentRequests]       = useState([])
  const [incomingRequests,  setIncomingRequests]   = useState([])
  const [loading,           setLoading]            = useState(true)
  const [error,             setError]              = useState('')
  const [actingOn,          setActingOn]           = useState(null)
  const [showDurationModal, setShowDurationModal]  = useState(false)
  const [pendingRequestId,  setPendingRequestId]   = useState(null)
  const [selectedDuration,  setSelectedDuration]   = useState(15)

  const { userId } = useSelector((state) => state.auth)

  useEffect(() => { loadAll() }, [])

  const loadAll = async () => {
    setLoading(true)
    setError('')
    try {
      const [sentRes, incomingRes] = await Promise.all([
        getMySentRequestsApi(userId),
        getRequestsApi(userId),
      ])
      setSentRequests(sentRes.data)
      setIncomingRequests(incomingRes.data)
    } catch {
      setError('Failed to load notifications.')
    } finally {
      setLoading(false)
    }
  }

  // Tab 1: LocationSharing requests I sent
  const sentLocationRequests = sentRequests.filter(
    (r) => r.RequestType === 'LocationSharing'
  )

  const pendingIncoming = incomingRequests.filter((r) => r.Status === 'Pending').length

  // Tab 3 Sent: I sent + they Accepted → I can see their location
  const locationSentAccepted = sentRequests.filter(
    (r) => r.RequestType === 'LocationSharing' && r.Status === 'Accepted'
  )

  // Tab 3 Received (Shared by me): They sent LocationSharing + I Accepted OR Stopped
  // Show BOTH so user can toggle ON/OFF without needing a new request
  const locationSharedByMe = incomingRequests.filter(
    (r) =>
      r.RequestType === 'LocationSharing' &&
      (r.Status === 'Accepted' || r.Status === 'Stopped')
  )

  // ── Accept with duration modal ─────────────────────────────────────────────
  const handleAccept = (requestId, requestType) => {
    if (requestType === 'LocationSharing') {
      setPendingRequestId(requestId)
      setSelectedDuration(15)
      setShowDurationModal(true)
    } else {
      acceptRequest(requestId, null)
    }
  }

  const handleShareConfirm = () => {
    setShowDurationModal(false)
    acceptRequest(pendingRequestId, selectedDuration)
    setPendingRequestId(null)
  }

  const acceptRequest = async (requestId, durationMinutes) => {
    setActingOn(requestId)
    try {
      await updateRequestStatusApi({
        RequestId:       requestId,
        Status:          'Accepted',
        DurationMinutes: durationMinutes,
      })
      setIncomingRequests((prev) =>
        prev.map((r) => r.RequestId === requestId ? { ...r, Status: 'Accepted' } : r)
      )
    } catch {
      alert('Failed to accept. Please try again.')
    } finally {
      setActingOn(null)
    }
  }

  // ── Reject ─────────────────────────────────────────────────────────────────
  const handleReject = async (requestId) => {
    setActingOn(requestId)
    try {
      await updateRequestStatusApi({ RequestId: requestId, Status: 'Rejected' })
      setIncomingRequests((prev) =>
        prev.map((r) => r.RequestId === requestId ? { ...r, Status: 'Rejected' } : r)
      )
    } catch {
      alert('Failed to reject. Please try again.')
    } finally {
      setActingOn(null)
    }
  }

  // ── Toggle location sharing ON / OFF ───────────────────────────────────────
  // ON  → Status = 'Accepted' (resume sharing, no new request needed)
  // OFF → Status = 'Stopped'  (stop sharing)
  const handleToggle = async (requestId, isCurrentlyOn) => {
    setActingOn(requestId)
    const newStatus = isCurrentlyOn ? 'Stopped' : 'Accepted'
    try {
      await updateRequestStatusApi({
        RequestId: requestId,
        Status:    newStatus,
        // No DurationMinutes when toggling back ON → shares indefinitely
      })
      setIncomingRequests((prev) =>
        prev.map((r) =>
          r.RequestId === requestId ? { ...r, Status: newStatus } : r
        )
      )
    } catch {
      alert('Failed to update. Please try again.')
    } finally {
      setActingOn(null)
    }
  }

  const getInitials = (name) =>
    name?.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2) || '?'

  const renderStatusBadge = (status) => {
    if (status === 'Accepted') return <span className="badge-accepted">Accepted</span>
    if (status === 'Stopped')  return <span className="badge-stopped">Stopped</span>
    if (status === 'Pending')  return <span className="badge-pending">Pending</span>
    if (status === 'Rejected') return <span className="badge-rejected">Rejected</span>
    return <span className="badge-pending">{status}</span>
  }

  return (
    <div className="notif-screen">

      {/* Header */}
      <div className="notif-header">
        <h2>
          Notifications
          {pendingIncoming > 0 && <span className="badge-count">{pendingIncoming}</span>}
        </h2>
        <MdRefresh className="refresh-icon" onClick={loadAll} />
      </div>

      {/* 3 Main Tabs */}
      <div className="main-tabs">
        <button className={`main-tab ${activeTab === 'sent'     ? 'active' : ''}`} onClick={() => setActiveTab('sent')}>Sent</button>
        <button className={`main-tab ${activeTab === 'received' ? 'active' : ''}`} onClick={() => setActiveTab('received')}>
          Received
          {pendingIncoming > 0 && <span className="tab-badge">{pendingIncoming}</span>}
        </button>
        <button className={`main-tab ${activeTab === 'location' ? 'active' : ''}`} onClick={() => setActiveTab('location')}>Location</button>
      </div>

      {loading && <div className="center-state"><div className="spinner" /><p>Loading...</p></div>}
      {!loading && error && <div className="center-state"><p className="err-text">{error}</p><button className="retry-btn" onClick={loadAll}>Retry</button></div>}

      {/* TAB 1 — SENT */}
      {!loading && !error && activeTab === 'sent' && (
        <div className="tab-content">
          {sentLocationRequests.length === 0
            ? <div className="center-state"><p className="empty-text">No location sharing requests sent yet</p></div>
            : sentLocationRequests.map((req) => (
              <div key={req.RequestId} className="request-card">
                <div className="avatar">{getInitials(req.FullName)}</div>
                <div className="req-info">
                  <span className="req-name">{req.FullName}</span>
                  <span className="req-phone">{req.PhoneNo}</span>
                  {req.Status === 'Accepted' && <span className="location-active">📍 Location active</span>}
                  {req.Status === 'Stopped'  && <span className="location-stopped">🚫 Location stopped</span>}
                </div>
                <div className="req-actions">{renderStatusBadge(req.Status)}</div>
              </div>
            ))
          }
        </div>
      )}

      {/* TAB 2 — RECEIVED */}
      {!loading && !error && activeTab === 'received' && (
        <div className="tab-content">
          {incomingRequests.length === 0
            ? <div className="center-state"><p className="empty-text">No notifications yet</p></div>
            : incomingRequests.map((req) => (
              <div key={req.RequestId} className="request-card">
                <div className="avatar">{getInitials(req.FullName)}</div>
                <div className="req-info">
                  <span className="req-name">{req.FullName}</span>
                  <span className="req-phone">{req.PhoneNo}</span>
                  <span className="req-desc">
                    {req.RequestType === 'LocationSharing' ? 'wants to share location with you' : 'wants to be your friend'}
                  </span>
                  <span className={`type-badge ${req.RequestType === 'LocationSharing' ? 'loc' : 'fri'}`}>
                    {req.RequestType === 'LocationSharing' ? '📍 Location Sharing' : '👤 Friend Request'}
                  </span>
                </div>
                <div className="req-actions">
                  {req.Status === 'Pending' ? (
                    <>
                      <button className="btn-accept" onClick={() => handleAccept(req.RequestId, req.RequestType)} disabled={actingOn === req.RequestId} title="Accept">
                        <MdCheck size={18} />
                      </button>
                      <button className="btn-reject" onClick={() => handleReject(req.RequestId)} disabled={actingOn === req.RequestId} title="Reject">
                        <MdClose size={18} />
                      </button>
                    </>
                  ) : renderStatusBadge(req.Status)}
                </div>
              </div>
            ))
          }
        </div>
      )}

      {/* TAB 3 — LOCATION SHARING */}
      {!loading && !error && activeTab === 'location' && (
        <div className="tab-content">
          <div className="sub-tabs">
            <button className={`sub-tab ${locationSubTab === 'loc_sent'     ? 'active' : ''}`} onClick={() => setLocationSubTab('loc_sent')}>Sharing with me</button>
            <button className={`sub-tab ${locationSubTab === 'loc_received' ? 'active' : ''}`} onClick={() => setLocationSubTab('loc_received')}>Shared by me</button>
          </div>

          {/* Sharing with me: they share their location with me */}
          {locationSubTab === 'loc_sent' && (
            locationSentAccepted.length === 0
              ? <div className="center-state"><p className="empty-text">No one is sharing their location with you yet</p></div>
              : locationSentAccepted.map((req) => (
                <div key={req.RequestId} className="request-card">
                  <div className="avatar">{getInitials(req.FullName)}</div>
                  <div className="req-info">
                    <span className="req-name">{req.FullName}</span>
                    <span className="req-phone">{req.PhoneNo}</span>
                    <span className="location-active">📍 Sharing their location with you</span>
                  </div>
                  <span className="badge-accepted">Active</span>
                </div>
              ))
          )}

          {/* Shared by me: I share MY location with them */}
          {/* Toggle replaces Stop button — user can turn ON/OFF anytime */}
          {locationSubTab === 'loc_received' && (
            locationSharedByMe.length === 0
              ? <div className="center-state"><p className="empty-text">You have not shared your location with anyone yet</p></div>
              : locationSharedByMe.map((req) => {
                  const isOn = req.Status === 'Accepted'
                  return (
                    <div key={req.RequestId} className="request-card">
                      <div className="avatar">{getInitials(req.FullName)}</div>
                      <div className="req-info">
                        <span className="req-name">{req.FullName}</span>
                        <span className="req-phone">{req.PhoneNo}</span>
                        {isOn
                          ? <span className="location-active">📍 You are sharing your location</span>
                          : <span className="location-stopped">🚫 Location sharing paused</span>}
                      </div>
                      {/* Toggle button — ON (green) or OFF (gray) */}
                      <button
                        className={`btn-toggle ${isOn ? 'toggle-on' : 'toggle-off'}`}
                        onClick={() => handleToggle(req.RequestId, isOn)}
                        disabled={actingOn === req.RequestId}
                        title={isOn ? 'Stop sharing' : 'Resume sharing'}
                      >
                        {actingOn === req.RequestId
                          ? '...'
                          : isOn ? '🟢 ON' : '⚫ OFF'}
                      </button>
                    </div>
                  )
                })
          )}
        </div>
      )}

      {/* Duration Picker Modal */}
      {showDurationModal && (
        <div className="modal-overlay">
          <div className="modal-card">
            <h3 className="modal-title">Share Live Location</h3>
            <div className="duration-options">
              {DURATION_OPTIONS.map((opt) => (
                <label key={opt.value} className="duration-option">
                  <input
                    type="radio"
                    name="duration"
                    value={opt.value}
                    checked={selectedDuration === opt.value}
                    onChange={() => setSelectedDuration(opt.value)}
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
            <div className="modal-actions">
              <button className="modal-cancel" onClick={() => { setShowDurationModal(false); setPendingRequestId(null) }}>Cancel</button>
              <button className="modal-share" onClick={handleShareConfirm}>Share</button>
            </div>
          </div>
        </div>
      )}

      <BottomNav />
    </div>
  )
}

export default NotificationScreen