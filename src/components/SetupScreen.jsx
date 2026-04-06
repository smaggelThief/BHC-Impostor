import { motion } from 'framer-motion'
import { useMemo, useState } from 'react'
import { ROLE_IDS } from '../gameLogic'
import { CircusButton } from './CircusButton'

const MotionDiv = motion.div

const CRAZY_LABELS = {
  1: 'Basic',
  2: 'Normal',
  3: 'Wild',
  4: 'Chaos',
}

const MAX_PLAYERS = 64

const NON_BASILISK_ROLE_ROWS = [
  { id: ROLE_IDS.CIVILIAN, label: 'Civilian' },
  { id: ROLE_IDS.STRAIGHT_IMPOSTOR, label: 'Straight Impostor' },
  { id: ROLE_IDS.HINT_IMPOSTOR, label: 'Hint Impostor' },
  { id: ROLE_IDS.FAKE_IMPOSTOR, label: 'Fake Impostor' },
  { id: ROLE_IDS.HALF_IMPOSTOR, label: 'Half Impostor' },
  { id: ROLE_IDS.JESTER, label: 'Jester' },
  { id: ROLE_IDS.BLIND_JESTER, label: 'Blind Jester' },
  { id: ROLE_IDS.FAKE_JESTER, label: 'Fake Jester' },
  { id: ROLE_IDS.TRUE_JESTER, label: 'True Jester' },
  { id: ROLE_IDS.PRIME_JESTER, label: 'Prime Jester' },
  { id: ROLE_IDS.DETECTIVE, label: 'Detective' },
  { id: ROLE_IDS.WILDCARD, label: 'Wildcard' },
  { id: ROLE_IDS.PRIME_IMPOSTOR, label: 'Prime Impostor' },
  { id: ROLE_IDS.KING_IMPOSTOR, label: 'King Impostor' },
  { id: ROLE_IDS.FAKE_FAKE_IMPOSTOR, label: 'Hint Impostor (Fake Fake Impostor)' },
  { id: ROLE_IDS.THE_ASSIST, label: 'The Assist' },
  { id: ROLE_IDS.EYE_OF_CHAOS, label: 'Eye of Chaos' },
  { id: ROLE_IDS.ASPECT_YIN, label: 'Aspect of Yin' },
  { id: ROLE_IDS.ASPECT_YANG, label: 'Aspect of Yang' },
]

const BASILISK_ROLE_ROWS = [
  { id: ROLE_IDS.BASILISK_BOSS, label: 'The Basilisk' },
  { id: ROLE_IDS.BASILISK_EXECUTIONER, label: 'The Executioner' },
  { id: ROLE_IDS.BASILISK_PARASITE, label: 'The Parasite' },
  { id: ROLE_IDS.BASILISK_FRAGMENT, label: 'The Fragment' },
  { id: ROLE_IDS.BASILISK_HOLLOW, label: 'The Hollow' },
  { id: ROLE_IDS.BASILISK_FALSE_PROPHET, label: 'False Prophet (Chosen One mask)' },
  { id: ROLE_IDS.BASILISK_TRAITOR_CIVILIAN, label: 'Traitor Civilian' },
]

const ALL_ROLE_ROWS = [...NON_BASILISK_ROLE_ROWS, ...BASILISK_ROLE_ROWS]

const LINGUISTIC_MODIFIER_ROWS = [
  { id: 'LETTER_LOCK', label: 'Letter Lock' },
  { id: 'SYLLABLE_COUNT', label: 'Syllable Count' },
  { id: 'AFFIX_RULE', label: 'Prefix/Suffix Requirement' },
  { id: 'STRICT_WORD_COUNT', label: 'Strict Word Count' },
]

const BASILISK_CURSE_ROWS = [
  { id: 'CURSE_THIRD', label: 'Curse of the Third' },
  { id: 'CURSE_ECHO', label: 'Curse of the Echo' },
  { id: 'CURSE_STATIC', label: 'Curse of the Static' },
  { id: 'CURSE_FORBIDDEN_LETTER', label: 'Curse of the Forbidden Letter' },
]

function clampInt(n, min, max) {
  const x = Number.isFinite(n) ? Math.floor(n) : min
  return Math.max(min, Math.min(max, x))
}

function CounterRow({ label, value, onChange, disabledMinus = false, disabledPlus = false }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-1">
      <span className="min-w-0 text-sm font-semibold text-white/85 leading-snug break-words pr-1">
        {label}
      </span>
      <div className="grid grid-cols-[2.25rem_2.5rem_2.25rem] items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => onChange(Math.max(0, value - 1))}
          disabled={disabledMinus || value <= 0}
          className="h-9 w-9 rounded-xl border border-white/15 bg-black/30 text-white/90 font-black hover:bg-white/10 disabled:opacity-40"
          aria-label={`Decrease ${label}`}
        >
          −
        </button>
        <span className="text-center tabular-nums font-[family-name:var(--font-display)] text-xl text-circus-cyan">
          {value}
        </span>
        <button
          type="button"
          onClick={() => onChange(value + 1)}
          disabled={disabledPlus}
          className="h-9 w-9 rounded-xl border border-white/15 bg-black/30 text-white/90 font-black hover:bg-white/10 disabled:opacity-40"
          aria-label={`Increase ${label}`}
        >
          +
        </button>
      </div>
    </div>
  )
}

export function SetupScreen({
  playerCount,
  setPlayerCount,
  crazinessLevel,
  setCrazinessLevel,
  wordNiche,
  setWordNiche,
  hasTwoWords,
  setHasTwoWords,
  modifiersEnabled,
  setModifiersEnabled,
  isBasiliskMode,
  setIsBasiliskMode,
  onStart,
}) {
  const [advancedEnabled, setAdvancedEnabled] = useState(false)
  const [roleCounts, setRoleCounts] = useState(() => Object.create(null))
  const [basiliskRoleCounts, setBasiliskRoleCounts] = useState(() => Object.create(null))
  const [modifierCounts, setModifierCounts] = useState(() => Object.create(null))
  const [curseCounts, setCurseCounts] = useState(() => Object.create(null))

  const minPlayers = isBasiliskMode ? 5 : 3
  const safePlayerCount = clampInt(playerCount, minPlayers, MAX_PLAYERS)

  const roleSum = useMemo(() => {
    return ALL_ROLE_ROWS.reduce((acc, r) => {
      const isB = BASILISK_ROLE_ROWS.some((x) => x.id === r.id)
      const source = isB ? basiliskRoleCounts : roleCounts
      return acc + (Number(source[r.id]) || 0)
    }, 0)
  }, [roleCounts, basiliskRoleCounts])

  const modifierSum = useMemo(() => {
    return [...LINGUISTIC_MODIFIER_ROWS, ...BASILISK_CURSE_ROWS].reduce((acc, r) => {
      const isC = BASILISK_CURSE_ROWS.some((x) => x.id === r.id)
      const source = isC ? curseCounts : modifierCounts
      return acc + (Number(source[r.id]) || 0)
    }, 0)
  }, [modifierCounts, curseCounts])

  const advancedErrors = useMemo(() => {
    if (!advancedEnabled) return []

    const errs = []
    if (roleSum > safePlayerCount) errs.push('Role counts exceed player count.')
    if (modifierSum > safePlayerCount) errs.push('Modifier counts exceed player count.')

    {
      const get = (id) => {
        const isB = BASILISK_ROLE_ROWS.some((x) => x.id === id)
        return Number((isB ? basiliskRoleCounts : roleCounts)[id]) || 0
      }
      if (get(ROLE_IDS.TRUE_JESTER) > 0 && get(ROLE_IDS.JESTER) === 0) {
        errs.push('True Jester requires at least 1 Jester.')
      }
      if (get(ROLE_IDS.PRIME_JESTER) > 0 && get(ROLE_IDS.TRUE_JESTER) === 0) {
        errs.push('Prime Jester requires at least 1 True Jester.')
      }
      const aspects = get(ROLE_IDS.ASPECT_YIN) + get(ROLE_IDS.ASPECT_YANG)
      if (aspects > 0 && get(ROLE_IDS.JESTER) + get(ROLE_IDS.STRAIGHT_IMPOSTOR) === 0) {
        errs.push('Aspect roles require at least 1 Jester or Straight Impostor (tether anchor).')
      }
      if (!hasTwoWords && get(ROLE_IDS.HALF_IMPOSTOR) > 0) {
        errs.push('Half Impostor requires Two-word mode.')
      }
    }

    return errs
  }, [
    advancedEnabled,
    roleSum,
    modifierSum,
    safePlayerCount,
    roleCounts,
    basiliskRoleCounts,
    hasTwoWords,
  ])

  const canStart = !advancedEnabled || advancedErrors.length === 0

  return (
    <MotionDiv
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ type: 'spring', stiffness: 280, damping: 28 }}
      className="flex flex-col gap-8 flex-1 relative"
    >
      <div className="absolute top-0 right-0 z-10 flex items-center gap-2">
        <label className="flex items-center gap-2 cursor-pointer select-none text-right max-w-[11rem]">
          <span
            className={`text-[10px] font-bold uppercase tracking-wider leading-tight ${isBasiliskMode ? 'text-circus-magenta' : 'text-white/50'}`}
          >
            Dominion of the Basilisk
          </span>
          <input
            type="checkbox"
            checked={isBasiliskMode}
            onChange={(e) => {
              const on = e.target.checked
              setIsBasiliskMode(on)
              if (on && playerCount < 5) setPlayerCount(5)
            }}
            className="size-5 accent-circus-magenta rounded border-2 border-white/30 shrink-0"
            aria-label="Dominion of the Basilisk experimental mode"
          />
        </label>
      </div>

      <header className="text-center space-y-2 pt-8">
        <p
          className={`text-sm font-bold uppercase tracking-[0.2em] ${isBasiliskMode ? 'text-circus-cyan' : 'text-circus-cyan'}`}
        >
          {isBasiliskMode ? 'The void watches' : 'Pass & Play'}
        </p>
        <h1
          className={`font-[family-name:var(--font-display)] text-5xl leading-none text-transparent bg-clip-text drop-shadow-[0_0_24px_rgba(255,60,252,0.35)] ${
            isBasiliskMode
              ? 'bg-linear-to-br from-circus-cyan via-circus-yellow to-circus-magenta'
              : 'bg-linear-to-br from-circus-yellow via-circus-red to-circus-magenta'
          }`}
        >
          {isBasiliskMode ? 'Dominion of the Basilisk' : 'BHC Impostor'}
        </h1>
        <p className="text-white/75 text-sm max-w-[28ch] mx-auto">
          {isBasiliskMode
            ? 'Experimental ritual. Curses. No mercy.'
            : 'One phone, many traitors.'}
        </p>
      </header>

      <section
        className={`rounded-3xl border-2 p-5 space-y-6 backdrop-blur-sm ${
          isBasiliskMode
            ? 'border-circus-magenta/40 bg-circus-panel/90 shadow-[0_0_48px_rgba(255,0,64,0.12)]'
            : 'border-circus-blue/50 bg-circus-panel/80 shadow-[0_0_40px_rgba(45,123,255,0.15)]'
        }`}
      >
        <label className="block space-y-2">
          <span className="text-circus-yellow font-bold text-sm uppercase tracking-wider">
            Players
          </span>
          <div className="flex items-center gap-4">
            <input
              type="range"
              min={minPlayers}
              max={MAX_PLAYERS}
              value={safePlayerCount}
              onChange={(e) => setPlayerCount(clampInt(Number(e.target.value), minPlayers, MAX_PLAYERS))}
              className="flex-1 accent-circus-red h-3"
            />
            <input
              type="number"
              min={minPlayers}
              max={MAX_PLAYERS}
              inputMode="numeric"
              value={safePlayerCount}
              onChange={(e) => {
                const next = clampInt(Number(e.target.value), minPlayers, MAX_PLAYERS)
                setPlayerCount(next)
              }}
              className="w-20 min-h-12 rounded-xl border-2 border-circus-cyan/40 bg-circus-ink px-3 text-circus-cyan font-[family-name:var(--font-display)] text-2xl tabular-nums text-right focus:outline-none focus:ring-2 focus:ring-circus-yellow"
              aria-label="Player count"
            />
          </div>
          {isBasiliskMode && (
            <p className="text-xs text-circus-cyan/80">Minimum 5 souls for the Basilisk.</p>
          )}
        </label>

        {!isBasiliskMode && (
          <>
            <label className="block space-y-2">
              <span className="text-circus-yellow font-bold text-sm uppercase tracking-wider">
                Craziness — {CRAZY_LABELS[crazinessLevel]}
              </span>
              <input
                type="range"
                min={1}
                max={4}
                step={1}
                value={crazinessLevel}
                onChange={(e) => setCrazinessLevel(Number(e.target.value))}
                className="w-full accent-circus-magenta h-3"
              />
              <p className="text-xs text-white/60">
                Basic = Civs + Straight Impostors only. Normal adds Fakes / Half / Jester. Wild adds
                Detective, Wildcard, Hint, Fake Jester, True Jester. Chaos unlocks Boss roles and Prime
                Jester.
              </p>
            </label>

            <label className="block space-y-2">
              <span className="text-circus-yellow font-bold text-sm uppercase tracking-wider">
                Word nicheness
              </span>
              <select
                value={wordNiche}
                onChange={(e) => setWordNiche(e.target.value)}
                className="w-full min-h-12 rounded-xl border-2 border-circus-cyan/40 bg-circus-ink px-3 text-white font-medium focus:outline-none focus:ring-2 focus:ring-circus-yellow"
              >
                <option value="tutorial">Tutorial / hidden — simplest pool</option>
                <option value="easy">Easy — everyday-to-mid vocabulary</option>
                <option value="medium">Medium — juicier vocabulary</option>
                <option value="hard">Hard — niche &amp; spicy</option>
              </select>
            </label>

            <label className="flex items-start gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={hasTwoWords}
                onChange={(e) => setHasTwoWords(e.target.checked)}
                className="mt-1 size-5 accent-circus-red rounded border-2 border-white/30"
              />
              <span>
                <span className="font-bold text-circus-yellow block">Two-word mode</span>
                <span className="text-sm text-white/65">
                  Required for Half Impostor and richer Detective / Wildcard reads.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={modifiersEnabled}
                onChange={(e) => setModifiersEnabled(e.target.checked)}
                className="mt-1 size-5 accent-circus-magenta rounded border-2 border-white/30"
              />
              <span>
                <span className="font-bold text-circus-magenta block">Linguistic modifiers</span>
                <span className="text-sm text-white/65">
                  ~40% of players get a strict linguistic clue rule (letter lock, syllables, affix, word
                  count).
                </span>
              </span>
            </label>
          </>
        )}

        <div className="pt-2 border-t border-white/10 space-y-4">
          <label className="flex items-start gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={advancedEnabled}
              onChange={(e) => setAdvancedEnabled(e.target.checked)}
              className="mt-1 size-5 accent-circus-cyan rounded border-2 border-white/30"
            />
            <span>
              <span className="font-bold text-circus-cyan block">Full control menu</span>
              <span className="text-sm text-white/65">
                Choose exact role and modifier counts with +/- counters.
              </span>
            </span>
          </label>

          {advancedEnabled && (
            <div className="rounded-2xl border border-white/10 bg-black/30 p-4 space-y-4 overflow-hidden">
              <div className="space-y-3">
                <div className="space-y-2 min-w-0">
                  <p className="text-xs font-bold uppercase tracking-widest text-circus-yellow">
                    Roles{' '}
                    {roleSum < safePlayerCount ? `(autofill +${safePlayerCount - roleSum})` : ''}
                  </p>
                  <div className="max-h-[18rem] overflow-y-auto pr-1 space-y-1">
                    {ALL_ROLE_ROWS.map((r) => {
                      const isB = BASILISK_ROLE_ROWS.some((x) => x.id === r.id)
                      const source = isB ? basiliskRoleCounts : roleCounts
                      const setSource = isB ? setBasiliskRoleCounts : setRoleCounts
                      const value = Number(source[r.id]) || 0
                      return (
                        <CounterRow
                          key={r.id}
                          label={r.label}
                          value={value}
                          onChange={(next) =>
                            setSource((prev) => ({
                              ...prev,
                              [r.id]: clampInt(next, 0, safePlayerCount),
                            }))
                          }
                        />
                      )
                    })}
                  </div>
                  {!isBasiliskMode && (
                    <p className="text-xs text-white/60">
                      Basilisk roles can be mixed into normal games via this menu.
                    </p>
                  )}
                </div>

                <div className="space-y-2 min-w-0">
                  <p className="text-xs font-bold uppercase tracking-widest text-circus-magenta">
                    {isBasiliskMode ? 'Curses' : 'Modifiers'}{' '}
                    {modifierSum < safePlayerCount
                      ? `(autofill none +${safePlayerCount - modifierSum})`
                      : ''}
                  </p>
                  <div className="max-h-[18rem] overflow-y-auto pr-1 space-y-1">
                    {[...LINGUISTIC_MODIFIER_ROWS, ...BASILISK_CURSE_ROWS].map((m) => {
                      const isC = BASILISK_CURSE_ROWS.some((x) => x.id === m.id)
                      const source = isC ? curseCounts : modifierCounts
                      const setSource = isC ? setCurseCounts : setModifierCounts
                      const value = Number(source[m.id]) || 0
                      return (
                        <CounterRow
                          key={m.id}
                          label={m.label}
                          value={value}
                          onChange={(next) =>
                            setSource((prev) => ({
                              ...prev,
                              [m.id]: clampInt(next, 0, safePlayerCount),
                            }))
                          }
                        />
                      )
                    })}
                  </div>
                  {!isBasiliskMode && (
                    <p className="text-xs text-white/60">
                      Basilisk curses apply to Basilisk-role players, even in normal games.
                    </p>
                  )}
                </div>
              </div>

              {advancedErrors.length > 0 && (
                <div className="rounded-xl border border-circus-red/40 bg-circus-red/10 p-3 space-y-1">
                  <p className="text-xs font-black uppercase tracking-widest text-circus-red">
                    Fix before starting
                  </p>
                  <ul className="text-sm text-white/80 list-disc pl-5 space-y-0.5">
                    {advancedErrors.map((e) => (
                      <li key={e}>{e}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      <CircusButton
        onClick={() => {
          if (!advancedEnabled) return onStart()
          const payload = {
            controlMode: 'overridden',
            roleCounts: { ...roleCounts, ...basiliskRoleCounts },
            modifierCounts,
            curseCounts,
          }
          return onStart(payload)
        }}
        variant="primary"
        disabled={!canStart}
      >
        {isBasiliskMode ? 'COMMENCE' : 'Start game'}
      </CircusButton>
    </MotionDiv>
  )
}
