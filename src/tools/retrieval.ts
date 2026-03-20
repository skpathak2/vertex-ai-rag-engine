import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { VertexRagClient } from '../client.js';

export function registerRetrievalTools(server: McpServer, client: VertexRagClient) {
  server.registerTool(
    'retrieve_contexts',
    {
      description: 'Retrieves relevant contexts for a query from a RAG Corpus.',
      inputSchema: z.object({
        rag_corpus_id: z.string().describe('The ID of the RAG Corpus'),
        query_text: z.string().describe('The text query to search for'),
        similarity_top_k: z.number().optional().describe('Number of top contexts to retrieve'),
        vector_distance_threshold: z.number().optional().describe('Distance threshold')
      }).shape,
    },
    async ({ rag_corpus_id, query_text, similarity_top_k, vector_distance_threshold }) => {
      const projectId = process.env.PROJECT_ID;
      const location = process.env.LOCATION || 'us-central1';

      if (!projectId) {
        throw new Error('PROJECT_ID is not set');
      }

      // Build the full resource name for the corpus
      const ragCorpusResource = `projects/${projectId}/locations/${location}/ragCorpora/${rag_corpus_id}`;

      const body: any = {
        vertexRagStore: {
          ragResources: [{
            ragCorpus: ragCorpusResource
          }]
        },
        query: {
          text: query_text
        }
      };

      if (vector_distance_threshold !== undefined) {
        body.vertexRagStore.vectorDistanceThreshold = vector_distance_threshold;
      }
      if (similarity_top_k !== undefined) {
        body.query.similarityTopK = similarity_top_k;
      }

      const result = await client.request(':retrieveContexts', 'POST', body);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }]
      };
    }
  );
}
