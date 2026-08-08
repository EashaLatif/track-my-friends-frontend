import { useState, useEffect, useRef } from 'react'
import { useSelector } from 'react-redux'
import {
  MapContainer, TileLayer, Marker, Popup, Polyline, useMap
} from 'react-leaflet'
import L from 'leaflet'
import { MdLocationOn, MdAccessTime, MdKeyboardArrowUp, MdKeyboardArrowDown } from 'react-icons/md'
import { getSharedFriendsApi, getFriendRouteApi } from '../../api/authApi'
import BottomNav from '../../components/common/BottomNav'
import './location.css'

// Fix Leaflet icons
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconUrl:       'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl:     'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

const redIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34],
})

// Green pin — starting point of the route (red pin above = ending point)
const startIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-green.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34],
})

// Fits map to show all route points
const FitBounds = ({ points }) => {
  const map = useMap()
  useEffect(() => {
    if (points.length > 1) {
      const bounds = points.map(p => [
        parseFloat(p.Latitude),
        parseFloat(p.Longitude),
      ])
      map.fitBounds(bounds, { padding: [30, 30] })
    } else if (points.length === 1) {
      map.setView(
        [parseFloat(points[0].Latitude), parseFloat(points[0].Longitude)],
        15
      )
    }
  }, [points, map])
  return null
}

// Format date for display
const formatDateTime = (dateStr) => {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  return d.toLocaleString('en-PK', {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

// Format coordinates nicely
const formatCoords = (lat, lng) => {
  const la = parseFloat(lat).toFixed(5)
  const lo = parseFloat(lng).toFixed(5)
  return `${la}, ${lo}`
}

// Today's date in YYYY-MM-DD format
const todayStr = () => new Date().toISOString().split('T')[0]

const DEFAULT_CENTER = [33.6844, 73.0479]

const LocationHistoryScreen = () => {
  const [friends,          setFriends]          = useState([])
  const [selectedFriendId, setSelectedFriendId] = useState('')

  const [friends1,          setFriends1]          = useState([])
  const [selectedFriendId1, setSelectedFriendId1] = useState('')

  const [startDate,        setStartDate]        = useState(todayStr())
  const [endDate,          setEndDate]          = useState(todayStr())
  const [startTime,        setStartTime]        = useState('')
  const [endTime,          setEndTime]          = useState('')
  const [routePoints,      setRoutePoints]      = useState([])
  const [loading,          setLoading]          = useState(false)
  const [error,            setError]            = useState('')
  const [hasSearched,      setHasSearched]      = useState(false)
  const [resultsOpen,      setResultsOpen]      = useState(false) // collapsed by default — user taps to open

  const { userId } = useSelector((state) => state.auth)

  useEffect(() => { loadFriends() }, [])
 // Load friends dropdown on screen open
  const loadFriends = async () => {
    try {
      const res = await getSharedFriendsApi(userId)
      setFriends(res.data)
    } catch {
      setFriends([])
    }
  }

  useEffect(() => { loadFriends1() }, [])
 // Load friends dropdown on screen open
  const loadFriends1 = async () => {
    try {
      const res1 = await getSharedFriendsApi(userId)
      setFriends1(res1.data)
    } catch {
      setFriends1([])
    }
  }

  // Show Route button
  const handleShowRoute = async () => {
    if (!selectedFriendId) {
      setError('Please select a friend first.')
      return
    }
    setLoading(true)
    setError('')
    setHasSearched(true)
    try {
      const res = await getFriendRouteApi(userId, selectedFriendId, startDate, endDate, startTime, endTime)
      setRoutePoints(res.data)
      setResultsOpen(true) // auto-open once results come back — user can collapse it after
      if (res.data.length === 0) {
        setError('No location data found for this date range.')
      }
    } catch {
      setError('Failed to load route. Please try again.')
      setRoutePoints([])
    } finally {
      setLoading(false)
    }
  }
  const handleShowRoute1 = async () => {
    if (!selectedFriendId) {
      setError('Please select a friend first.')
      return
    }
    setLoading(true)
    setError('')
    setHasSearched(true)
    try {
      const res = await getFriendRouteApi(userId, selectedFriendId1, startDate, endDate, startTime, endTime)
      setRoutePoints(res.data)
      setResultsOpen(true) // auto-open once results come back — user can collapse it after
      if (res.data.length === 0) {
        setError('No location data found for this date range.')
      }
    } catch {
      setError('Failed to load route. Please try again.')
      setRoutePoints([])
    } finally {
      setLoading(false)
    }
  }


  // Clear button
  const handleClear = () => {
    setSelectedFriendId('')
    setStartDate(todayStr())
    setEndDate(todayStr())
    setStartTime('')
    setEndTime('')
    setRoutePoints([])
    setError('')
    setHasSearched(false)
    setResultsOpen(false)
  }

  // Polyline positions
  const polylinePositions = routePoints.map(p => [
    parseFloat(p.Latitude),
    parseFloat(p.Longitude),
  ])

  const selectedFriendName = friends.find(
    f => f.UserId === parseInt(selectedFriendId)
  )?.FullName || ''

  return (
    <div className="location-screen">

      {/* ── Blue Control Panel ─────────────────────────────────────────────── */}
      <div className="loc-panel">

        {/* Friend dropdown */}
        <div className="loc-dropdown-wrapper">
          <MdLocationOn className="loc-dropdown-icon" />
          <select
            className="loc-dropdown"
            value={selectedFriendId}
            onChange={e => setSelectedFriendId(e.target.value)}
          >
            <option value="">Select Friend</option>
            {friends.map(f => (
              <option key={f.UserId} value={f.UserId}>{f.FullName}</option>
            ))}
          </select>
        </div>

{/* Second dropdown*/}
<div className="loc-dropdown-wrapper">
          <MdLocationOn className="loc-dropdown-icon" />
          <select
            className="loc-dropdown"
            value={selectedFriendId1}
            onChange={e => setSelectedFriendId1(e.target.value)}
          >
            <option value="">Select Friend 2</option>
            {friends.map(f => (
              <option key={f.UserId} value={f.UserId}>{f.FullName}</option>
            ))}
          </select>
        </div>




        {/* Date pickers */}
        <div className="loc-dates">
          <input
            type="date"
            className="loc-date-input"
            value={startDate}
            onChange={e => setStartDate(e.target.value)}
          />
          <input
            type="date"
            className="loc-date-input"
            value={endDate}
            onChange={e => setEndDate(e.target.value)}
          />
        </div>

        {/* Time pickers (optional) */}
        <div className="loc-times">
          <div className="loc-time-wrapper">
            <span className="loc-time-label">Start Time <em>(Optional)</em></span>
            <input
              type="time"
              className="loc-time-input"
              value={startTime}
              onChange={e => setStartTime(e.target.value)}
            />
          </div>
          <div className="loc-time-wrapper">
            <span className="loc-time-label">End Time <em>(Optional)</em></span>
            <input
              type="time"
              className="loc-time-input"
              value={endTime}
              onChange={e => setEndTime(e.target.value)}
            />
          </div>
        </div>

        {/* Buttons */}
        <div className="loc-buttons">
          <button className="btn-clear" onClick={handleClear}>Clear</button>
          <button
            className="btn-show-route"
            onClick={handleShowRoute}
            disabled={loading}
          >
            {loading ? 'Loading...' : 'Friend 1'}
          </button>
          <button
            className="btn-show-route"
            onClick={handleShowRoute1}
            disabled={loading}
          >
            {loading ? 'Loading...' : 'friend 2'}
          </button>
        </div>
       
        {error && <p className="loc-error">{error}</p>}
      </div>

      {/* ── Map + Results (always fills remaining space so BottomNav stays pinned) ── */}
      <div className="loc-content">
        <div className="loc-map-container">
          <MapContainer
            center={DEFAULT_CENTER}
            zoom={12}
            style={{ height: '100%', width: '100%' }}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {/* Fit map to route */}
            <FitBounds points={routePoints} />

            {/* Markers — green = starting point, red = ending point (and any point in between) */}
            {routePoints.map((point, index) => {
              const isStart = index === 0 && routePoints.length > 1
              return (
                <Marker
                  key={point.LocationId || index}
                  position={[parseFloat(point.Latitude), parseFloat(point.Longitude)]}
                  icon={isStart ? startIcon : redIcon}
                >
                  <Popup>
                    <strong>
                      {isStart ? '🟢 Start — ' : routePoints.length > 1 && index === routePoints.length - 1 ? '🔴 End — ' : ''}
                      {point.FullName}
                    </strong><br />
                    {formatCoords(point.Latitude, point.Longitude)}<br />
                    <small>{formatDateTime(point.RecordedAt)}</small>
                  </Popup>
                </Marker>
              )
            })}

            {/* Blue polyline connecting all points */}
            {polylinePositions.length > 1 && (
              <Polyline
                positions={polylinePositions}
                color="#1B4FD8"
                weight={3}
                opacity={0.85}
              />
            )}
          </MapContainer>
        </div>

        {hasSearched && (
          <div className="loc-results">
            <button
              className="loc-total-bar"
              onClick={() => setResultsOpen((open) => !open)}
            >
              <span>Total Points : {routePoints.length}</span>
              {resultsOpen ? <MdKeyboardArrowDown size={20} /> : <MdKeyboardArrowUp size={20} />}
            </button>

            {resultsOpen && (
              routePoints.length > 0 ? (
                <div className="loc-list">
                  {routePoints.map((point, index) => (
                    <div key={point.LocationId || index} className="loc-list-item">
                      <div className="loc-list-avatar">
                        {point.FullName?.charAt(0).toUpperCase()}
                      </div>
                      <div className="loc-list-info">
                        <span className="loc-list-name">{point.FullName}</span>
                        <span className="loc-list-coords">
                          <MdLocationOn size={12} style={{ color: '#1B4FD8' }} />
                          {formatCoords(point.Latitude, point.Longitude)}
                        </span>
                        <span className="loc-list-time">
                          <MdAccessTime size={12} style={{ color: '#9CA3AF' }} />
                          {formatDateTime(point.RecordedAt)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="loc-empty">
                  <p>No location history found for this date range.</p>
                </div>
              )
            )}
          </div>
        )}
      </div>

      <BottomNav />
    </div>
  )
}

export default LocationHistoryScreen