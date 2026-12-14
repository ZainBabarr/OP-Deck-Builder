// All calls to the Express backend live here.
const API = import.meta.env.VITE_API_URL || "";

async function request(path, options = {}) {
  const res = await fetch(`${API}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || "Request failed"), { data });
  return data;
}

export const getLeaders = () => request("/api/leaders");
export const getUsage = () => request("/api/usage");
export const getDeck = (id) => request(`/api/decks/${encodeURIComponent(id)}`);
export const createDeck = (leaderCode, prompt) =>
  request("/api/decks", { method: "POST", body: JSON.stringify({ leaderCode, prompt }) });
export const cardImage = (code) => `${API}/api/card-image/${encodeURIComponent(code)}`;
