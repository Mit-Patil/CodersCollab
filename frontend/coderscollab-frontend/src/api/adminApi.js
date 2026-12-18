import { API_URL } from '../config';
import axios from 'axios';

const BASE_URL = `${API_URL}/api/admin`;

const getAuthHeader = (token) => ({
    headers: { Authorization: `Bearer ${token}` }
});

// ── Dashboard ──────────────────────────────────────
export const getDashboardStats = async (token) => {
    const res = await axios.get(
        `${BASE_URL}/stats`, getAuthHeader(token));
    return res.data;
};

// ── Users ──────────────────────────────────────────
export const getAdminUsers = async (
        token, search = '', page = 0) => {
    const res = await axios.get(`${BASE_URL}/users`, {
        ...getAuthHeader(token),
        params: { search, page }
    });
    return res.data;
};

export const banUser = async (token, userId, reason, bannedUntil) => {
    const res = await axios.post(
        `${BASE_URL}/users/${userId}/ban`,
        { reason, bannedUntil },
        { headers: { Authorization: `Bearer ${token}` }}
    );
    return res.data;
};

export const unbanUser = async (token, userId) => {
    const res = await axios.post(
        `${BASE_URL}/users/${userId}/unban`,
        {}, getAuthHeader(token));
    return res.data;
};

export const toggleVerified = async (token, userId) => {
    const res = await axios.post(
        `${BASE_URL}/users/${userId}/verify`,
        {}, getAuthHeader(token));
    return res.data;
};

export const deleteAdminUser = async (token, userId) => {
    await axios.delete(
        `${BASE_URL}/users/${userId}`,
        getAuthHeader(token));
};

// ── Posts ──────────────────────────────────────────
export const getAdminPosts = async (
        token, search, filter, page,
        type = '', stack = '') => {
    const res = await axios.get(`${BASE_URL}/posts`, {
        headers: { Authorization: `Bearer ${token}` },
        params: { search, filter, page,
            type: type || undefined,
            stack: stack || undefined }
    });
    return res.data;
};

export const togglePinPost = async (token, postId) => {
    const res = await axios.post(
        `${BASE_URL}/posts/${postId}/pin`,
        {}, getAuthHeader(token));
    return res.data;
};

export const toggleFeaturePost = async (token, postId) => {
    const res = await axios.post(
        `${BASE_URL}/posts/${postId}/feature`,
        {}, getAuthHeader(token));
    return res.data;
};

export const deleteAdminPost = async (token, postId) => {
    await axios.delete(
        `${BASE_URL}/posts/${postId}`,
        getAuthHeader(token));
};

// ── Comments ───────────────────────────────────────
export const getAdminComments = async (
        token, search = '', page = 0) => {
    const res = await axios.get(`${BASE_URL}/comments`, {
        ...getAuthHeader(token),
        params: { search, page }
    });
    return res.data;
};

export const deleteAdminComment = async (
        token, commentId) => {
    await axios.delete(
        `${BASE_URL}/comments/${commentId}`,
        getAuthHeader(token));
};

// ── Groups ─────────────────────────────────────────
export const getAdminGroups = async (
        token, search = '', page = 0) => {
    const res = await axios.get(`${BASE_URL}/groups`, {
        ...getAuthHeader(token),
        params: { search, page }
    });
    return res.data;
};

export const deleteAdminGroup = async (token, groupId) => {
    await axios.delete(
        `${BASE_URL}/groups/${groupId}`,
        getAuthHeader(token));
};

// ── Reports ────────────────────────────────────────
export const submitReport = async (token, data) => {
    const res = await axios.post(
        `${BASE_URL}/reports`, data,
        getAuthHeader(token));
    return res.data;
};

export const getReports = async (token, status = '') => {
    const res = await axios.get(`${BASE_URL}/reports`, {
        ...getAuthHeader(token),
        params: { status }
    });
    return res.data;
};

export const resolveReport = async (token, reportId, action, adminNote) => {
    const res = await axios.post(
        `${BASE_URL}/reports/${reportId}/resolve`,
        { action, adminNote },
        { headers: { Authorization: `Bearer ${token}` }}
    );
    return res.data;
};

// ── Announcements ──────────────────────────────────
export const sendAnnouncement = async (
        token, title, content) => {
    const res = await axios.post(
        `${BASE_URL}/announcements`,
        { title, content },
        getAuthHeader(token));
    return res.data;
};

export const getAnnouncements = async (token) => {
    const res = await axios.get(
        `${BASE_URL}/announcements`,
        getAuthHeader(token));
    return res.data;
};