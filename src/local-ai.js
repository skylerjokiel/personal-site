import { loadEnv } from 'vite';

/** Where the AI is running. Change it to https://skylerjokiel.com once the assistant is published. */
const ONLINE = 'https://personal-site-git-claude-project-f42cd6-skylerjokiels-projects.vercel.app';

/** Runs `api/assistant.js` in the local view, where Vercel isn't there to do it. Without a key in `.env`, it passes the messages on to `ONLINE`, or to the address in `ASSISTANT_URL`. */
export function localApi() {
  return {
    name: 'local-api',
    apply: 'serve',
    configureServer(server) {
      const { AI_GATEWAY_API_KEY, ASSISTANT_MODEL, ASSISTANT_URL = ONLINE } = loadEnv('development', process.cwd(), ['AI_GATEWAY', 'ASSISTANT']);
      if (AI_GATEWAY_API_KEY) process.env.AI_GATEWAY_API_KEY ??= AI_GATEWAY_API_KEY;
      if (ASSISTANT_MODEL) process.env.ASSISTANT_MODEL ??= ASSISTANT_MODEL;
      server.middlewares.use('/api/assistant', async (incoming, outgoing) => {
        const chunks = [];
        for await (const chunk of incoming) chunks.push(chunk);
        const body = Buffer.concat(chunks);
        const { origin = '', host } = incoming.headers;
        let response;
        if (process.env.AI_GATEWAY_API_KEY) {
          const { POST } = await import('../api/assistant.js');
          response = await POST(new Request(`http://${host}/api/assistant`, { method: 'POST', headers: { origin, host }, body }));
        } else if (origin === `http://${host}`) {
          const online = new URL('/api/assistant', ASSISTANT_URL);
          response = await fetch(online, { method: 'POST', headers: { origin: online.origin }, body }).catch(() => Response.json({ error: 'The AI is unavailable.' }, { status: 502 }));
        } else response = Response.json({ error: 'Not allowed.' }, { status: 403 });
        outgoing.writeHead(response.status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
        outgoing.end(await response.text());
      });
    },
  };
}
