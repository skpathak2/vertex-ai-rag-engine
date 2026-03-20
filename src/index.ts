import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { VertexRagClient } from './client.js';
import { registerCorpusTools } from './tools/corpus.js';
import { registerFilesTools } from './tools/files.js';
import { registerRetrievalTools } from './tools/retrieval.js';

const server = new McpServer({
  name: 'vertex-ai-rag',
  version: '1.0.0',
});

const client = new VertexRagClient();

// Register tool modules
registerCorpusTools(server, client);
registerFilesTools(server, client);
registerRetrievalTools(server, client);

const transport = new StdioServerTransport();
await server.connect(transport);
