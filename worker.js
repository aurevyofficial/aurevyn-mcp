
import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

function createServer() {
  const server = new McpServer({
    name: "AUREVYN",
    version: "1.1.0"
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

  server.registerTool(
    "openverse_search_audio",
    {
      description:
        "Search Openverse for openly licensed audio, music and sound effects. Returns titles, creators, audio links and licence information.",
      inputSchema: {
        query: z.string().min(1).max(200),
        page_size: z.number().int().min(1).max(10).optional()
      }
    },
    async ({ query, page_size = 5 }) => {
      try {
        const url = new URL(
          "https://api.openverse.org/v1/audio/"
        );

        url.searchParams.set("q", query);
        url.searchParams.set("page_size", String(page_size));

        const response = await fetch(url.toString(), {
          headers: {
            Accept: "application/json"
          }
        });

        if (!response.ok) {
          return {
            content: [
              {
                type: "text",
                text: `Openverse API error: ${response.status}`
              }
            ],
            isError: true
          };
        }

        const data = await response.json();

        const results = (data.results || []).map(item => ({
          title: item.title,
          creator: item.creator,
          duration: item.duration,
          license: item.license,
          license_url: item.license_url,
          attribution: item.attribution,
          audio_url: item.url,
          original_page: item.foreign_landing_url,
          source: item.source
        }));

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  search_query: query,
                  result_count: results.length,
                  results
                },
                null,
                2
              )
            }
          ]
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Openverse search failed: ${error.message}`
            }
          ],
          isError: true
        };
      }
    }
  );

  return server;
}

export default {
  fetch(request, env, ctx) {
    return createMcpHandler(createServer)(
      request,
      env,
      ctx
    );
  }
};
