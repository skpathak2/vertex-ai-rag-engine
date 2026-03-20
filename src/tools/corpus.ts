import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { VertexRagClient } from '../client.js';

export function registerCorpusTools(server: McpServer, client: VertexRagClient) {
  const isDisruptiveEnabled = () => process.env.ENABLE_DISRUPTIVE_ACTIONS === 'true';

  server.registerTool(
    'list_rag_corpus',
    {
      description: 'Lists RAG Corpus in the configured project and location.',
      inputSchema: z.object({
        page_size: z.number().optional().describe('Max items to return'),
        page_token: z.string().optional().describe('Token for pagination')
      }).shape,
    },
    async ({ page_size, page_token }) => {
      let path = '/ragCorpora';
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
    'get_rag_corpus',
    {
      description: 'Gets a specific RAG Corpus by ID.',
      inputSchema: z.object({
        rag_corpus_id: z.string().describe('The ID of the RAG Corpus')
      }).shape,
    },
    async ({ rag_corpus_id }) => {
      const result = await client.request(`/ragCorpora/${rag_corpus_id}`);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }]
      };
    }
  );

  server.registerTool(
    'create_rag_corpus',
    {
      description: 'Creates a new RAG Corpus.',
      inputSchema: z.object({
        display_name: z.string().describe('User friendly name for the corpus'),
        description: z.string().optional().describe('Description of the corpus')
      }).shape,
    },
    async ({ display_name, description }) => {
      const result = await client.request('/ragCorpora', 'POST', {
        display_name,
        description
      });
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }]
      };
    }
  );

  server.registerTool(
    'delete_rag_corpus',
    {
      description: 'Deletes a RAG Corpus. (Requires Enable Disruptive Actions setting to be true)',
      inputSchema: z.object({
        rag_corpus_id: z.string().describe('The ID of the RAG Corpus to delete')
      }).shape,
    },
    async ({ rag_corpus_id }) => {
      if (!isDisruptiveEnabled()) {
        throw new Error('Disruptive actions are disabled. Enable "Enable Disruptive Actions" in settings to use this tool.');
      }

      const result = await client.request(`/ragCorpora/${rag_corpus_id}`, 'DELETE');
      return {
        content: [{ type: 'text', text: result ? JSON.stringify(result, null, 2) : 'Corpus deleted successfully' }]
      };
    }
  );
}
