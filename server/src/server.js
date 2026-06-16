import { createApp } from "./app.js";

const PORT = process.env.PORT ?? 8080;
const app = createApp();

app.listen(PORT, () => {
  console.log(`✅ DPCMS backend listening on http://localhost:${PORT}`);
  console.log(`   Health: http://localhost:${PORT}/api/health`);
});
