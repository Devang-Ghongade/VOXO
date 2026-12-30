import { createServer } from "node:http";
import { app } from "./app.js";
import { connectDatabase } from "./config/database.js";
import { env } from "./config/env.js";
import { createSocketServer } from "./realtime/socketServer.js";

await connectDatabase();

const server = createServer(app);
const io = createSocketServer(server);
app.set("io", io);

server.listen(env.PORT, () => {
  console.info(`API listening on port ${env.PORT}`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    io.close(async () => {
      const mongoose = await import("mongoose");
      await mongoose.default.disconnect();
      process.exit(0);
    });
  });
}
