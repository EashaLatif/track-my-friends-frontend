import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSelector } from 'react-redux'
import {
  MapContainer, TileLayer, Marker, Popup, Circle, useMap
} from 'react-leaflet'
import L from 'leaflet'
import { MdArrowBack, MdNotifications } from 'react-icons/md'
import {
  getSharedFriendsLatestLocationsApi,
  radiusAlertApi,
  getGeofencingNotificationsApi,
} from '../../api/authApi'
import BottomNav from '../../components/common/BottomNav'
import './geofence.css'

// ── Fix Leaflet icons ─────────────────────────────────────────────────────────
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconUrl:       'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl:     'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

const myIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-blue.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34],
})

const friendIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34],
})

// Geofence radius in meters
const RADIUS = 500

// ── Haversine formula — distance in meters between two GPS points ─────────────
const haversineDistance = (lat1, lng1, lat2, lng2) => {
  const R = 6371000
  const toRad = (d) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

// Flies map to my location once
const FlyToMyLocation = ({ location }) => {
  const map     = useMap()
  const flewRef = useRef(false)
  useEffect(() => {
    if (location && !flewRef.current) {
      map.flyTo([location.lat, location.lng], 15)
      flewRef.current = true
    }
  }, [location, map])
  return null
}

const DEFAULT_CENTER = [33.6844, 73.0479]

const GeofenceScreen = () => {
  const [myLocation,     setMyLocation]     = useState(null)
  const [friendsList,    setFriendsList]    = useState([])
  const [alertInfo,      setAlertInfo]      = useState(null)   // friend who entered
  const [notifications,  setNotifications]  = useState([])
  const [showNotifications, setShowNotifications] = useState(false)

  // Refs — needed for accurate values inside setInterval callbacks
  const myLocationRef    = useRef(null)
  const insideFriendsRef = useRef(new Set()) // friendIds currently inside radius
  const watchIdRef       = useRef(null)

  const { userId } = useSelector((state) => state.auth)
  const navigate   = useNavigate()

  useEffect(() => {
    startWatchingLocation()
    loadFriendsAndCheck()
    loadNotifications()

    // Check geofence every 5 seconds
    const interval = setInterval(() => {
      loadFriendsAndCheck()
    }, 5000)

    return () => {
      clearInterval(interval)
      if (watchIdRef.current !== null)
        navigator.geolocation.clearWatch(watchIdRef.current)
    }
  }, [])

  // ── Watch my own GPS ─────────────────────────────────────────────────────────
  const startWatchingLocation = () => {
    if (!navigator.geolocation) return
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude }
        setMyLocation(loc)
        myLocationRef.current = loc // keep ref updated for interval
      },
      (err) => console.error('GPS error:', err),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    )
  }

  // ── Fetch friends and check geofence ─────────────────────────────────────────
  const loadFriendsAndCheck = async () => {
    try {
      const res = await getSharedFriendsLatestLocationsApi(userId)
      const valid = res.data.filter(
        (f) => f.Locations?.Latitude && f.Locations?.Longitude
      )
      setFriendsList(valid)
      checkGeofence(valid)
    } catch {
      setFriendsList([])
    }
  }

  // ── Geofence check — runs on every poll ──────────────────────────────────────
  const checkGeofence = async (friends) => {
    const myLoc = myLocationRef.current
    if (!myLoc) return // location not available yet

    for (const friend of friends) {
      const friendLat = parseFloat(friend.Locations.Latitude)
      const friendLng = parseFloat(friend.Locations.Longitude)

      const distance  = haversineDistance(myLoc.lat, myLoc.lng, friendLat, friendLng)
      const isInside  = distance <= RADIUS
      const wasInside = insideFriendsRef.current.has(friend.Receiverid)

      if (isInside && !wasInside) {
        // ── Friend just ENTERED the radius ──────────────────────────────────
        insideFriendsRef.current.add(friend.Receiverid)

        // Show alert popup
        setAlertInfo({
          name: friend.FullName,
          time: new Date().toISOString(),
        })

        // Save notification to DB via RadiusAlert API
        try {
          await radiusAlertApi(friend.Receiverid)
          loadNotifications() // refresh notification list
        } catch (err) {
          console.error('RadiusAlert failed:', err)
        }
      } else if (!isInside && wasInside) {
        // Friend left the radius
        insideFriendsRef.current.delete(friend.Receiverid)
      }
    }
  }

  // ── Load saved geofencing notifications ──────────────────────────────────────
  const loadNotifications = async () => {
    try {
      const res = await getGeofencingNotificationsApi(userId)
      setNotifications(res.data)
    } catch {
      setNotifications([])
    }
  }

  const formatTime = (dateStr) => {
    if (!dateStr) return ''
    return new Date(dateStr).toLocaleString('en-PK', {
      year: 'numeric', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    })
  }

  return (
    <div className="geofence-screen">

      {/* ── Header ───────────────────────────────────────────────────────────── */}
      <div className="geofence-header">
        <button className="back-btn" onClick={() => navigate('/map')}>
          <MdArrowBack size={22} />
        </button>
        <h2>Geofence Demo</h2>
        <button
          className="notif-btn"
          onClick={() => setShowNotifications(!showNotifications)}
        >
          <MdNotifications size={22} />
          {notifications.filter(n => !n.IsRead).length > 0 && (
            <span className="notif-dot">
              {notifications.filter(n => !n.IsRead).length}
            </span>
          )}
        </button>
      </div>

      {/* ── Map ──────────────────────────────────────────────────────────────── */}
      <div className="geofence-map-container">
        <MapContainer
          center={DEFAULT_CENTER}
          zoom={14}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <FlyToMyLocation location={myLocation} />

          {/* 500m geofence circle around my location */}
          {myLocation && (
            <Circle
              center={[myLocation.lat, myLocation.lng]}
              radius={RADIUS}
              pathOptions={{
                color:       '#2196F3',
                fillColor:   '#2196F3',
                fillOpacity: 0.12,
                weight:      2,
              }}
            />
          )}

          {/* My blue pin */}
          {myLocation && (
            <Marker position={[myLocation.lat, myLocation.lng]} icon={myIcon}>
              <Popup>📍 You are here</Popup>
            </Marker>
          )}

          {/* Friends red pins */}
          {friendsList.map((friend) => {
            const lat      = parseFloat(friend.Locations.Latitude)
            const lng      = parseFloat(friend.Locations.Longitude)
            const isInside = insideFriendsRef.current.has(friend.Receiverid)
            return (
              <Marker
                key={friend.Receiverid}
                position={[lat, lng]}
                icon={friendIcon}
              >
                <Popup>
                  <strong>👤 {friend.FullName}</strong><br />
                  {isInside
                    ? '✅ Inside 500m radius'
                    : '❌ Outside radius'}
                </Popup>
              </Marker>
            )
          })}
        </MapContainer>

        {/* Radius label */}
        {myLocation && (
          <div className="radius-label">📍 500m Radius</div>
        )}
      </div>

      {/* ── Notifications panel (toggled) ─────────────────────────────────────── */}
      {showNotifications && (
        <div className="notif-panel">
          <div className="notif-panel-header">
            <span>Geofence Alerts</span>
            <button onClick={() => setShowNotifications(false)}>✕</button>
          </div>
          <div className="notif-panel-list">
            {notifications.length === 0 ? (
              <p className="notif-empty">No alerts yet</p>
            ) : (
              notifications.map((n) => (
                <div key={n.NotificationId} className="notif-item">
                  <span className="notif-icon">🔔</span>
                  <div className="notif-text">
                    <span className="notif-title">{n.Title}</span>
                    <span className="notif-msg">{n.Message}</span>
                    <span className="notif-time">{formatTime(n.CreatedAt)}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ── Friend Alert Modal ────────────────────────────────────────────────── */}
      {alertInfo && (
        <div className="alert-overlay">
          <div className="alert-card">
            <div className="alert-bell">🔔</div>
            <h3 className="alert-title">Friend Alert</h3>
            <p className="alert-msg">
              {alertInfo.name} entered inside {RADIUS} meter radius.
            </p>
            <p className="alert-time">Time: {alertInfo.time}</p>
            <button
              className="alert-ok-btn"
              onClick={() => setAlertInfo(null)}
            >
              OK
            </button>
          </div>
        </div>
      )}

      <BottomNav />
    </div>
  )
}

export default GeofenceScreen