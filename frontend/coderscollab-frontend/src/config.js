// The only place that knows where the backend is.
// Local dev: port 8080. Production build: same address as the page.
export const API_URL = process.env.REACT_APP_API_URL
    ?? (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:8080');

// Uploaded files: Cloudinary gives a full https address, local dev a path on the backend.
export const asset = (u) => (!u || /^https?:\/\//.test(u) ? u : `${API_URL}${u}`);
