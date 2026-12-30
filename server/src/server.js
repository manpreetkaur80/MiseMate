import http from 'node:http';
import app from './app.js';
import { env, assertEnv } from './config/env.js';
import { connectDb } from './config/db.js';
import { initSocket } from './shared/services/socket.service.js';
import { startExpiryJob } from './modules/waste-plus/expiry.job.js';

assertEnv();
await connectDb();
startExpiryJob();
const server = http.createServer(app);
initSocket(server, env.clientUrl);
server.listen(env.port, () => console.log(`API on http://localhost:${env.port}`));
