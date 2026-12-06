import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  timeout: 250000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("resux_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("resux_token");
      window.dispatchEvent(new Event("resux:unauthorized"));
    }
    const message =
      error.response?.data?.error ||
      error.message ||
      "Something went wrong. Please try again.";
    return Promise.reject(new Error(message));
  }
);

export const triggerPdfDownload = (blobData, filename) => {
  const url = window.URL.createObjectURL(new Blob([blobData], { type: "application/pdf" }));
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};

export const authApi = {
  register: (payload) => api.post("/auth/register", payload).then((r) => r.data),
  login: (payload) => api.post("/auth/login", payload).then((r) => r.data),
  getMe: () => api.get("/auth/me").then((r) => r.data),
  updatePreferences: (payload) => api.patch("/auth/preferences", payload).then((r) => r.data),
};

export const resumeApi = {
  list: () => api.get("/resumes").then((r) => r.data),
  get: (id) => api.get(`/resumes/${id}`).then((r) => r.data),
  create: (payload) => api.post("/resumes", payload).then((r) => r.data),
  update: (id, payload) => api.put(`/resumes/${id}`, payload).then((r) => r.data),
  duplicate: (id) => api.post(`/resumes/${id}/duplicate`).then((r) => r.data),
  remove: (id) => api.delete(`/resumes/${id}`).then((r) => r.data),
  exportPdf: async (resume) => {
    const res = await api.post(
      "/resumes/export-pdf",
      { resume },
      { responseType: "blob" }
    );
    const slug = (resume.personalInfo?.fullName || resume.title || "resume")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    triggerPdfDownload(res.data, `${slug || "resume"}.pdf`);
  },
};

export const coverLetterApi = {
  list: () => api.get("/cover-letters").then((r) => r.data),
  get: (id) => api.get(`/cover-letters/${id}`).then((r) => r.data),
  create: (payload) => api.post("/cover-letters", payload).then((r) => r.data),
  update: (id, payload) => api.put(`/cover-letters/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/cover-letters/${id}`).then((r) => r.data),
  exportPdf: async (letter) => {
    const res = await api.post("/cover-letters/export-pdf", letter, {
      responseType: "blob",
    });
    const slug = (letter.title || letter.companyName || "cover-letter")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    triggerPdfDownload(res.data, `${slug || "cover-letter"}.pdf`);
  },
};

export const aiApi = {
  status: () => api.get("/ai/status").then((r) => r.data),
  generateSummary: (payload) => api.post("/ai/summary", payload).then((r) => r.data),
  enhanceBullets: (payload) => api.post("/ai/bullets", payload).then((r) => r.data),
  generateProjectBullets: (payload) =>
    api.post("/ai/project-bullets", payload).then((r) => r.data),
  suggestSkills: (payload) => api.post("/ai/skills", payload).then((r) => r.data),
  generateDraft: (payload) => api.post("/ai/draft", payload).then((r) => r.data),
  matchJobDescription: (payload) => api.post("/ai/job-match", payload).then((r) => r.data),
  scoreResume: (payload) => api.post("/ai/score", payload).then((r) => r.data),
  generateCoverLetter: (payload) => api.post("/ai/cover-letter", payload).then((r) => r.data),
};

export default api;
