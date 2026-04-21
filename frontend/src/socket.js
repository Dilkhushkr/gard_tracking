import { io } from "socket.io-client";

const BACKEND =  "http://localhost:4000";

const socket = io(BACKEND, {
  transports: ["websocket", "polling"],
  autoConnect: true,
});

export default socket;