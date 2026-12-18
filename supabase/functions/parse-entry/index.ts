// Supabase Edge Function (Deno): interpreta una frase de gasto con Claude Haiku.
// Requiere el secreto ANTHROPIC_API_KEY (supabase secrets set ANTHROPIC_API_KEY=...).
// Supabase verifica el JWT del usuario antes de llegar aquí (verify_jwt por defecto).
import Anthropic from 'npm:@anthropic-ai/sdk'
import { zodOutputFormat } from 'npm:@anthropic-ai/sdk/helpers/zod'
import { z } from 'npm:zod'
import { buildPrompt, SYSTEM_PROMPT, validateAiResult } from './logic.ts'

const client = new Anthropic() // lee ANTHROPIC_API_KEY del entorno

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'method' }, 405)

  let body: { text?: unknown; today?: unknown; categories?: unknown }
  try {
    body = await req.json()
  } catch {
    return json({ error: 'json' }, 400)
  }
  const text = typeof body.text === 'string' ? body.text.slice(0, 300) : ''
  const today = typeof body.today === 'string' ? body.today : new Date().toISOString().slice(0, 10)
  const categories = Array.isArray(body.categories) ? body.categories.filter((c): c is string => typeof c === 'string').slice(0, 60) : []
  if (!text || categories.length === 0) return json({ error: 'input' }, 400)

  const schema = z.object({
    kind: z.enum(['income', 'expense']),
    amountCents: z.number().int().nullable(),
    category: z.enum(categories as [string, ...string[]]),
    description: z.string(),
    date: z.string(),
  })

  try {
    const response = await client.messages.parse({
      model: 'claude-haiku-5-5',
      max_tokens: 2048,
      system: SYSTEM_PROMPT,
      output_config: { effort: 'low', format: zodOutputFormat(schema) },
      messages: [{ role: 'user', content: buildPrompt(text, categories, today) }],
    })
    if (response.stop_reason === 'refusal') return json({ result: null })
    return json({ result: validateAiResult(response.parsed_output, categories, today) })
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) return json({ error: 'rate_limited' }, 429)
    if (error instanceof Anthropic.APIError) return json({ error: `api_${error.status}` }, 502)
    return json({ error: 'unknown' }, 500)
  }
})
