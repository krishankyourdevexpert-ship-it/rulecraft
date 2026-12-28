import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { createRulecraftMcpServer } from "../../../mcp/server";

async function handleMcpRequest(req: Request): Promise<Response> {
  const server = createRulecraftMcpServer();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  try {
    await server.connect(transport);
    return await transport.handleRequest(req);
  } finally {
    await transport.close().catch(() => {});
    await server.close().catch(() => {});
  }
}

export async function POST(req: Request): Promise<Response> {
  return handleMcpRequest(req);
}

export async function GET(): Promise<Response> {
  return new Response(
    JSON.stringify({
      error: "Stateless MCP endpoint: use POST with JSON-RPC messages.",
    }),
    {
      status: 405,
      headers: {
        "Content-Type": "application/json",
        Allow: "POST",
      },
    }
  );
}

export async function DELETE(): Promise<Response> {
  return new Response(
    JSON.stringify({
      error: "Stateless MCP endpoint: sessions are not persisted.",
    }),
    {
      status: 405,
      headers: {
        "Content-Type": "application/json",
        Allow: "POST",
      },
    }
  );
}
