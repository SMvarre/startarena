// Run the whole site locally: `npm install` then `npm run dev`, open http://localhost:3000
import express from 'express';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import app from './lib/app.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
const server = express();
server.use(app);
server.get('/', (req, res) => res.sendFile(path.join(dir, 'index.html')));
const port = process.env.PORT || 3000;
server.listen(port, () => console.log(`StratArena running at http://localhost:${port}`));
