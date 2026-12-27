import { useState, useEffect } from "react";

const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000";

export default function useAuth() {

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem("krikbuzz_user")
      );
    } catch {
      return null;
    }
  });

  const [token, setToken] = useState(
    () => localStorage.getItem("krikbuzz_token")
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function authenticate(mode, credentials) {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(
        `${API_URL}/api/auth/${mode}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(credentials)
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Authentication failed"
        );
      }

      localStorage.setItem(
        "krikbuzz_token",
        data.token
      );

      localStorage.setItem(
        "krikbuzz_user",
        JSON.stringify(data.user)
      );

      setToken(data.token);
      setUser(data.user);

      return true;

    } catch (err) {
      setError(err.message);
      return false;

    } finally {
      setLoading(false);
    }
  }

  function logout() {
    localStorage.removeItem("krikbuzz_token");
    localStorage.removeItem("krikbuzz_user");

    setToken(null);
    setUser(null);
    setError(null);
  }

  useEffect(() => {
    if (!token) return;

    const controller = new AbortController();

    fetch(`${API_URL}/api/auth/me`, {
      headers: {
        Authorization: `Bearer ${token}`
      },
      signal: controller.signal
    })
      .then(response => {
        if (
          response.status === 401 ||
          response.status === 403
        ) {
          localStorage.removeItem("krikbuzz_token");
          localStorage.removeItem("krikbuzz_user");
          setToken(null);
          setUser(null);
        }
      })
      .catch(() => {
        // Preserve session during temporary network errors
      });

    return () => controller.abort();

  }, [token]);

  return {
    user,
    token,
    loading,
    error,
    authenticate,
    logout
  };
}