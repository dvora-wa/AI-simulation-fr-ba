import axios from 'axios';

// ─── כתובת הבסיס של הBackend ────────────────────────────────────────────────
// כל הקריאות יתחילו מכאן אוטומטית
// בפיתוח: http://localhost:3000
// בייצור: כתובת השרת האמיתי
const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL ?? 'http://localhost:3000'}/api/v1`,
  headers: {
    'Content-Type': 'application/json',
  },
});

export default api;
