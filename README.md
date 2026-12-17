# KhushGPT 6.4 — Gemini deployment package

This package keeps the KhushGPT chat interface and serves it together with a Node.js backend. The backend calls Google's Gemini Interactions API. The API key stays on the server and is never placed in the browser code.

## Important
- Do not open `public/index.html` as a downloaded file if you want AI chat. The webpage and backend must be hosted together as one web service.
- Ask a parent/guardian to help with API access, account permissions, and any billing decisions.
- Never paste an API key into this chat, HTML, a public repository, or a screenshot. Add it only as a private environment variable in the hosting dashboard.
- Hosting the project does not automatically create or provide a Gemini API key. Model access, quotas, and pricing depend on Google's current terms and the API project.

## Deploy on Render
1. With a parent/guardian's help, put the contents of this folder into a Git repository.
2. In Render, create a new Blueprint and select that repository. Render will read `render.yaml` and create the web service.
3. In the service's Environment settings, add `GEMINI_API_KEY` with the API key value. Keep it secret.
4. Deploy/redeploy the service and wait until its status is Live.
5. Open the HTTPS website URL shown by Render. Do not open the downloaded HTML file.
6. Add `/api/health` to the end of the website URL. A healthy setup should return JSON with `ok: true` and `configured: true`.
7. Return to the website and send a test question.

## Settings
- Default model: `gemini-3.8-flash` (used with the Interactions API).
- To change models, set `GEMINI_MODEL` to a model currently supported by the Gemini Interactions API and enabled for the API project.
- Node.js 20 or newer is required.

## Troubleshooting
- `Failed to fetch` on a local downloaded file: open the hosted HTTPS website instead.
- `/api/health` shows `configured: false`: the private `GEMINI_API_KEY` environment variable is missing; add it and redeploy.
- `/api/health` cannot open: the service is not Live, the URL is incorrect, or deployment failed. Check the hosting service's logs.
- Gemini authentication/model/quota errors: ask the adult managing the API project to check the key, model access, quotas, and current pricing.
- Do not send your key to anyone for troubleshooting.

## Local development (optional)
Requires Node.js 20+. Set `GEMINI_API_KEY` in the server environment, then run:
```bash
npm install
npm start
```
Open `http://localhost:3000`.
