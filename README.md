# AI Front Desk prototype (brightwheel take-home)

One front desk for every parent question, with special care where a wrong or slow answer hurts.

- `/` demo page: parent phone and operator console side by side, plus a 3 minute script
- `/parent` parent front desk (mobile chat, voice input where the browser supports it)
- `/operator` control center: Inbox (urgent with timer, drafts to approve, gaps to answer and teach), Trust dial, Source of truth editor, What parents ask

Sunnybrook Early Learning and everyone in it are fictional. See `DECISIONS.md` and `ASSUMPTIONS.md`.

## How an answer is made
1. Keyword guardrails catch health, safety, injury and medication first, whatever the model thinks.
2. Gemini (free tier, temperature 0, JSON output) picks the topic and drafts an answer using only the center's entries, citing entry ids. Answers with no valid citation are discarded and become a gap.
3. The operator's trust dial for that topic decides: send it, hold it as a draft for approval, or hand it to a person.
4. Situations get a follow-up: running late (fee calculated in code, classroom told the ETA), not coming today (classroom told), sick (details collected, urgent ticket).
No API key or rate limited: an offline matcher quotes the best matching source lines instead.

## Run locally
```
npm install
npm run dev   # http://localhost:3000
```
Optional `.env.local`: `GEMINI_API_KEY=...` (from aistudio.google.com), `GEMINI_MODEL` (default `gemini-flash-latest`). Without Redis variables the data lives in server memory.

## Deploy (Vercel, free)
1. Import this GitHub repo at vercel.com/new and click Deploy.
2. Project > Storage > Upstash for Redis (free) > Connect. This adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
3. Project > Settings > Environment Variables: add `GEMINI_API_KEY`.
4. Deployments > Redeploy. The operator footer shows which model and store are live.
