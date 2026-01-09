// src/redux/authSlice.js
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";

const BASE_URL = import.meta.env.VITE_BASE_URL;

/* ============================
   LOGIN
============================ */
export const loginUser = createAsyncThunk(
  "auth/loginUser",
  async ({ emailOrPhone, password }, { rejectWithValue }) => {
    try {
      const res = await fetch(`${BASE_URL}/api/customers/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: emailOrPhone,
          password,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Login failed");
      }

      return data; // { token, user }
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

/* ============================
   FETCH PROFILE
============================ */
export const fetchProfile = createAsyncThunk(
  "auth/fetchProfile",
  async (_, { getState, rejectWithValue, dispatch }) => {
    const token =
      getState().auth.token || localStorage.getItem("token");

    if (!token) {
      dispatch(logout());
      return rejectWithValue("No token found");
    }

    try {
      const res = await fetch(`${BASE_URL}/api/customers/profile`, {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      // ❗ Handle expired token
      if (res.status === 401) {
        dispatch(logout());
        return rejectWithValue("Session expired. Please login again.");
      }

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Failed to fetch profile");
      }

      // backend might return { user } or direct user
      return data.user || data;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

/* ============================
   SLICE
============================ */
const authSlice = createSlice({
  name: "auth",
  initialState: {
    user: null,
    token: localStorage.getItem("token") || null,
    loading: false,
    error: null,
  },
  reducers: {
    logout: (state) => {
      state.user = null;
      state.token = null;
      state.error = null;
      localStorage.removeItem("token");
      localStorage.removeItem("user");
    },
  },
  extraReducers: (builder) => {
    builder

      /* ===== LOGIN ===== */
      .addCase(loginUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.user;
        state.token = action.payload.token;

        localStorage.setItem("token", action.payload.token);
        localStorage.setItem(
          "user",
          JSON.stringify(action.payload.user)
        );
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      /* ===== FETCH PROFILE ===== */
      .addCase(fetchProfile.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchProfile.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload;

        // keep user fresh
        localStorage.setItem(
          "user",
          JSON.stringify(action.payload)
        );
      })
      .addCase(fetchProfile.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { logout } = authSlice.actions;
export default authSlice.reducer;
