import { useEffect, useState } from "react";
import { usersApi } from "../api/usersApi.js";

export function useUserSearch() {
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const searchTerm = query.trim();
    if (searchTerm.length < 2) {
      setUsers([]);
      setLoading(false);
      setError("");
      return undefined;
    }

    let active = true;
    setLoading(true);
    setError("");
    const timeoutId = window.setTimeout(() => {
      usersApi.search(searchTerm)
        .then(({ users: results }) => {
          if (active) setUsers(results);
        })
        .catch((searchError) => {
          if (active) {
            setUsers([]);
            setError(searchError.message);
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 280);

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
    };
  }, [query, retryCount]);

  function retry() {
    setRetryCount((count) => count + 1);
  }

  return { query, setQuery, users, loading, error, retry };
}
