import { spawn } from 'child_process';
import readline from 'readline';

// Setup Environment
process.env.PROJECT_ID = 'pso-chi-training';
process.env.LOCATION = 'europe-west4';
export const ENABLE_DISRUPTIVE_ACTIONS = 'true';

console.log("Starting MCP Server Test...");

const child = spawn('node', ['dist/index.js'], {
  cwd: '/Users/shlokk/Documents/GoogleWorks/rag_engine_extension',
  env: process.env
});

const rl = readline.createInterface({
  input: child.stdout,
  output: child.stdin
});

let requestCount = 0;

rl.on('line', (line) => {
  console.log(`\n--- RESPONSE ---`);
  try {
    const res = JSON.parse(line);
    console.log(JSON.stringify(res, null, 2));

    // Parse Response for Create (Request ID matches create step)
    if (res.result && res.result.content && res.result.content[0].text) {
        const text = res.result.content[0].text;
        if (text.includes("ragCorpora/") && !text.includes("operations/")) {
            const match = text.match(/ragCorpora\/([0-9a-zA-Z]+)/);
            if (match && !global.createdCorpusId) global.createdCorpusId = match[1];
        }
        if (text.includes("ragFiles/")) {
            const match = text.match(/ragFiles\/([0-9a-zA-Z]+)/);
            if (match) global.createdFileId = match[1];
        }
    }
  } catch (e) {
    console.log("Raw Line:", line);
  }
});

child.stderr.on('data', (data) => {
  console.error(`\n--- STDERR ---`);
  console.error(data.toString());
});

function sendRequest(method, params = {}) {
  requestCount++;
  const req = {
    jsonrpc: "2.0",
    id: requestCount,
    method: method,
    params: params
  };
  console.log(`\n--- SENDING ${method} ---`);
  console.log(JSON.stringify(req, null, 2));
  child.stdin.write(JSON.stringify(req) + '\n');
}

// Start with Initialize
setTimeout(() => {
  sendRequest("initialize", {
    protocolVersion: "2024-11-05",
    capabilities: {},
    clientInfo: { name: "test-client", version: "1.0.0" }
  });

  // Step 1: List Tools
  setTimeout(() => {
    sendRequest("tools/list", {});

    // Step 2: List Corpus
    setTimeout(() => {
      sendRequest("tools/call", {
        name: "list_rag_corpus",
        arguments: {}
      });

      // Step 3: Create Corpus
      setTimeout(() => {
        const uniqueName = `integ_test_${Date.now()}`;
        sendRequest("tools/call", {
          name: "create_rag_corpus",
          arguments: {
            display_name: uniqueName,
            description: "Integration test corpus"
          }
        });

        // Wait a small bit, then list to capture the ID
        setTimeout(() => {
            sendRequest("tools/call", {
                name: "list_rag_corpus",
                arguments: {}
            });
        }, 4000);

        // Wait for create response, which we need to parse.
        // In the main response handler we will set createdCorpusId.
        
        // Step 4: Set a watcher to verify and then cleanup
        let checkInterval = setInterval(() => {
            if (global.createdCorpusId) {
                clearInterval(checkInterval);
                console.log(`\n[TEST] Captured Created Corpus ID: ${global.createdCorpusId}`);
                
                // Call Get Corpus
                sendRequest("tools/call", {
                    name: "get_rag_corpus",
                    arguments: { rag_corpus_id: global.createdCorpusId }
                });

                // Import Files
                setTimeout(() => {
                    sendRequest("tools/call", {
                        name: "import_rag_files",
                        arguments: {
                            rag_corpus_id: global.createdCorpusId,
                            import_config: {
                                gcs_source: {
                                    uris: ["gs://pso-chi-training-rag-test-1773946060/hello.txt"]
                                }
                            }
                        }
                    });
                    
                    console.log("\n[TEST] Waiting 20s for RagFile Import (LRO)...");

                    // Wait 20s for import to finish
                    setTimeout(() => {
                        // List Files
                        sendRequest("tools/call", {
                            name: "list_rag_files",
                            arguments: { rag_corpus_id: global.createdCorpusId }
                        });
                        
                        // Give time for list response to grab File ID
                        setTimeout(() => {
                            // Get File
                            if (global.createdFileId) {
                                sendRequest("tools/call", {
                                    name: "get_rag_file",
                                    arguments: { 
                                        rag_corpus_id: global.createdCorpusId,
                                        rag_file_id: global.createdFileId
                                    }
                                });
                            }
                            
                            // Retrieve Contexts
                            setTimeout(() => {
                                sendRequest("tools/call", {
                                    name: "retrieve_contexts",
                                    arguments: {
                                        rag_corpus_id: global.createdCorpusId,
                                        query_text: "What is the safety policy?"
                                    }
                                });

                                // Clean up
                                setTimeout(() => {
                                    if (global.createdFileId) {
                                        sendRequest("tools/call", {
                                            name: "delete_rag_file",
                                            arguments: {
                                                rag_corpus_id: global.createdCorpusId,
                                                rag_file_id: global.createdFileId
                                            }
                                        });
                                    }
                                    
                                    setTimeout(() => {
                                        sendRequest("tools/call", {
                                            name: "delete_rag_corpus",
                                            arguments: { rag_corpus_id: global.createdCorpusId }
                                        });

                                        setTimeout(() => {
                                            console.log("\n[TEST] Full Capability Cycle Complete. Exiting.");
                                            child.kill();
                                            process.exit(0);
                                        }, 3000);
                                    }, 2000);
                                }, 3000);
                            }, 2000);
                        }, 2000);
                    }, 20000);
                }, 3000);
            }
        }, 1000);

      }, 3000);
    }, 3000);
  }, 2000);
}, 1000);
