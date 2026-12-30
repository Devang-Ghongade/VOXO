import { createContext, useContext, useEffect, useState } from "react";
import { io } from "socket.io-client";
import { API_ORIGIN } from "../api/apiConfig.js";
import { useAuth } from "./AuthContext.jsx";

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { user } = useAuth();
  const [connection, setConnection] = useState({
    socket: null,
    connected: false,
    error: ""
  });

  useEffect(() => {
    if (!user?.id) {
      setConnection({ socket: null, connected: false, error: "" });
      return undefined;
    }

    const socket = io(API_ORIGIN, {
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: Infinity
    });

    const onConnect = () => setConnection({ socket, connected: true, error: "" });
    const onDisconnect = () => setConnection((current) => ({ ...current, connected: false }));
    const onConnectError = (error) => setConnection((current) => ({
      ...current,
      connected: false,
      error: error.message || "Unable to connect to messaging"
    }));

    setConnection({ socket, connected: socket.connected, error: "" });
    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onConnectError);

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onConnectError);
      socket.disconnect();
    };
  }, [user?.id]);

  return (
    <SocketContext.Provider value={connection}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const context = useContext(SocketContext);
  if (!context) throw new Error("useSocket must be used inside SocketProvider");
  return context;
}
