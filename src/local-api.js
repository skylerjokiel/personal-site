import { loadEnv } from 'vite';

/** Runs `api/assistant.js` in the local view, where Vercel isn't there to do it. Without a key in `.env`, Clampy uses the built-in answers. */
export function localApi() {
  return {
    name: 'local-api',
    apply: 'serve',
    configureServer(server) {
      const { AI_GATEWAY_API_KEY, ASSISTANT_MODEL } = loadEnv('development', process.cwd(), ['AI_GATEWAY', 'ASSISTANT']);
      if (AI_GATEWAY_API_KEY) process.env.AI_GATEWAY_API_KEY ??= AI_GATEWAY_API_KEY;
      if (ASSISTANT_MODEL) process.env.ASSISTANT_MODEL ??= ASSISTANT_MODEL;
      server.middlewares.use('/api/assistant', async (incoming, outgoing) => {
        const chunks = [];
        for await (const chunk of incoming) chunks.push(chunk);
        const { origin = '', host } = incoming.headers;
        const { POST } = await import('../api/assistant.js');
        const response = await POST(new Request(`http://${host}/api/assistant`, { method: 'POST', headers: { origin, host }, body: Buffer.concat(chunks) }));
        outgoing.writeHead(response.status, Object.fromEntries(response.headers));
        outgoing.end(await response.text());
      });
    },
  };
}
