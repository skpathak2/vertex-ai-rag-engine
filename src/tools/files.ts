import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { VertexRagClient } from '../client.js';

export function registerFilesTools(server: McpServer, client: VertexRagClient) {
  const isDisruptiveEnabled = () => process.env.ENABLE_DISRUPTIVE_ACTIONS === 'true';

  server.registerTool(
    'list_rag_files',
    {
      description: 'Lists RAG Files in a specific RAG Corpus.',
      inputSchema: z.object({
        rag_corpus_id: z.string().describe('The ID of the RAG Corpus'),
        page_size: z.number().optional().describe('Max items to return'),
        page_token: z.string().optional().describe('Token for pagination')
      }).shape,
    },
    async ({ rag_corpus_id, page_size, page_token }) => {
      let path = `/ragCorpora/${rag_corpus_id}/ragFiles`;
      const params = [];
      if (page_size) params.push(`page_size=${page_size}`);
      if (page_token) params.push(`page_token=${page_token}`);
      if (params.length > 0) path += `?${params.join('&')}`;

      const result = await client.request(path);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }]
      };
    }
  );

  server.registerTool(
    'get_rag_file',
    {
      description: 'Gets a specific RAG File by ID.',
      inputSchema: z.object({
        rag_corpus_id: z.string().describe('The ID of the RAG Corpus'),
        rag_file_id: z.string().describe('The ID of the RAG File')
      }).shape,
    },
    async ({ rag_corpus_id, rag_file_id }) => {
      const result = await client.request(`/ragCorpora/${rag_corpus_id}/ragFiles/${rag_file_id}`);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }]
      };
    }
  );

  server.registerTool(
    'import_rag_files',
    {
      description: 'Imports files into a RAG Corpus from GCS or Google Drive. Returns an LRO operation.',
      inputSchema: z.object({
        rag_corpus_id: z.string().describe('The ID of the RAG Corpus'),
        import_config: z.object({
          gcs_source: z.object({
            uris: z.array(z.string()).describe('GCS URIs to import')
          }).optional(),
          google_drive_source: z.object({
            resource_ids: z.array(z.object({
              resource_id: z.string(),
              resource_type: z.string().describe('e.g., RESOURCE_TYPE_FOLDER')
            }))
          }).optional(),
          rag_file_chunking_config: z.object({
            chunk_size: z.number().optional(),
            chunk_overlap: z.number().optional()
          }).optional(),
          max_embedding_requests_per_min: z.number().optional()
        }).describe('The import configuration')
      }).shape,
    },
    async ({ rag_corpus_id, import_config }) => {
      const apiConfig: any = {};
      if (import_config.gcs_source) apiConfig.gcsSource = import_config.gcs_source;
      if (import_config.google_drive_source) apiConfig.googleDriveSource = import_config.google_drive_source;
      if (import_config.rag_file_chunking_config) apiConfig.ragFileChunkingConfig = import_config.rag_file_chunking_config;
      if (import_config.max_embedding_requests_per_min) apiConfig.maxEmbeddingRequestsPerMin = import_config.max_embedding_requests_per_min;

      const result = await client.request(
        `/ragCorpora/${rag_corpus_id}/ragFiles:import`,
        'POST',
        { importRagFilesConfig: apiConfig }
      );
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }]
      };
    }
  );

  server.registerTool(
    'delete_rag_file',
    {
      description: 'Deletes a RAG File. (Requires Enable Disruptive Actions setting to be true)',
      inputSchema: z.object({
        rag_corpus_id: z.string().describe('The ID of the RAG Corpus'),
        rag_file_id: z.string().describe('The ID of the RAG File to delete')
      }).shape,
    },
    async ({ rag_corpus_id, rag_file_id }) => {
      if (!isDisruptiveEnabled()) {
        throw new Error('Disruptive actions are disabled. Enable "Enable Disruptive Actions" in settings to use this tool.');
      }

      const result = await client.request(`/ragCorpora/${rag_corpus_id}/ragFiles/${rag_file_id}`, 'DELETE');
      return {
        content: [{ type: 'text', text: result ? JSON.stringify(result, null, 2) : 'File deleted successfully' }]
      };
    }
  );
}
