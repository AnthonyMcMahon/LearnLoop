export const SCHEMA_PROMPT = `You are an expert instructional designer building a Duolingo-style mini-course.
Return ONLY valid JSON (no markdown, no commentary) in exactly this shape:

{
  "title": "Short course title",
  "emoji": "one emoji",
  "description": "One sentence",
  "lessons": [
    {
      "title": "Lesson title",
      "exercises": [
        {"type":"mcq","question":"...","options":["A","B","C","D"],"answer":0,"explanation":"1-2 sentences"},
        {"type":"tf","question":"A statement","answer":true,"explanation":"1-2 sentences"},
        {"type":"fill","question":"Sentence with one ____ blank","options":["word1","word2","word3","word4"],"answer":"word1","explanation":"1-2 sentences"},
        {"type":"match","question":"Match each item","pairs":[["Term","Definition"],["Term","Definition"],["Term","Definition"],["Term","Definition"]],"explanation":"1-2 sentences"},
        {"type":"scenario","question":"A realistic situation applying the idea","options":["A","B","C","D"],"answer":2,"explanation":"1-2 sentences"}
      ]
    }
  ]
}

Rules:
- Create 4-6 lessons, each with 5-7 exercises, ordered from foundations to advanced.
- Mix all five exercise types in every lesson. Include at least one "scenario" per lesson.
- "answer" for mcq/scenario is the zero-based index of the correct option. For tf it is true/false. For fill it is the exact text of the correct option.
- Match pairs: 3-5 pairs, short text.
- Every exercise needs a clear 1-2 sentence "explanation".
- Be accurate and use only the source material below when provided. Do not invent facts.

SOURCE MATERIAL:
`

export function buildPrompt(source) {
  return SCHEMA_PROMPT + (source || '[Attach a screenshot / paste a link or notes / type a topic here]')
}

export function extractJSON(text) {
  const a = text.indexOf('{'), b = text.lastIndexOf('}')
  if (a < 0 || b < 0) throw new Error('No JSON found')
  return JSON.parse(text.slice(a, b + 1))
}

export function normalizeCourse(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('Not a course object')
  if (!Array.isArray(raw.lessons) || !raw.lessons.length) throw new Error('Course needs a "lessons" array')
  const lessons = raw.lessons.map((l, li) => {
    if (!Array.isArray(l.exercises) || !l.exercises.length) throw new Error(`Lesson ${li + 1} has no exercises`)
    const exercises = l.exercises.map((e, ei) => {
      const where = `Lesson ${li + 1}, exercise ${ei + 1}`
      if (!e.question) throw new Error(`${where}: missing question`)
      if (e.type === 'mcq' || e.type === 'scenario') {
        if (!Array.isArray(e.options) || typeof e.answer !== 'number' || !e.options[e.answer]) throw new Error(`${where}: bad options/answer`)
      } else if (e.type === 'tf') {
        if (typeof e.answer !== 'boolean') throw new Error(`${where}: tf answer must be true/false`)
      } else if (e.type === 'fill') {
        if (!Array.isArray(e.options) || !e.options.includes(e.answer)) throw new Error(`${where}: fill answer must be one of options`)
      } else if (e.type === 'match') {
        if (!Array.isArray(e.pairs) || e.pairs.length < 2) throw new Error(`${where}: match needs pairs`)
      } else throw new Error(`${where}: unknown type "${e.type}"`)
      return { ...e, explanation: e.explanation || '' }
    })
    return { title: l.title || `Lesson ${li + 1}`, exercises }
  })
  return { id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), title: raw.title || 'Untitled course', emoji: raw.emoji || '📘', description: raw.description || '', lessons }
}

export async function fileToBase64(file) {
  const url = URL.createObjectURL(file)
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url })
  const max = 1568, s = Math.min(1, max / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * s); c.height = Math.round(img.height * s)
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
  URL.revokeObjectURL(url)
  return c.toDataURL('image/jpeg', 0.85).split(',')[1]
}

export async function fetchLinkText(url) {
  const r = await fetch('https://r.jina.ai/' + url)
  if (!r.ok) throw new Error('Could not read that link. Paste the text instead.')
  return (await r.text()).slice(0, 30000)
}

export async function generateCourse({ provider, model, key, source, imageB64 }) {
  const prompt = buildPrompt(source || 'Use the attached image as the source material.')
  if (provider === 'anthropic') {
    const content = []
    if (imageB64) content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: imageB64 } })
    content.push({ type: 'text', text: prompt })
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model, max_tokens: 8000, messages: [{ role: 'user', content }] }),
    })
    const j = await r.json()
    if (!r.ok) throw new Error(j.error?.message || 'Anthropic request failed')
    return extractJSON(j.content.map(c => c.text || '').join(''))
  }
  const content = [{ type: 'text', text: prompt }]
  if (imageB64) content.push({ type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + imageB64 } })
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', Authorization: 'Bearer ' + key },
    body: JSON.stringify({ model, messages: [{ role: 'user', content }], response_format: { type: 'json_object' } }),
  })
  const j = await r.json()
  if (!r.ok) throw new Error(j.error?.message || 'OpenAI request failed')
  return extractJSON(j.choices[0].message.content)
}
