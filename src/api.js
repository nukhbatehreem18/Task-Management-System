const BASE_URL = "http://localhost:4000/api";

function getToken() {
  return localStorage.getItem("taskflow_token");
}

async function request(path, options = {}) {
  const token = getToken();
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  register: (name, email, password) => request("/auth/register", { method: "POST", body: { name, email, password } }),
  login: (email, password) => request("/auth/login", { method: "POST", body: { email, password } }),
  me: () => request("/auth/me"),

  getUsers: () => request("/users"),
  changeRole: (id, role) => request(`/users/${id}/role`, { method: "PUT", body: { role } }),
  removeUser: (id) => request(`/users/${id}`, { method: "DELETE" }),

  getTasks: () => request("/tasks"),
  createTask: (task) => request("/tasks", { method: "POST", body: task }),
  updateTask: (id, patch) => request(`/tasks/${id}`, { method: "PUT", body: patch }),
  deleteTask: (id) => request(`/tasks/${id}`, { method: "DELETE" }),
  addComment: (id, text) => request(`/tasks/${id}/comments`, { method: "POST", body: { text } }),
};

export function saveToken(token) {
  localStorage.setItem("taskflow_token", token);
}
export function clearToken() {
  localStorage.removeItem("taskflow_token");
}
export { getToken };
