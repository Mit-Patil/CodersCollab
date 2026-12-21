// Reads the expiry time inside a JWT. The server still checks the signature on every request;
// this only lets the browser skip the login page when the saved token is clearly still valid.
export function isTokenValid(token) {
    if (!token) return false;
    try {
        const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
        return !payload.exp || payload.exp * 1000 > Date.now() + 5000;
    } catch {
        return false;
    }
}
