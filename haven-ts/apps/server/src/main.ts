import { createServer } from "./index.ts";
const app = createServer();
console.log(await app.listen({ host: "127.0.0.1", port: 3789 }));
