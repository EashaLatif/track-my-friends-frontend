import { useState, useEffect } from 'react'
import { useSelector } from 'react-redux'
import { MdSearch, MdPersonAdd, MdLocationOn } from 'react-icons/md'
import {
  fetchAllUsersApi,
  sendRequestApi,
  getMySentRequestsApi,
} from '../../api/authApi'
import BottomNav from '../../components/common/BottomNav'
import './friends.css'

const INITIAL_SHOW = 10  // how many users shown on screen open

const FriendsScreen = () => {
  const [allUsers,     setAllUsers]     = useState([])  // complete list from DB
  const [displayed,    setDisplayed]    = useState([])  // what's shown on screen
  const [search,       setSearch]       = useState('')
  const [loading,      setLoading]      = useState(true)
  const [error,        setError]        = useState('')
  const [sentRequests, setSentRequests] = useState([])
  const [actionOn,     setActionOn]     = useState(null)
  const isSearching = search.trim().length > 0

  const { userId } = useSelector((state) => state.auth)

  useEffect(() => { loadData() }, [])

  // ── When search changes → filter from full list ────────────────────────────
  useEffect(() => {
    if (!isSearching) {
      // No search → show first 10 only
      setDisplayed(allUsers.slice(0, INITIAL_SHOW))
    } else {
      // Search active → filter full list, show ALL matches
      const q = search.toLowerCase()
      const matches = allUsers.filter(
        (u) =>
          u.FullName.toLowerCase().includes(q) ||
          (u.PhoneNo && u.PhoneNo.includes(q))
      )
      setDisplayed(matches)
    }
  }, [search, allUsers])

  // ── Load all data on screen open ───────────────────────────────────────────
  const loadData = async () => {
    setLoading(true)
    setError('')

    // Fetch all users
    try {
      const usersRes = await fetchAllUsersApi()
      const others = usersRes.data.filter((u) => u.UserId !== userId)
      setAllUsers(others)
      // Show only first 10 on screen open
      setDisplayed(others.slice(0, INITIAL_SHOW))
    } catch {
      setError('Failed to load users. Please try again.')
      setLoading(false)
      return
    }

    // Fetch my sent requests separately
    try {
      const sentRes = await getMySentRequestsApi(userId)
      setSentRequests(sentRes.data)
    } catch {
      setSentRequests([])
    }

    setLoading(false)
  }

  // ── Reload sent requests only (after sending a request) ───────────────────
  const refreshSentRequests = async () => {
    try {
      const sentRes = await getMySentRequestsApi(userId)
      setSentRequests(sentRes.data)
    } catch {
      // Silent fail — UI updates manually as fallback
    }
  }

  // ── Find sent request for a user by type ──────────────────────────────────
  const getSentReq = (user, type) =>
    sentRequests.find(
      (r) =>
        (r.ReceiverId === user.UserId || r.UserId === user.UserId) &&
        r.RequestType === type
    )

  // ── Button state logic ─────────────────────────────────────────────────────
  const getState = (user) => {
    const friendReq   = getSentReq(user, 'FriendRequest')
    const locationReq = getSentReq(user, 'LocationSharing')

    if (locationReq?.Status === 'Accepted') return 'done'
    if (locationReq?.Status === 'Pending')  return 'requested'
    if (locationReq?.Status === 'Stopped')  return 'location_avail'  // ← ADD THIS LINE ONLY
    if (friendReq?.Status  === 'Accepted')  return 'location_avail'
    if (friendReq?.Status  === 'Pending')   return 'friend_pending'
    return 'none'
  }

  // ── Send friend request ────────────────────────────────────────────────────
  const handleAddFriend = async (receiverId) => {
    setActionOn(`f_${receiverId}`)
    try {
      await sendRequestApi({
        SenderId:    userId,
        ReceiverId:  receiverId,
        RequestType: 'FriendRequest',
      })
      await refreshSentRequests()
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to send request.')
    } finally {
      setActionOn(null)
    }
  }

  // ── Send location sharing request ──────────────────────────────────────────
  const handleSendLocationReq = async (receiverId) => {
    setActionOn(`l_${receiverId}`)
    try {
      await sendRequestApi({
        SenderId:    userId,
        ReceiverId:  receiverId,
        RequestType: 'LocationSharing',
      })
      await refreshSentRequests()
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to send location request.')
    } finally {
      setActionOn(null)
    }
  }

  // ── Render button based on state ───────────────────────────────────────────
  const renderButton = (user) => {
    const state = getState(user)

    if (state === 'none') {
      return (
        <button
          className="btn-add"
          onClick={() => handleAddFriend(user.UserId)}
          disabled={actionOn === `f_${user.UserId}`}
        >
          {actionOn === `f_${user.UserId}`
            ? '...'
            : <><MdPersonAdd size={14} /> Add Friend</>}
        </button>
      )
    }

    if (state === 'friend_pending') {
      return <span className="btn-status">Request Sent</span>
    }

    if (state === 'location_avail') {
      return (
        <button
          className="btn-location"
          onClick={() => handleSendLocationReq(user.UserId)}
          disabled={actionOn === `l_${user.UserId}`}
        >
          {actionOn === `l_${user.UserId}`
            ? '...'
            : <><MdLocationOn size={14} /> Location Sharing</>}
        </button>
      )
    }

    if (state === 'requested') {
      return <span className="btn-status">Requested</span>
    }

    if (state === 'done') return null

    return null
  }

  const getInitials = (name) =>
    name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)

  return (
    <div className="friends-screen">

      {/* Header */}
      <div className="friends-header">
        <h2>Friends</h2>
        <span className="user-count">
          {isSearching
            ? `${displayed.length} result${displayed.length !== 1 ? 's' : ''}`
            : `${allUsers.length} users`}
        </span>
      </div>

      {/* Search box */}
      <div className="search-wrapper">
        <MdSearch className="search-icon" />
        <input
          type="text"
          placeholder="Search by name or phone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {search && (
          <span className="clear-btn" onClick={() => setSearch('')}>✕</span>
        )}
      </div>

      {/* Users list */}
      <div className="users-list">

        {loading && (
          <div className="center-state">
            <div className="spinner" />
            <p>Loading users...</p>
          </div>
        )}

        {!loading && error && (
          <div className="center-state">
            <p className="err-text">{error}</p>
            <button className="retry-btn" onClick={loadData}>Retry</button>
          </div>
        )}

        {!loading && !error && displayed.length === 0 && (
          <div className="center-state">
            <p className="empty-text">
              {isSearching
                ? `No results for "${search}"`
                : 'No users registered yet'}
            </p>
          </div>
        )}

        {!loading && !error && displayed.map((user) => (
          <div key={user.UserId} className="user-card">
            <div className="avatar">{getInitials(user.FullName)}</div>
            <div className="user-info">
              <span className="user-name">{user.FullName}</span>
              <span className="user-phone">{user.PhoneNo || '—'}</span>
            </div>
            <div className="btn-wrapper">
              {renderButton(user)}
            </div>
          </div>
        ))}

        {/* Show hint when displaying initial 10 and more users exist */}
        {!loading && !error && !isSearching && allUsers.length > INITIAL_SHOW && (
          <div className="more-hint">
            Showing 10 of {allUsers.length} users — search to find more
          </div>
        )}
      </div>

      <BottomNav />
    </div>
  )
}

export default FriendsScreen