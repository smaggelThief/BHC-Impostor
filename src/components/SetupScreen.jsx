import { motion } from 'framer-motion'
import { CircusButton } from './CircusButton'

const MotionDiv = motion.div

const CRAZY_LABELS = {
  1: 'Basic',
  2: 'Normal',
  3: 'Wild',
  4: 'Chaos',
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
              min={isBasiliskMode ? 5 : 3}
              max={16}
              value={playerCount}
              onChange={(e) => setPlayerCount(Number(e.target.value))}
              className="flex-1 accent-circus-red h-3"
            />
            <span className="font-[family-name:var(--font-display)] text-4xl text-circus-cyan tabular-nums w-12 text-right">
              {playerCount}
            </span>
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
      </section>

      <CircusButton onClick={onStart} variant="primary">
        {isBasiliskMode ? 'COMMENCE' : 'Start game'}
      </CircusButton>
    </MotionDiv>
  )
}
