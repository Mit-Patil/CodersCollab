import { API_URL } from '../config';
// FILE: src/api/portfolioApi.js

import axios from 'axios';

const BASE = `${API_URL}/api/portfolio`;

const auth = (token) => ({
    headers: { Authorization: `Bearer ${token}` }
});

// ── Owner ──────────────────────────────────────────────────

export const getMyProjects = async (token) => {
    const res = await axios.get(`${BASE}/my`, auth(token));
    return res.data;
};

export const createProject = async (token, data) => {
    const res = await axios.post(BASE, data, auth(token));
    return res.data;
};

export const updateProject = async (token, id, data) => {
    const res = await axios.put(`${BASE}/${id}`, data, auth(token));
    return res.data;
};

export const deleteProject = async (token, id) => {
    await axios.delete(`${BASE}/${id}`, auth(token));
};

export const togglePublish = async (token, id) => {
    const res = await axios.patch(`${BASE}/${id}/publish`, {}, auth(token));
    return res.data;
};

// ── Public ──────────────────────────────────────────────────

export const getPublicPortfolio = async (username) => {
    const res = await axios.get(`${BASE}/user/${username}`);
    return res.data;
};