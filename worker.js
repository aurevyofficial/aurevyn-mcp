
import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";

function createServer() {
  const server = new McpServer({
    name: "AUREVYN",
    version: "1.0.0"
  });

  server.registerTool(
    "aurevyn_status",
    {
      description: "Check whether the AUREVYN MCP server is running."
    },
    async () => ({
      content: [
        {
          type: "text",
          text: "AUREVYN MCP server is online and responding."
        }
      ]
    })
  );

  return server;
}

export default {
  fetch(request, env, ctx) {
    return createMcpHandler(createServer)(request, env, ctx);
  }
};
