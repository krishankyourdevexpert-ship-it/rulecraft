import path from "node:path";
import { fileURLToPath } from "node:url";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createRulecraftMcpServer } from "./server";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Ensure Rulecraft resolves its own data/ directory even when launched from another project's cwd
if (!process.env.RULECRAFT_DATA_DIR) {
  process.env.RULECRAFT_DATA_DIR = path.resolve(__dirname, "../../data");
}

async function main(): Promise<void> {
  const server = createRulecraftMcpServer();
  const transport = new StdioServerTransport();

  const shutdown = async () => {
    await server.close();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  await server.connect(transport);
  console.error(`[rulecraft-mcp] Ready on stdio (dataDir=${process.env.RULECRAFT_DATA_DIR})`);
}

main().catch((err) => {
  console.error("[rulecraft-mcp] Fatal error:", err);
  process.exit(1);
});
