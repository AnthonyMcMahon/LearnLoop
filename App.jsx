import React, { useEffect, useMemo, useState } from 'react'
import { sampleCourse } from './sample.js'
import { buildPrompt, extractJSON, normalizeCourse, generateCourse, fileToBase64, fetchLinkText } from './ai.js'

const KEY = 'learnloop.v1'
const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
const yesterdayKey = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayKey(d) }
const defaults = () => ({ courses: [sampleCourse], activeId: sampleCourse.id, xp: 0, streak: 0, lastDay: null, done: {}, settings: { provider: 'openai', model: 'gpt-4o-mini', key: '' } })
const load = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.courses ? { ...defaults(), ...s } : defaults() } catch { return defaults() } }
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }
const buzz = (ms = 10) => { try { navigator.vibrate && navigator.vibrate(ms) } catch {} }

export default function App() {
  const [st, setSt] = useState(load)
  const [view, setView] = useState('home')
  const [lessonIdx, setLessonIdx] = useState(0)
  const [sheet, setSheet] = useState(false)
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(st)) }, [st])

  const course = st.courses.find(c => c.id === st.activeId) || st.courses[0]
  const today = dayKey()
  const liveStreak = st.lastDay === today || st.lastDay === yesterdayKey() ? st.streak : 0

  const finishLesson = (xp) => {
    setSt(s => {
      let streak = s.streak
      if (s.lastDay !== today) streak = s.lastDay === yesterdayKey() ? s.streak + 1 : 1
      const done = { ...s.done }
      const set = new Set(done[course.id] || []); set.add(lessonIdx); done[course.id] = [...set]
      return { ...s, xp: s.xp + xp, streak, lastDay: today, done }
    })
    setView('home')
  }
  const addCourse = (c) => { setSt(s => ({ ...s, courses: [...s.courses, c], activeId: c.id })); setView('home') }
  const patch = (p) => setSt(s => ({ ...s, ...p }))

  if (!course) return <div className="screen"><p>No courses.</p><button className="btn" onClick={() => setView('new')}>+ New course</button></div>

  if (view === 'lesson') return <Lesson key={course.id + lessonIdx} lesson={course.lessons[lessonIdx]} onExit={() => setView('home')} onFinish={finishLesson} />

  return (
    <div className="app">
      <header className="top">
        <button className="chip course" onClick={() => setSheet(true)}>{course.emoji} <span className="trunc">{course.title}</span> ▾</button>
        <div className="stats"><span className="chip">🔥 {liveStreak}</span><span className="chip">⭐ {st.xp}</span></div>
      </header>
      <main className="screen">
        {view === 'home' && <Path course={course} done={st.done[course.id] || []} onStart={(i) => { setLessonIdx(i); setView('lesson') }} />}
        {view === 'new' && <NewCourse settings={st.settings} onAdd={addCourse} goSettings={() => setView('settings')} />}
        {view === 'settings' && <Settings st={st} setSt={setSt} />}
      </main>
      <nav className="tabbar">
        <button className={view === 'home' ? 'on' : ''} onClick={() => setView('home')}><b>🏠</b>Learn</button>
        <button className={view === 'new' ? 'on' : ''} onClick={() => setView('new')}><b>＋</b>New</button>
        <button className={view === 'settings' ? 'on' : ''} onClick={() => setView('settings')}><b>⚙️</b>Settings</button>
      </nav>
      {sheet && (
        <div className="overlay" onClick={() => setSheet(false)}>
          <div className="sheet" onClick={e => e.stopPropagation()}>
            <h3>Your courses</h3>
            {st.courses.map(c => (
              <div key={c.id} className={'row' + (c.id === course.id ? ' sel' : '')}>
                <button className="rowmain" onClick={() => { patch({ activeId: c.id }); setSheet(false); setView('home') }}>
                  <span className="big">{c.emoji}</span><span><b>{c.title}</b><small>{(st.done[c.id] || []).length}/{c.lessons.length} lessons</small></span>
                </button>
                <button className="x" aria-label="Delete" onClick={() => { if (confirm(`Delete "${c.title}"?`)) { const left = st.courses.filter(x => x.id !== c.id); patch({ courses: left, activeId: left[0]?.id }) } }}>🗑</button>
              </div>
            ))}
            <button className="btn" onClick={() => { setSheet(false); setView('new') }}>+ New course</button>
          </div>
        </div>
      )}
    </div>
  )
}

function Path({ course, done, onStart }) {
  const firstOpen = course.lessons.findIndex((_, i) => !done.includes(i))
  const active = firstOpen === -1 ? -1 : firstOpen
  return (
    <div>
      <div className="banner-course"><h2>{course.title}</h2><p>{course.description}</p></div>
      <div className="path">
        {course.lessons.map((l, i) => {
          const isDone = done.includes(i), isActive = i === active, locked = !isDone && !isActive
          const x = Math.round(Math.sin(i * 1.1) * 62)
          return (
            <div key={i} className="node-wrap" style={{ transform: `translateX(${x}px)` }}>
              {isActive && <div className="start-bubble">START</div>}
              <button disabled={locked} className={'node ' + (isDone ? 'done' : isActive ? 'active' : 'locked')} onClick={() => onStart(i)}>
                {isDone ? '✓' : locked ? '🔒' : '★'}
              </button>
              <div className="node-label">{l.title}</div>
            </div>
          )
        })}
        {active === -1 && <div className="trophy">🏆 Course complete! Tap any node to replay.</div>}
      </div>
    </div>
  )
}

const grade = (ex, v) => {
  if (ex.type === 'tf' || ex.type === 'mcq' || ex.type === 'scenario') return v === ex.answer
  if (ex.type === 'fill') return String(v).toLowerCase() === String(ex.answer).toLowerCase()
  return false
}
const correctText = (ex) => ex.type === 'tf' ? (ex.answer ? 'True' : 'False') : ex.type === 'fill' ? ex.answer : ex.options ? ex.options[ex.answer] : ''

function Lesson({ lesson, onExit, onFinish }) {
  const [queue, setQueue] = useState(lesson.exercises)
  const [i, setI] = useState(0)
  const [val, setVal] = useState(null)
  const [res, setRes] = useState(null)
  const [right, setRight] = useState(0)
  const [done, setDone] = useState(false)
  const ex = queue[i]

  const submit = (ok) => {
    setRes({ ok }); buzz(ok ? 10 : 40)
    if (ok) setRight(r => r + 1)
    else if (!ex.retry) setQueue(q => [...q, { ...ex, retry: true }])
  }
  const next = () => {
    setRes(null); setVal(null)
    if (i + 1 >= queue.length) setDone(true); else setI(i + 1)
  }

  if (done) {
    const xp = right * 10 + 5
    const acc = Math.round((right / queue.length) * 100)
    return (
      <div className="complete">
        <div className="confetti">{Array.from({ length: 18 }).map((_, k) => <span key={k} style={{ left: `${(k * 37) % 100}%`, animationDelay: `${(k % 6) * 0.15}s` }}>{['🎉', '⭐', '✨', '🔥'][k % 4]}</span>)}</div>
        <div className="trophy-big">🏆</div>
        <h1>Lesson complete!</h1>
        <div className="cards"><div className="card xp"><small>TOTAL XP</small><b>+{xp}</b></div><div className="card acc"><small>ACCURACY</small><b>{acc}%</b></div></div>
        <div className="foot"><button className="btn" onClick={() => onFinish(xp)}>Continue</button></div>
      </div>
    )
  }

  return (
    <div className="lesson">
      <div className="lhead">
        <button className="close" onClick={() => { if (confirm('Quit this lesson? Progress is lost.')) onExit() }}>✕</button>
        <div className="bar"><div className="fill" style={{ width: `${(i / queue.length) * 100}%` }} /></div>
      </div>
      <div className="lbody">
        <h2 className="q">{ex.type === 'fill' ? 'Fill in the blank' : ex.type === 'match' ? 'Match the pairs' : ex.type === 'scenario' ? 'Real-world scenario' : ex.type === 'tf' ? 'True or false?' : 'Choose the answer'}</h2>
        <Exercise key={i + '-' + queue.length} ex={ex} val={val} setVal={setVal} locked={!!res} onMatch={submit} />
      </div>
      <div className={'foot' + (res ? (res.ok ? ' good' : ' bad') : '')}>
        {res ? (
          <div className="fb">
            <div className="fbt">{res.ok ? '✅ Nicely done!' : '❌ Not quite'}</div>
            {!res.ok && ex.type !== 'match' && <div className="fbc">Answer: {correctText(ex)}</div>}
            <div className="fbe">{ex.explanation}</div>
            <button className={'btn ' + (res.ok ? '' : 'red')} onClick={next}>Continue</button>
          </div>
        ) : ex.type !== 'match' ? (
          <button className="btn" disabled={val === null} onClick={() => submit(grade(ex, val))}>Check</button>
        ) : <div className="hint">Tap a left item, then its match</div>}
      </div>
    </div>
  )
}

function Exercise({ ex, val, setVal, locked, onMatch }) {
  if (ex.type === 'match') return <Match ex={ex} onDone={onMatch} />
  if (ex.type === 'tf') return (
    <>
      <p className="qtext">{ex.question}</p>
      <div className="opts">{[true, false].map(b => <button key={String(b)} disabled={locked} className={'opt' + (val === b ? ' sel' : '')} onClick={() => setVal(b)}>{b ? 'True' : 'False'}</button>)}</div>
    </>
  )
  if (ex.type === 'fill') {
    const [a, b] = ex.question.split('____')
    return (
      <>
        <p className="qtext">{a}<span className={'blank' + (val ? ' filled' : '')}>{val || '\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0'}</span>{b}</p>
        <div className="bank">{ex.options.map(o => <button key={o} disabled={locked} className={'opt chipopt' + (val === o ? ' sel' : '')} onClick={() => setVal(o)}>{o}</button>)}</div>
      </>
    )
  }
  return (
    <>
      <p className="qtext">{ex.question}</p>
      <div className="opts">{ex.options.map((o, k) => <button key={k} disabled={locked} className={'opt' + (val === k ? ' sel' : '')} onClick={() => setVal(k)}><span className="num">{k + 1}</span>{o}</button>)}</div>
    </>
  )
}

function Match({ ex, onDone }) {
  const order = useMemo(() => shuffle(ex.pairs.map((_, k) => k)), [ex])
  const [sel, setSel] = useState(null)
  const [matched, setMatched] = useState([])
  const [mistakes, setMistakes] = useState(0)
  const [flash, setFlash] = useState(null)
  const tapRight = (j) => {
    if (sel === null || matched.includes(j)) return
    if (j === sel) {
      const m = [...matched, j]; setMatched(m); setSel(null); buzz(10)
      if (m.length === ex.pairs.length) setTimeout(() => onDone(mistakes === 0), 350)
    } else { setMistakes(x => x + 1); setFlash(j); buzz(40); setTimeout(() => setFlash(null), 400) }
  }
  return (
    <>
      <p className="qtext">{ex.question}</p>
      <div className="match">
        <div className="col">{ex.pairs.map((p, k) => <button key={k} disabled={matched.includes(k)} className={'opt m' + (matched.includes(k) ? ' ok' : sel === k ? ' sel' : '')} onClick={() => setSel(k)}>{p[0]}</button>)}</div>
        <div className="col">{order.map(j => <button key={j} disabled={matched.includes(j)} className={'opt m' + (matched.includes(j) ? ' ok' : flash === j ? ' no' : '')} onClick={() => tapRight(j)}>{ex.pairs[j][1]}</button>)}</div>
      </div>
    </>
  )
}

function NewCourse({ settings, onAdd, goSettings }) {
  const [mode, setMode] = useState('topic')
  const [text, setText] = useState('')
  const [img, setImg] = useState(null)
  const [imgName, setImgName] = useState('')
  const [json, setJson] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const hasKey = !!settings.key

  const copy = async (t) => { try { await navigator.clipboard.writeText(t); setMsg('Prompt copied ✓ Paste it into any AI chat.') } catch { setMsg('Copy failed. Long-press the prompt box to copy.') } }
  const promptFor = () => mode === 'topic' ? buildPrompt('Topic: ' + text) : mode === 'notes' ? buildPrompt(text) : buildPrompt('[Attach your book page / slide screenshot to this message]')

  const doImport = (raw) => { try { onAdd(normalizeCourse(extractJSON(raw))) } catch (e) { setMsg('Import problem: ' + e.message) } }

  const generate = async () => {
    setMsg(''); setBusy(true)
    try {
      let source = text, imageB64 = null
      if (mode === 'topic') source = 'Topic: ' + text
      if (mode === 'notes' && /^https?:\/\/\S+$/.test(text.trim())) source = await fetchLinkText(text.trim())
      if (mode === 'photo') { if (!img) throw new Error('Choose a photo first'); imageB64 = await fileToBase64(img); source = text }
      const raw = await generateCourse({ ...settings, source, imageB64 })
      onAdd(normalizeCourse(raw))
    } catch (e) { setMsg('Error: ' + e.message) }
    setBusy(false)
  }

  const tabs = [['topic', 'Topic'], ['notes', 'Link / Notes'], ['photo', 'Photo'], ['import', 'Import JSON']]
  return (
    <div>
      <h2>New course</h2>
      <div className="seg">{tabs.map(([k, l]) => <button key={k} className={mode === k ? 'on' : ''} onClick={() => { setMode(k); setMsg('') }}>{l}</button>)}</div>

      {mode === 'topic' && <textarea rows={4} placeholder="e.g. Self-funded health plans for mid-sized employers" value={text} onChange={e => setText(e.target.value)} />}
      {mode === 'notes' && <textarea rows={7} placeholder="Paste a link (https://…) or paste notes from an article, book, or course" value={text} onChange={e => setText(e.target.value)} />}
      {mode === 'photo' && (
        <>
          <label className="upload">{imgName ? '📷 ' + imgName : '📷 Take or choose a photo'}<input type="file" accept="image/*" onChange={e => { setImg(e.target.files[0]); setImgName(e.target.files[0]?.name || '') }} /></label>
          <textarea rows={2} placeholder="Optional: focus on… (e.g. just the key frameworks)" value={text} onChange={e => setText(e.target.value)} />
        </>
      )}

      {mode !== 'import' ? (
        <>
          <button className="btn" disabled={busy || !hasKey || (mode !== 'photo' && !text.trim())} onClick={generate}>{busy ? 'Generating…' : '✨ Generate with AI'}</button>
          {!hasKey && <p className="note">No API key saved. <a href="#" onClick={e => { e.preventDefault(); goSettings() }}>Add one in Settings</a> or use the free route below.</p>}
          {mode !== 'photo' && <button className="btn ghost" disabled={!text.trim()} onClick={() => copy(promptFor())}>Copy prompt for any AI chat</button>}
          {mode === 'photo' && <button className="btn ghost" onClick={() => copy(promptFor())}>Copy prompt (attach photo in your AI chat)</button>}
          <p className="note">Free route: copy the prompt, paste it into ChatGPT, Claude, or Gemini, then paste the JSON it returns in the Import JSON tab.</p>
        </>
      ) : (
        <>
          <ol className="steps"><li>Copy the prompt.</li><li>Paste it into any AI chat with your screenshot, link, or notes.</li><li>Paste the JSON it returns below.</li></ol>
          <button className="btn ghost" onClick={() => copy(buildPrompt(''))}>1. Copy prompt template</button>
          <textarea rows={8} placeholder="2. Paste the AI's JSON here" value={json} onChange={e => setJson(e.target.value)} />
          <button className="btn" disabled={!json.trim()} onClick={() => doImport(json)}>3. Build my course</button>
        </>
      )}
      {msg && <p className="msg">{msg}</p>}
    </div>
  )
}

function Settings({ st, setSt }) {
  const s = st.settings
  const [msg, setMsg] = useState('')
  const upd = (p) => setSt(x => ({ ...x, settings: { ...x.settings, ...p } }))
  const backup = () => {
    const blob = new Blob([JSON.stringify(st, null, 2)], { type: 'application/json' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `learnloop-backup-${dayKey()}.json`; a.click()
  }
  const restore = async (f) => {
    try { const d = JSON.parse(await f.text()); if (!Array.isArray(d.courses)) throw new Error('Not a LearnLoop backup'); setSt({ ...defaults(), ...d }); setMsg('Restored ✓') } catch (e) { setMsg('Restore failed: ' + e.message) }
  }
  return (
    <div>
      <h2>Settings</h2>
      <h3>AI generation (optional)</h3>
      <label className="lbl">Provider</label>
      <select value={s.provider} onChange={e => upd({ provider: e.target.value, model: e.target.value === 'anthropic' ? 'claude-sonnet-4-5' : 'gpt-4o-mini' })}>
        <option value="openai">OpenAI</option><option value="anthropic">Anthropic</option>
      </select>
      <label className="lbl">Model</label>
      <input value={s.model} onChange={e => upd({ model: e.target.value })} autoCapitalize="off" autoCorrect="off" />
      <label className="lbl">API key (stored only in this browser)</label>
      <input type="password" value={s.key} onChange={e => upd({ key: e.target.value.trim() })} placeholder="sk-…" autoCapitalize="off" autoCorrect="off" />
      <h3>Backup</h3>
      <button className="btn ghost" onClick={backup}>⬇️ Download backup</button>
      <label className="btn ghost filebtn">⬆️ Restore backup<input type="file" accept="application/json" onChange={e => e.target.files[0] && restore(e.target.files[0])} /></label>
      <button className="btn ghost danger" onClick={() => { if (confirm('Reset XP, streak and progress? Courses are kept.')) setSt(x => ({ ...x, xp: 0, streak: 0, lastDay: null, done: {} })) }}>Reset progress</button>
      {msg && <p className="msg">{msg}</p>}
      <p className="note">Tip: download a backup now and then. iOS can clear website data if you go a long time without opening the app.</p>
    </div>
  )
}
