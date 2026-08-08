import { createSlice } from '@reduxjs/toolkit'

// On page refresh, check if userId exists in localStorage
const initialState = {
  userId: localStorage.getItem('userId')
    ? parseInt(localStorage.getItem('userId'))
    : null,
  isAuthenticated: !!localStorage.getItem('userId'),
  loading: false,
  error: null,
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setLoading: (state, action) => {
      state.loading = action.payload
    },
    setError: (state, action) => {
      state.error = action.payload
      state.loading = false
    },
    loginSuccess: (state, action) => {
      // action.payload = UserId returned from backend
      state.userId = action.payload
      state.isAuthenticated = true
      state.loading = false
      state.error = null
      localStorage.setItem('userId', action.payload)
    },
    logout: (state) => {
      state.userId = null
      state.isAuthenticated = false
      localStorage.removeItem('userId')
    },
  },
})

export const { setLoading, setError, loginSuccess, logout } = authSlice.actions
export default authSlice.reducer