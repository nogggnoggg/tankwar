import { createRealtimeServer } from "./realtime";

const server = createRealtimeServer();

server
  .listen()
  .then((result) => {
    console.log(`TankWar realtime server listening at ${result.url}`);
  })
  .catch((error: unknown) => {
    console.error("Failed to start TankWar realtime server", error);
    process.exitCode = 1;
  });

const shutdown = async () => {
  await server.close();
  process.exit(0);
};

process.once("SIGINT", () => {
  void shutdown();
});

process.once("SIGTERM", () => {
  void shutdown();
});
