import axios from 'axios'

const api = axios.create({
  headers: { 'Content-Type': 'application/json' },
})

// Auth
export const signupApi = (data) => api.post('/api/Users/Signup', data)
export const loginApi  = (data) => api.post('/api/Users/Login', data)

// Location
export const saveLocationApi = (data) =>
  api.post('/api/Users/UserLocationHistory', data)

// Friends Screen
export const fetchAllUsersApi = () => api.get('/api/Users/FetchFriends')

// Send request
export const sendRequestApi = (data) => api.post('/api/Users/SendRequest', data)

// Notifications
export const getRequestsApi = (receiverId) =>
  api.get('/api/Users/GetLocationRequests?receiverId=' + receiverId)

export const getMySentRequestsApi = (senderId) =>
  api.get('/api/Users/GetMySentRequests?senderId=' + senderId)

export const updateRequestStatusApi = (data) =>
  api.post('/api/Users/UpdateLocationRequestStatus', data)

// Map Screen
export const getSharedFriendsLatestLocationsApi = (senderId) =>
  api.get('/api/Users/GetSharedFrindsLatestLocations?senderId=' + senderId)

// Profile Screen
export const getUserProfileApi = (userId) =>
  api.get('/api/Users/GetUserProfile?userId=' + userId)

export const uploadProfileImageApi = (userId, file) => {
  const formData = new FormData()
  formData.append('file', file)
  return axios.post('/api/Users/UploadProfileImage?userId=' + userId, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
}

// Location History Screen
// GET /api/Users/GetSharedFriends?userId=X
// Returns: [{ UserId, FullName }]
export const getSharedFriendsApi = (userId) =>
  api.get('/api/Users/GetSharedFriends?userId=' + userId)

// GET /api/Users/GetFriendRoute?userId=X&friendId=Y&startDate=Z&endDate=W
// Returns: [{ LocationId, UserId, FullName, Latitude, Longitude, RecordedAt }]
export const getFriendRouteApi = (userId, friendId, startDate, endDate, startTime, endTime) => {
  let url =
    '/api/Users/GetFriendRoute?userId=' + userId +
    '&friendId=' + friendId +
    '&startDate=' + startDate +
    '&endDate=' + endDate
  if (startTime) url += '&startTime=' + startTime
  if (endTime)   url += '&endTime=' + endTime
  return api.get(url)
}

// Geofencing
// POST /api/Users/RadiusAlert?userId=X
// Notifies everyone connected to X that X entered inside the 500m radius
export const radiusAlertApi = (userId) =>
  api.post('/api/Users/RadiusAlert?userId=' + userId)

// GET /api/Users/GetGenfencingNotification?userId=X
// Returns: [{ NotificationId, UserId, Title, Message, IsRead, CreatedAt }]
export const getGeofencingNotificationApi = (userId) =>
  api.get('/api/Users/GetGenfencingNotification?userId=' + userId)