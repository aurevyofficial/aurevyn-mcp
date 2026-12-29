
import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

async function getOpenverseToken(env) {
  if (!env.OPENVERSE_CLIENT_ID || !env.OPENVERSE_CLIENT_SECRET) {
    throw new Error(
      "Openverse credentials are missing from Cloudflare Secrets."
    );
  }

  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: env.OPENVERSE_CLIENT_ID,
    client_secret: env.OPENVERSE_CLIENT_SECRET
  });

  const response = await fetch(
    "https://api.openverse.org/v1/auth_tokens/token/",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json"
      },
      body
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Openverse token error (${response.status}): ${errorText}`
    );
  }

  const data = await response.json();

  if (!data.access_token) {
    throw new Error("Openverse did not return an access token.");
  }

  return data.access_token;
}

function createServer(env) {
  const server = new McpServer({
    name: "AUREVYN",
    version: "1.2.0"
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
      text: JSON.stringify({
        server: "online",
        openverse_client_id_present: Boolean(env.OPENVERSE_CLIENT_ID),
        openverse_client_secret_present: Boolean(env.OPENVERSE_CLIENT_SECRET)
      }, null, 2)
    }
  ]
})
  );

  server.registerTool(
    "openverse_search_audio",
    {
      description:
        "Search Openverse for openly licensed music and sound effects. Returns titles, creators, duration, licence information and audio links.",
      inputSchema: {
        query: z.string().min(1).max(200),
        page_size: z.number().int().min(1).max(10).optional()
      }
    },
    async ({ query, page_size = 5 }) => {
      try {
        const token = await getOpenverseToken(env);

        const url = new URL(
          "https://api.openverse.org/v1/audio/"
        );

        url.searchParams.set("q", query);
        url.searchParams.set("page_size", String(page_size));

        const response = await fetch(url.toString(), {
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${token}`
          }
        });

        if (!response.ok) {
          const errorText = await response.text();

          return {
            content: [
              {
                type: "text",
                text: `Openverse search error (${response.status}): ${errorText}`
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
  fetch(request, workerEnv, ctx) {
    return createMcpHandler(() => createServer(workerEnv))(
      request,
      workerEnv,
      ctx
    );
  }
};
