// src/index.ts
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

// src/client.ts
import { GoogleAuth } from "google-auth-library";
import fetch from "node-fetch";
var VertexRagClient = class {
  auth;
  projectId;
  location;
  constructor() {
    this.projectId = process.env.PROJECT_ID || "";
    this.location = process.env.LOCATION || "us-central1";
    this.auth = new GoogleAuth({
      scopes: ["https://www.googleapis.com/auth/cloud-platform"]
    });
  }
  async getAccessToken() {
    const client2 = await this.auth.getClient();
    const tokenResponse = await client2.getAccessToken();
    if (!tokenResponse.token) {
      throw new Error("Failed to get access token");
    }
    return tokenResponse.token;
  }
  getBaseUrl() {
    return `https://${this.location}-aiplatform.googleapis.com/v1/projects/${this.projectId}/locations/${this.location}`;
  }
  async request(path, method = "GET", body) {
    if (!this.projectId) {
      throw new Error("PROJECT_ID is not set in settings/environment");
    }
    const token = await this.getAccessToken();
    const url = `${this.getBaseUrl()}${path}`;
    const headers = {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json; charset=utf-8"
    };
    const response = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : void 0
    });
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`API Request failed: ${response.status} ${response.statusText} - ${errorText}`);
    }
    if (response.status === 204) {
      return null;
    }
    return response.json();
  }
};

// src/tools/corpus.ts
import { z } from "zod";
function registerCorpusTools(server2, client2) {
  const isDisruptiveEnabled = () => process.env.ENABLE_DISRUPTIVE_ACTIONS === "true";
  server2.registerTool(
    "list_rag_corpus",
    {
      description: "Lists RAG Corpora in the configured project and location.",
      inputSchema: z.object({
        page_size: z.number().optional().describe("Max items to return"),
        page_token: z.string().optional().describe("Token for pagination")
      }).shape
    },
    async ({ page_size, page_token }) => {
      let path = "/ragCorpora";
      const params = [];
      if (page_size)
        params.push(`page_size=${page_size}`);
      if (page_token)
        params.push(`page_token=${page_token}`);
      if (params.length > 0)
        path += `?${params.join("&")}`;
      const result = await client2.request(path);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
      };
    }
  );
  server2.registerTool(
    "get_rag_corpus",
    {
      description: "Gets a specific RAG Corpus by ID.",
      inputSchema: z.object({
        rag_corpus_id: z.string().describe("The ID of the RAG Corpus")
      }).shape
    },
    async ({ rag_corpus_id }) => {
      const result = await client2.request(`/ragCorpora/${rag_corpus_id}`);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
      };
    }
  );
  server2.registerTool(
    "create_rag_corpus",
    {
      description: "Creates a new RAG Corpus.",
      inputSchema: z.object({
        display_name: z.string().describe("User friendly name for the corpus"),
        description: z.string().optional().describe("Description of the corpus")
      }).shape
    },
    async ({ display_name, description }) => {
      const result = await client2.request("/ragCorpora", "POST", {
        display_name,
        description
      });
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
      };
    }
  );
  server2.registerTool(
    "delete_rag_corpus",
    {
      description: "Deletes a RAG Corpus. (Requires Enable Disruptive Actions setting to be true)",
      inputSchema: z.object({
        rag_corpus_id: z.string().describe("The ID of the RAG Corpus to delete")
      }).shape
    },
    async ({ rag_corpus_id }) => {
      if (!isDisruptiveEnabled()) {
        throw new Error('Disruptive actions are disabled. Enable "Enable Disruptive Actions" in settings to use this tool.');
      }
      const result = await client2.request(`/ragCorpora/${rag_corpus_id}`, "DELETE");
      return {
        content: [{ type: "text", text: result ? JSON.stringify(result, null, 2) : "Corpus deleted successfully" }]
      };
    }
  );
}

// src/tools/files.ts
import { z as z2 } from "zod";
function registerFilesTools(server2, client2) {
  const isDisruptiveEnabled = () => process.env.ENABLE_DISRUPTIVE_ACTIONS === "true";
  server2.registerTool(
    "list_rag_files",
    {
      description: "Lists RAG Files in a specific RAG Corpus.",
      inputSchema: z2.object({
        rag_corpus_id: z2.string().describe("The ID of the RAG Corpus"),
        page_size: z2.number().optional().describe("Max items to return"),
        page_token: z2.string().optional().describe("Token for pagination")
      }).shape
    },
    async ({ rag_corpus_id, page_size, page_token }) => {
      let path = `/ragCorpora/${rag_corpus_id}/ragFiles`;
      const params = [];
      if (page_size)
        params.push(`page_size=${page_size}`);
      if (page_token)
        params.push(`page_token=${page_token}`);
      if (params.length > 0)
        path += `?${params.join("&")}`;
      const result = await client2.request(path);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
      };
    }
  );
  server2.registerTool(
    "get_rag_file",
    {
      description: "Gets a specific RAG File by ID.",
      inputSchema: z2.object({
        rag_corpus_id: z2.string().describe("The ID of the RAG Corpus"),
        rag_file_id: z2.string().describe("The ID of the RAG File")
      }).shape
    },
    async ({ rag_corpus_id, rag_file_id }) => {
      const result = await client2.request(`/ragCorpora/${rag_corpus_id}/ragFiles/${rag_file_id}`);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
      };
    }
  );
  server2.registerTool(
    "import_rag_files",
    {
      description: "Imports files into a RAG Corpus from GCS or Google Drive. Returns an LRO operation.",
      inputSchema: z2.object({
        rag_corpus_id: z2.string().describe("The ID of the RAG Corpus"),
        import_config: z2.object({
          gcs_source: z2.object({
            uris: z2.array(z2.string()).describe("GCS URIs to import")
          }).optional(),
          google_drive_source: z2.object({
            resource_ids: z2.array(z2.object({
              resource_id: z2.string(),
              resource_type: z2.string().describe("e.g., RESOURCE_TYPE_FOLDER")
            }))
          }).optional(),
          rag_file_chunking_config: z2.object({
            chunk_size: z2.number().optional(),
            chunk_overlap: z2.number().optional()
          }).optional(),
          max_embedding_requests_per_min: z2.number().optional()
        }).describe("The import configuration")
      }).shape
    },
    async ({ rag_corpus_id, import_config }) => {
      const apiConfig = {};
      if (import_config.gcs_source)
        apiConfig.gcsSource = import_config.gcs_source;
      if (import_config.google_drive_source)
        apiConfig.googleDriveSource = import_config.google_drive_source;
      if (import_config.rag_file_chunking_config)
        apiConfig.ragFileChunkingConfig = import_config.rag_file_chunking_config;
      if (import_config.max_embedding_requests_per_min)
        apiConfig.maxEmbeddingRequestsPerMin = import_config.max_embedding_requests_per_min;
      const result = await client2.request(
        `/ragCorpora/${rag_corpus_id}/ragFiles:import`,
        "POST",
        { importRagFilesConfig: apiConfig }
      );
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
      };
    }
  );
  server2.registerTool(
    "delete_rag_file",
    {
      description: "Deletes a RAG File. (Requires Enable Disruptive Actions setting to be true)",
      inputSchema: z2.object({
        rag_corpus_id: z2.string().describe("The ID of the RAG Corpus"),
        rag_file_id: z2.string().describe("The ID of the RAG File to delete")
      }).shape
    },
    async ({ rag_corpus_id, rag_file_id }) => {
      if (!isDisruptiveEnabled()) {
        throw new Error('Disruptive actions are disabled. Enable "Enable Disruptive Actions" in settings to use this tool.');
      }
      const result = await client2.request(`/ragCorpora/${rag_corpus_id}/ragFiles/${rag_file_id}`, "DELETE");
      return {
        content: [{ type: "text", text: result ? JSON.stringify(result, null, 2) : "File deleted successfully" }]
      };
    }
  );
}

// src/tools/retrieval.ts
import { z as z3 } from "zod";
function registerRetrievalTools(server2, client2) {
  server2.registerTool(
    "retrieve_contexts",
    {
      description: "Retrieves relevant contexts for a query from a RAG Corpus.",
      inputSchema: z3.object({
        rag_corpus_id: z3.string().describe("The ID of the RAG Corpus"),
        query_text: z3.string().describe("The text query to search for"),
        similarity_top_k: z3.number().optional().describe("Number of top contexts to retrieve"),
        vector_distance_threshold: z3.number().optional().describe("Distance threshold")
      }).shape
    },
    async ({ rag_corpus_id, query_text, similarity_top_k, vector_distance_threshold }) => {
      const projectId = process.env.PROJECT_ID;
      const location = process.env.LOCATION || "us-central1";
      if (!projectId) {
        throw new Error("PROJECT_ID is not set");
      }
      const ragCorpusResource = `projects/${projectId}/locations/${location}/ragCorpora/${rag_corpus_id}`;
      const body = {
        vertexRagStore: {
          ragResources: [{
            ragCorpus: ragCorpusResource
          }]
        },
        query: {
          text: query_text
        }
      };
      if (vector_distance_threshold !== void 0) {
        body.vertexRagStore.vectorDistanceThreshold = vector_distance_threshold;
      }
      if (similarity_top_k !== void 0) {
        body.query.similarityTopK = similarity_top_k;
      }
      const result = await client2.request(":retrieveContexts", "POST", body);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
      };
    }
  );
}

// src/index.ts
var server = new McpServer({
  name: "vertex-ai-rag",
  version: "1.0.0"
});
var client = new VertexRagClient();
registerCorpusTools(server, client);
registerFilesTools(server, client);
registerRetrievalTools(server, client);
var transport = new StdioServerTransport();
await server.connect(transport);
