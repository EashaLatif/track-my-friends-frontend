import { useEffect, useState, useRef } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import { useSelector } from 'react-redux'
import {
  saveLocationApi,
  getSharedFriendsLatestLocationsApi,
  radiusAlertApi,
} from '../../api/authApi'
import { isWithinRadius } from '../../utils/mapHelper'
import BottomNav from '../../components/common/BottomNav'
import './map.css'

const GEOFENCE_RADIUS_METERS = 500

// Fix Leaflet default marker icons (Vite issue)
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconUrl:       'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl:     'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

// Blue pin — my own location (draggable)
const myIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-blue.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34],
})

// Red pin — friends' locations
const friendIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34],
})

// Purple pin — geofence center (user-placed, draggable)
const geofenceIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-violet.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34],
})

// Flies to my location only once on first load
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

// Listens for a map click while "placing" mode is on → sets the geofence center
const GeofencePlacer = ({ placing, onPlace }) => {
  useMapEvents({
    click(e) {
      if (!placing) return
      onPlace({ lat: e.latlng.lat, lng: e.latlng.lng })
    },
  })
  return null
}

const DEFAULT_CENTER = [33.6844, 73.0479]

// Radius options for "my location" circle (in meters)
const MY_RADIUS_OPTIONS = [
  { label: '50m',  value: 50   },
  { label: '100m', value: 100  },
  { label: '200m', value: 200  },
  { label: '500m', value: 500  },
  { label: '1km',  value: 1000 },
]

const MapScreen = () => {
  const { userId } = useSelector((state) => state.auth)
  const geofenceStorageKey = `geofence_${userId}`

  const [myLocation,     setMyLocation]     = useState(null)
  const [locationError,  setLocationError]  = useState(false)
  const [friendsList,    setFriendsList]    = useState([])
  const [geofenceAlert,  setGeofenceAlert]  = useState(null) // { name, time } | null

  // { lat, lng } | null — loaded once from localStorage so it survives
  // page refresh / logging back in as the same user
  const [geofenceCenter, setGeofenceCenter] = useState(() => {
    if (!userId) return null
    try {
      const saved = localStorage.getItem(`geofence_${userId}`)
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })
  const [placingGeofence, setPlacingGeofence] = useState(false) // true while waiting for the next map tap

  // Radius circle drawn around MY OWN live location (blue pin) — independent of geofencing
  const [myRadius, setMyRadius] = useState(null)

  const watchIdRef  = useRef(null)
  const lastSaveRef = useRef(0)
  const myMarkerRef = useRef(null)   // ref for draggable blue pin
  const insideRadiusRef = useRef(new Set()) // friend ids currently inside the geofence

  useEffect(() => {
    startWatchingLocation()
    loadFriends()

    // Poll friends every 5 seconds — pins auto-update when friend moves
    const interval = setInterval(loadFriends, 5000)

    return () => {
      clearInterval(interval)
      if (watchIdRef.current !== null)
        navigator.geolocation.clearWatch(watchIdRef.current)
    }
  }, [])

  // ── Persist the geofence circle for this user whenever it changes ───────
  useEffect(() => {
    if (!userId) return
    if (geofenceCenter) {
      localStorage.setItem(geofenceStorageKey, JSON.stringify(geofenceCenter))
    } else {
      localStorage.removeItem(geofenceStorageKey)
    }
  }, [geofenceCenter, userId])

  // ── Watch my own GPS position ────────────────────────────────────────────
  const startWatchingLocation = () => {
    if (!navigator.geolocation) { setLocationError(true); return }
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = pos.coords.latitude
        const lng = pos.coords.longitude
        setMyLocation({ lat, lng })
        setLocationError(false)

        // Save to DB every 10 seconds automatically
        const now = Date.now()
        if (now - lastSaveRef.current >= 10000) {
          lastSaveRef.current = now
          saveLocationApi({ UserId: userId, Latitude: lat, Longitude: lng })
            .catch((e) => console.error('Auto location save failed:', e))
        }
      },
      () => setLocationError(true),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    )
  }

  // ── Load all friends latest locations ────────────────────────────────────
  const loadFriends = async () => {
    try {
      const res = await getSharedFriendsLatestLocationsApi(userId)
      const valid = res.data.filter(
        (f) => f.Locations && f.Locations.Latitude && f.Locations.Longitude
      )
      setFriendsList(valid)
    } catch {
      // 400 = no active sharing — normal, just empty list
      setFriendsList([])
    }
  }

  // ── Geofencing: check every friend against the user-placed 500m circle ──
  // Only fires on the OUTSIDE → INSIDE transition, so a friend sitting
  // inside the circle for several poll cycles doesn't spam alerts.
  useEffect(() => {
    if (!geofenceCenter || friendsList.length === 0) return

    friendsList.forEach((friend) => {
      const friendId = friend.Receiverid
      const inside = isWithinRadius(
        geofenceCenter.lat,
        geofenceCenter.lng,
        parseFloat(friend.Locations.Latitude),
        parseFloat(friend.Locations.Longitude),
        GEOFENCE_RADIUS_METERS
      )

      const wasInside = insideRadiusRef.current.has(friendId)

      if (inside && !wasInside) {
        // Just entered — show alert + persist notification for connections
        insideRadiusRef.current.add(friendId)
        setGeofenceAlert({ name: friend.FullName, time: new Date().toISOString() })
        radiusAlertApi(friendId).catch((e) =>
          console.error('Failed to send radius alert:', e)
        )
      } else if (!inside && wasInside) {
        // Left the radius — reset so a future re-entry can alert again
        insideRadiusRef.current.delete(friendId)
      }
    })
  }, [geofenceCenter, friendsList])

  // ── Geofence placement ────────────────────────────────────────────────
  const handlePlaceGeofence = (latlng) => {
    setGeofenceCenter(latlng)
    setPlacingGeofence(false)
    insideRadiusRef.current.clear() // moved circle → re-evaluate everyone fresh
  }

  const handleGeofenceMarkerDragEnd = (e) => {
    const { lat, lng } = e.target.getLatLng()
    setGeofenceCenter({ lat, lng })
    insideRadiusRef.current.clear()
  }

  const handleClearGeofence = () => {
    setGeofenceCenter(null)
    setPlacingGeofence(false)
    insideRadiusRef.current.clear()
  }

  // ── My blue pin drag end ─────────────────────────────────────────────────
  // When I drag my pin → saves new location to DB
  // Friends' maps will pick it up via polling → my red pin moves on their map
  const handleMyPinDragEnd = async () => {
    const marker = myMarkerRef.current
    if (!marker) return

    const { lat, lng } = marker.getLatLng()

    // Update local state — my pin stays at dragged position
    setMyLocation({ lat, lng })

    // Save dragged position to DB
    try {
      await saveLocationApi({ UserId: userId, Latitude: lat, Longitude: lng })
      console.log('✅ Dragged location saved:', lat, lng)
    } catch (err) {
      console.error('❌ Failed to save dragged location:', err)
    }
  }

  return (
    <div className="map-screen">

      {/* Radius selector — draws a circle around MY OWN live location */}
      <div className="my-radius-controls">
        {MY_RADIUS_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            className={`radius-btn ${myRadius === opt.value ? 'radius-btn-active' : ''}`}
            onClick={() => setMyRadius(opt.value)}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Single full-screen map */}
      <MapContainer
        center={DEFAULT_CENTER}
        zoom={13}
        className="leaflet-map"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* Fly to my location on first load */}
        <FlyToMyLocation location={myLocation} />

        {/* Listens for a tap anywhere on the map while placing mode is on */}
        <GeofencePlacer placing={placingGeofence} onPlace={handlePlaceGeofence} />

        {/* 500m geofence radius — centered wherever the user tapped/dragged it */}
        {geofenceCenter && (
          <>
            <Circle
              center={[geofenceCenter.lat, geofenceCenter.lng]}
              radius={GEOFENCE_RADIUS_METERS}
              pathOptions={{ color: '#1B4FD8', fillColor: '#1B4FD8', fillOpacity: 0.12 }}
            />
            <Marker
              position={[geofenceCenter.lat, geofenceCenter.lng]}
              icon={geofenceIcon}
              draggable={true}
              eventHandlers={{ dragend: handleGeofenceMarkerDragEnd }}
            >
              <Popup>🎯 Geofence center — drag to move</Popup>
            </Marker>
          </>
        )}

        {/* My own live-location radius circle (50m/100m/200m/500m/1km) */}
        {myLocation && myRadius && (
          <Circle
            center={[myLocation.lat, myLocation.lng]}
            radius={myRadius}
            pathOptions={{ color: '#16A34A', fillColor: '#16A34A', fillOpacity: 0.15 }}
          />
        )}

        {/* MY pin — BLUE, DRAGGABLE */}
        {myLocation && (
          <Marker
            position={[myLocation.lat, myLocation.lng]}
            icon={myIcon}
            draggable={true}
            ref={myMarkerRef}
            eventHandlers={{ dragend: handleMyPinDragEnd }}
          >
            <Popup>📍 You — drag to update your location</Popup>
          </Marker>
        )}

        {/* ALL FRIENDS — RED pins, auto-update every 5 seconds */}
        {friendsList.map((friend) => (
          <Marker
            key={friend.Receiverid}
            position={[
              parseFloat(friend.Locations.Latitude),
              parseFloat(friend.Locations.Longitude),
            ]}
            icon={friendIcon}
          >
            <Popup>👤 {friend.FullName}</Popup>
          </Marker>
        ))}
      </MapContainer>

      {/* Geofence controls — set the circle anywhere on the map */}
      <div className="geofence-controls">
        {!placingGeofence ? (
          <button className="geofence-btn" onClick={() => setPlacingGeofence(true)}>
            🎯 {geofenceCenter ? 'Move Geofence' : 'Set Geofence'}
          </button>
        ) : (
          <div className="geofence-hint">Tap anywhere on the map to place the circle</div>
        )}
        {geofenceCenter && !placingGeofence && (
          <button className="geofence-btn geofence-btn-clear" onClick={handleClearGeofence}>
            ✕ Clear
          </button>
        )}
      </div>

      {/* Location denied overlay */}
      {locationError && (
        <div className="location-error-overlay">
          <div className="location-error-card">
            <div className="error-icon">📍</div>
            <h3>Location Access Needed</h3>
            <p>Please allow location so your position shows on the map.</p>
            <button onClick={startWatchingLocation}>Enable Location</button>
          </div>
        </div>
      )}

      {/* Friend Alert — shown once when a friend crosses into the radius */}
      {geofenceAlert && (
        <div className="geofence-overlay">
          <div className="geofence-card">
            <h3>🔔 Friend Alert</h3>
            <p>{geofenceAlert.name} entered inside 500 meter radius.</p>
            <span className="geofence-time">Time: {geofenceAlert.time}</span>
            <button onClick={() => setGeofenceAlert(null)}>OK</button>
          </div>
        </div>
      )}

      <BottomNav />
    </div>
  )
}

export default MapScreen