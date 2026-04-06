import { motion } from 'framer-motion'
import { useRef, useState } from 'react'
import { displayNameForPlayer, ROLE_IDS } from '../gameLogic'
import { CircusButton } from './CircusButton'
import wordDefinitions from '../data/wordDefinitions.json'

const MotionDiv = motion.div

const definitionCache = new Map()

function normalizeWordToken(raw) {
  return String(raw ?? '')
    .trim()
    .replace(/^[“”"'\s]+|[“”"'\s]+$/g, '')
    .replace(/[.,;:!?)]$/g, '')
}

function fallbackDefinitionFor(word) {
  const raw = normalizeWordToken(word)
  if (!raw) return 'No definition available.'
  if (/^\d+$/.test(raw)) return `The number ${raw}.`
  if (raw.includes(' ')) return `A phrase: “${raw}”.`
  if (/^[A-Z0-9][A-Z0-9\s.'-]*$/.test(raw)) return `A name or acronym: “${raw}”.`
  return `A word: “${raw}”. (No dictionary entry found.)`
}

async function fetchDefinitionFromDictionaryApi(word) {
  const raw = normalizeWordToken(word)
  if (!raw) return null

  // API works best with single-word English tokens.
  const candidate = raw.includes(' ') ? raw.split(/\s+/)[0] : raw
  const key = candidate.toLowerCase()

  try {
    const res = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(key)}`,
    )
    if (!res.ok) return null
    const data = await res.json()
    const first = Array.isArray(data) ? data[0] : null
    const meaning = first?.meanings?.[0]
    const def = meaning?.definitions?.[0]?.definition
    if (typeof def === 'string' && def.trim()) return def.trim()
    return null
  } catch {
    return null
  }
}

function InlineStageName({ fallback, value, onCommit, onLiveChange }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const baselineRef = useRef('')

  const shown = (value && value.trim()) || fallback

  if (editing) {
    return (
      <input
        type="text"
        autoFocus
        value={draft}
        onChange={(e) => {
          const next = e.target.value
          setDraft(next)
          onLiveChange?.(next)
        }}
        onBlur={() => {
          const finalLabel = draft.trim() || fallback
          onCommit(finalLabel)
          setEditing(false)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') {
            const b = baselineRef.current
            setDraft(b)
            onLiveChange?.(b.length ? b : fallback)
            onCommit(b.trim() || fallback)
            setEditing(false)
          }
        }}
        autoComplete="off"
        autoCapitalize="words"
        aria-label="Stage name"
        className="min-w-[8rem] max-w-[14rem] rounded-lg border-2 border-circus-yellow bg-circus-ink/90 px-2 py-0.5 font-[family-name:var(--font-display)] text-lg text-circus-yellow shadow-[0_0_16px_rgba(255,230,0,0.35)] focus:outline-none focus:ring-2 focus:ring-circus-magenta/60"
      />
    )
  }

  return (
    <button
      type="button"
      onClick={() => {
        baselineRef.current = shown
        setDraft(shown)
        setEditing(true)
      }}
      className="inline-flex items-baseline font-[family-name:var(--font-display)] text-lg sm:text-xl text-circus-yellow underline decoration-circus-magenta/70 decoration-2 underline-offset-4 hover:text-white hover:decoration-circus-cyan transition-colors text-left"
    >
      {shown}
    </button>
  )
}

function FellowImpostorBlock({ label, indices, allPlayers }) {
  if (!indices?.length || !label) return null
  return (
    <div className="rounded-xl border border-circus-magenta/40 bg-black/30 p-3 space-y-2 shrink-0">
      <p className="text-xs font-bold uppercase tracking-wider text-circus-magenta">{label}</p>
      <ul className="list-none space-y-1 pl-0">
        {indices.map((idx) => (
          <li
            key={idx}
            className="text-circus-yellow font-[family-name:var(--font-display)] text-base font-semibold"
          >
            {displayNameForPlayer(allPlayers, idx)}
          </li>
        ))}
      </ul>
    </div>
  )
}

function WordRowsBlock({ rows, onWordTap }) {
  if (!rows?.length) return null
  return (
    <dl className="space-y-3 rounded-2xl bg-black/35 border border-white/10 p-4 text-left shrink-0">
      {rows.map((row, idx) => (
        <div key={`${idx}-${row.label}`} className="space-y-0.5">
          <dt className="text-xs font-bold uppercase tracking-wider text-circus-cyan/90">{row.label}</dt>
          <dd className="text-circus-cyan text-sm font-semibold leading-snug pl-0">
            {typeof row.value === 'string' && row.value && row.value !== '—' && onWordTap ? (
              <button
                type="button"
                onClick={() => onWordTap(row.value)}
                className="inline-block px-2.5 py-1 rounded-lg bg-white/10 text-circus-cyan text-sm font-semibold border border-white/10 hover:bg-white/15 focus:outline-none focus:ring-2 focus:ring-circus-yellow/40"
                aria-label={`Word definition: ${row.value}`}
              >
                {row.value}
              </button>
            ) : (
              row.value
            )}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function BasiliskEyeBackdrop() {
  return (
    <div
      className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden rounded-3xl"
      aria-hidden
    >
      <svg
        viewBox="0 0 120 80"
        className="w-[min(85%,22rem)] h-auto opacity-[0.07] text-circus-magenta"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
      >
        <ellipse cx="60" cy="40" rx="38" ry="24" />
        <ellipse cx="60" cy="40" rx="18" ry="22" />
        <circle cx="60" cy="40" r="6" fill="#00ff88" opacity="0.35" />
      </svg>
    </div>
  )
}

export function PassPlayScreen({
  totalPlayers,
  currentIndex,
  revealed,
  player,
  allPlayers,
  isBasiliskMode = false,
  onRevealCard,
  onUpdateDisplayName,
  onLiveDisplayNameChange,
  onHideAndPass,
}) {
  const n = currentIndex + 1
  const fallbackName = `Player ${n}`
  const [definitionModal, setDefinitionModal] = useState(null)

  const openWordDefinition = async (word) => {
    const shown = normalizeWordToken(word)
    if (!shown) return

    if (definitionCache.has(shown)) {
      setDefinitionModal({ word: shown, definition: definitionCache.get(shown) })
      return
    }

    const local = wordDefinitions[shown] ?? wordDefinitions[shown.toLowerCase()]
    if (local) {
      definitionCache.set(shown, local)
      setDefinitionModal({ word: shown, definition: local })
      return
    }

    setDefinitionModal({ word: shown, definition: 'Looking up definition…' })
    const def = (await fetchDefinitionFromDictionaryApi(shown)) ?? fallbackDefinitionFor(shown)
    definitionCache.set(shown, def)
    setDefinitionModal({ word: shown, definition: def })
  }

  const isAspect =
    player.roleId === ROLE_IDS.ASPECT_YIN || player.roleId === ROLE_IDS.ASPECT_YANG
  const tetherIdx = player.aspectTetherPlayerIndex
  const info = player.reveal?.info

  const kingFakes =
    info?.kingFakeWords ??
    (player.roleId === ROLE_IDS.KING_IMPOSTOR ? player.reveal.kingFakeWordList : null)

  return (
    <MotionDiv
      key={revealed ? 'open' : 'handoff'}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94 }}
      transition={{ type: 'spring', stiffness: 320, damping: 26 }}
      className="flex flex-col gap-6 flex-1 min-h-0 justify-center"
    >
      {!revealed && (
        <MotionDiv
          key="handoff"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center space-y-6"
        >
          <p className="text-circus-cyan text-sm font-bold uppercase tracking-[0.25em]">
            {isBasiliskMode ? 'Silence — the void passes' : 'Shh — passing'}
          </p>
          <h2 className="font-[family-name:var(--font-display)] text-5xl text-circus-yellow leading-tight">
            {isBasiliskMode ? 'The device seeks' : 'Pass the phone to'}
            <span className="block text-circus-red text-6xl mt-1">Player {n}</span>
          </h2>
          <CircusButton onClick={onRevealCard} variant="primary">
            {isBasiliskMode
              ? `I am Player ${n} — open the seal`
              : `I am Player ${n} — reveal my role`}
          </CircusButton>
        </MotionDiv>
      )}

      {revealed && (
        <MotionDiv
          key="card"
          initial={{ opacity: 0, rotateX: -8 }}
          animate={
            isBasiliskMode
              ? {
                  opacity: 1,
                  rotateX: 0,
                  x: [0, -2, 2, -1, 1, 0],
                }
              : { opacity: 1, rotateX: 0 }
          }
          transition={
            isBasiliskMode
              ? {
                  x: { repeat: Infinity, duration: 2.8, ease: 'easeInOut' },
                  opacity: { duration: 0.35 },
                  rotateX: { duration: 0.35 },
                }
              : undefined
          }
          className={`rounded-3xl border-2 p-5 space-y-4 flex flex-col flex-1 min-h-0 relative overflow-hidden ${
            isBasiliskMode
              ? 'border-circus-magenta/50 bg-linear-to-br from-circus-panel via-black to-circus-ink shadow-[0_0_56px_rgba(255,0,64,0.18)]'
              : 'border-circus-magenta/60 bg-linear-to-br from-circus-panel to-circus-ink shadow-[0_0_48px_rgba(255,60,252,0.2)]'
          }`}
        >
          {isBasiliskMode && <BasiliskEyeBackdrop />}
          <div className="flex flex-wrap items-baseline justify-between gap-2 gap-y-1 shrink-0">
            <p className="text-xs font-bold uppercase tracking-widest text-circus-cyan flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
              <InlineStageName
                fallback={fallbackName}
                value={player.displayName}
                onCommit={onUpdateDisplayName}
                onLiveChange={onLiveDisplayNameChange}
              />
              <span className="text-circus-cyan/80">·</span>
              <span>
                {n}/{totalPlayers}
              </span>
            </p>
            <span className="text-circus-yellow text-xs font-bold">
              {isBasiliskMode ? 'Watched' : 'Top secret'}
            </span>
          </div>
          {player.modifier && (
            <div
              className={`rounded-2xl border-2 p-4 space-y-2 shrink-0 relative z-[1] ${
                isBasiliskMode || player.modifier?.isCurse
                  ? 'border-circus-magenta/70 bg-black/70'
                  : 'modifier-neon-flash border-circus-yellow bg-black/50'
              }`}
            >
              <p className="text-circus-magenta font-[family-name:var(--font-display)] text-xl tracking-wide text-center">
                {isBasiliskMode || player.modifier?.isCurse ? 'CURSE' : 'LINGUISTIC MODIFIER'}:{' '}
                {player.modifier.label}
              </p>
              <p className="text-sm text-circus-cyan font-medium leading-snug">{player.modifier.rule}</p>
              <p className="text-center text-circus-red text-xs font-black uppercase tracking-wider pt-1">
                {isBasiliskMode || player.modifier?.isCurse
                  ? 'Break the curse and you forfeit the ritual.'
                  : 'Break this rule and you are DISQUALIFIED.'}
              </p>
            </div>
          )}
          {player.reveal?.basiliskHollowVoid ? (
            <div className="relative z-[1] space-y-3 shrink-0">
              <div className="basilisk-static-void w-full" />
              <p className="text-center text-circus-cyan/60 text-xs uppercase tracking-[0.4em]">
                NO SIGNAL · NO ROLE · MIMIC TO SURVIVE
              </p>
            </div>
          ) : (
            <>
              {player.reveal.title ? (
                <h3 className="font-[family-name:var(--font-display)] text-3xl sm:text-4xl text-white leading-tight break-words shrink-0 relative z-[1]">
                  {player.reveal.title}
                </h3>
              ) : null}
              {player.reveal.blurb ? (
                <p className="text-white/80 text-sm leading-relaxed shrink-0 relative z-[1]">
                  {player.reveal.blurb}
                </p>
              ) : null}
            </>
          )}

          {isBasiliskMode && player.roleId === ROLE_IDS.BASILISK_EXECUTIONER && info?.basiliskExecutionTargetIndex != null && (
            <p className="relative z-[1] text-circus-magenta text-sm sm:text-base font-medium leading-snug border-l-4 border-circus-magenta/70 pl-3 py-1">
              Your mark:{' '}
              <span className="text-circus-yellow font-[family-name:var(--font-display)] text-lg">
                {displayNameForPlayer(allPlayers, info.basiliskExecutionTargetIndex)}
              </span>
            </p>
          )}

          {isBasiliskMode && player.roleId === ROLE_IDS.BASILISK_PARASITE && info?.basiliskParasiteHostIndex != null && (
            <p className="relative z-[1] text-circus-cyan text-sm sm:text-base font-medium leading-snug border-l-4 border-circus-cyan/50 pl-3 py-1">
              Host (your fate is chained to them):{' '}
              <span className="text-circus-yellow font-[family-name:var(--font-display)] text-lg">
                {displayNameForPlayer(allPlayers, info.basiliskParasiteHostIndex)}
              </span>
            </p>
          )}

          {isBasiliskMode && player.roleId === ROLE_IDS.BASILISK_BOSS && info?.basiliskOmniscience?.length > 0 && (
            <div className="relative z-[1] flex-1 min-h-0 flex flex-col gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-circus-magenta shrink-0">
                Dominion sight — every soul
              </p>
              <div className="flex-1 min-h-[8rem] max-h-[40vh] overflow-y-auto rounded-xl border border-circus-magenta/35 bg-black/40 p-3 space-y-2.5">
                {info.basiliskOmniscience.map((row) => (
                  <div
                    key={row.playerIndex}
                    className="text-sm leading-snug border-b border-white/5 pb-2 last:border-0 last:pb-0"
                  >
                    <span className="text-circus-yellow font-bold font-[family-name:var(--font-display)]">
                      {displayNameForPlayer(allPlayers, row.playerIndex)}
                    </span>
                    <span className="text-white/45 text-xs mx-1">·</span>
                    <span className="text-circus-magenta font-semibold">{row.roleTitle}</span>
                    <span className="text-circus-cyan block mt-0.5">
                      {row.words?.length ? (
                        <span className="inline-flex flex-wrap gap-2">
                          {row.words.map((word, i) => (
                            <button
                              key={`${i}-${word}`}
                              type="button"
                              className="inline-block px-2 py-0.5 rounded-lg bg-white/10 text-circus-cyan text-xs font-semibold border border-white/10 hover:bg-white/15 focus:outline-none focus:ring-2 focus:ring-circus-yellow/40"
                              onClick={() => openWordDefinition(word)}
                              aria-label={`Word definition: ${word}`}
                            >
                              {word}
                            </button>
                          ))}
                        </span>
                      ) : (
                        'No word'
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {isAspect && tetherIdx != null && (
            <p className="text-circus-cyan text-sm sm:text-base font-medium leading-snug shrink-0 border-l-4 border-circus-magenta/70 pl-3 py-1">
              You are tethered to{' '}
              <span className="text-circus-yellow font-[family-name:var(--font-display)] text-lg">
                {displayNameForPlayer(allPlayers, tetherIdx)}
              </span>
              . Your fate is tied to theirs.
            </p>
          )}

          <FellowImpostorBlock
            label={info?.fellowListLabel}
            indices={info?.fellowImpostorIndices}
            allPlayers={allPlayers}
          />

          {info?.eyeMasterList?.length > 0 && (
            <div className="flex-1 min-h-0 flex flex-col gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-circus-cyan shrink-0">
                Full table (stage name · true role · words)
              </p>
              <div className="flex-1 min-h-[8rem] max-h-[40vh] overflow-y-auto rounded-xl border border-circus-cyan/35 bg-black/35 p-3 space-y-3">
                {info.eyeMasterList.map((row) => (
                  <div
                    key={row.playerIndex}
                    className="text-sm leading-snug border-b border-white/5 pb-2 last:border-0 last:pb-0 space-y-1"
                  >
                    <p className="text-circus-yellow font-bold font-[family-name:var(--font-display)]">
                      {displayNameForPlayer(allPlayers, row.playerIndex)}
                      <span className="text-white/50 font-normal text-xs mx-1">·</span>
                      <span className="text-circus-magenta">{row.roleTitle}</span>
                    </p>
                    <p className="text-circus-cyan font-medium pl-0">
                      {row.words.length ? (
                        <span className="inline-flex flex-wrap gap-2">
                          {row.words.map((word, i) => (
                            <button
                              key={`${i}-${word}`}
                              type="button"
                              className="inline-block px-2 py-0.5 rounded-lg bg-white/10 text-circus-cyan text-xs font-semibold border border-white/10 hover:bg-white/15 focus:outline-none focus:ring-2 focus:ring-circus-yellow/40"
                              onClick={() => openWordDefinition(word)}
                              aria-label={`Word definition: ${word}`}
                            >
                              {word}
                            </button>
                          ))}
                        </span>
                      ) : (
                        'No word'
                      )}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {player.roleId === ROLE_IDS.KING_IMPOSTOR && Array.isArray(kingFakes) && (
            <div className="flex-1 min-h-0 flex flex-col gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-circus-cyan shrink-0">
                Fakes held by Fake Impostors &amp; Fake Jesters
              </p>
              <ul className="flex-1 min-h-[6rem] max-h-[36vh] overflow-y-auto rounded-xl border border-circus-yellow/35 bg-black/35 p-3 list-none space-y-1.5">
                {kingFakes.length === 0 ? (
                  <li className="text-white/50 text-sm">(none)</li>
                ) : (
                  kingFakes.map((w, wi) => (
                    <li
                      key={`${wi}-${w}`}
                      className="text-circus-cyan text-sm font-medium pl-2 border-l-2 border-circus-magenta/50"
                    >
                      <button
                        type="button"
                        onClick={() => openWordDefinition(w)}
                        className="underline decoration-circus-magenta/70 decoration-2 underline-offset-2 hover:text-white focus:outline-none focus:ring-2 focus:ring-circus-yellow/40"
                        aria-label={`Word definition: ${w}`}
                      >
                        {w}
                      </button>
                    </li>
                  ))
                )}
              </ul>
            </div>
          )}

          {info?.wildcardNote && (
            <p className="text-circus-cyan/90 text-sm font-medium leading-snug shrink-0 border-l-4 border-circus-cyan/40 pl-3">
              {info.wildcardNote}
            </p>
          )}

          {player.reveal.wildcardWordBag?.length > 0 && (
            <div className="flex-1 min-h-0 flex flex-col gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-circus-cyan shrink-0">
                Shuffled words (order meaningless)
              </p>
              <div className="flex flex-wrap gap-2 flex-1 min-h-[5rem] max-h-[32vh] overflow-y-auto rounded-xl border border-circus-cyan/35 bg-black/35 p-3 content-start">
                {player.reveal.wildcardWordBag.map((w, idx) => (
                  <button
                    key={`${idx}-${w}`}
                    className="inline-block px-2.5 py-1 rounded-lg bg-white/10 text-circus-cyan text-sm font-semibold border border-white/10"
                    type="button"
                    onClick={() => openWordDefinition(w)}
                    aria-label={`Word definition: ${w}`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!player.reveal?.basiliskHollowVoid && (
            <WordRowsBlock rows={info?.wordRows} onWordTap={openWordDefinition} />
          )}

          {player.reveal.secretActions?.length > 0 && (
            <div className="space-y-2 shrink-0">
              {player.reveal.secretActions.map((a) => (
                <CircusButton key={a} variant="secondary" className="!min-h-12 text-base">
                  {a}
                </CircusButton>
              ))}
            </div>
          )}
          <CircusButton onClick={onHideAndPass} variant="ghost" className="shrink-0">
            Hide &amp; pass
          </CircusButton>

          {definitionModal && (
            <div className="fixed inset-0 z-[999] flex items-center justify-center bg-black/70 p-4">
              <div
                className="w-full max-w-md rounded-2xl border border-white/10 bg-circus-ink/95 shadow-[0_0_48px_rgba(255,60,252,0.18)] p-4 space-y-3"
                role="dialog"
                aria-modal="true"
                aria-label="Word definition"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-circus-yellow text-lg font-bold font-[family-name:var(--font-display)]">
                      {definitionModal.word}
                    </p>
                    <p className="text-xs text-white/60 uppercase tracking-widest">Definition</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDefinitionModal(null)}
                    className="rounded-xl border border-white/15 bg-black/30 text-white/90 px-3 py-1.5 font-semibold hover:bg-white/10"
                    aria-label="Close definition"
                  >
                    Close
                  </button>
                </div>
                <p className="text-white/80 text-sm leading-relaxed">{definitionModal.definition}</p>
              </div>
            </div>
          )}
        </MotionDiv>
      )}
    </MotionDiv>
  )
}
