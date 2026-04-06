import { motion } from 'framer-motion'
import { CircusButton } from './CircusButton'

const MotionDiv = motion.div

function VotingBlock({ flags, crazinessLevel = 1 }) {
  const tier3Plus = crazinessLevel >= 3
  const tier4 = crazinessLevel >= 4

  let body =
    'Tiers 1–2 (Basic / Normal): one vote per round — pick your strongest Impostor suspect.'

  if (crazinessLevel >= 3 && !flags.hasTrueJester && !flags.hasPrimeJester) {
    body =
      'Wild+ table: one Impostor vote per round. If a True or Prime Jester banner appears, dual-voting rules apply instead.'
  }

  if (flags.hasPrimeJester && tier4) {
    body =
      'Chaos (tier 4) — Prime Jester is live: each player casts TWO votes every round — one for your top Impostor suspect, and one for your Prime Jester suspect. Both count.'
  } else if (flags.hasTrueJester && tier3Plus) {
    body =
      'Wild (tier 3+) — True Jester is live: each player casts TWO votes every round — one for your top Impostor suspect, and one for your True Jester suspect. Both count.'
  }

  return (
    <div className="rounded-3xl border-2 border-circus-cyan/50 bg-circus-panel/90 p-5 space-y-2 text-left">
      <p className="text-xs uppercase tracking-widest text-circus-yellow font-bold">
        Voting instructions
      </p>
      <p className="text-base font-semibold text-white leading-snug">{body}</p>
    </div>
  )
}

export function SummaryScreen({ session, onShowReveal, onNewGame }) {
  const { flags, crazinessLevel = 1 } = session
  const basilisk = Boolean(flags?.isBasiliskMode)
  const startAlert = session.startAlert

  return (
    <MotionDiv
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 24 }}
      className="flex flex-col gap-5 flex-1"
    >
      <header className="text-center space-y-1">
        <h2 className="font-[family-name:var(--font-display)] text-4xl text-circus-yellow">
          {basilisk ? 'The threshold' : 'Public dashboard'}
        </h2>
        <p className="text-white/65 text-sm">
          {basilisk
            ? 'No words or roles here — only who has seen their seal.'
            : 'Everyone can look — no words or roles are shown here.'}
        </p>
      </header>

      {flags.cursesActive && (
        <MotionDiv
          initial={{ scale: 0.98, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="rounded-2xl border-4 border-circus-magenta bg-circus-red/20 px-3 py-4 text-center shadow-[0_0_28px_rgba(255,0,64,0.3)]"
        >
          <p className="font-[family-name:var(--font-display)] text-lg sm:text-xl text-circus-magenta leading-tight">
            CURSES ARE ACTIVE — MOST SOULS ARE BOUND
          </p>
          <p className="text-xs text-white/70 mt-1">Which curse? Hidden until the Harvest.</p>
        </MotionDiv>
      )}

      {!basilisk && flags.modifiersActive && !flags.cursesActive && (
        <MotionDiv
          initial={{ scale: 0.98, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="rounded-2xl border-4 border-circus-magenta bg-circus-red/15 px-3 py-4 text-center shadow-[0_0_28px_rgba(255,60,252,0.25)]"
        >
          <p className="font-[family-name:var(--font-display)] text-lg sm:text-xl text-circus-yellow leading-tight">
            ⚠️ LINGUISTIC MODIFIERS ARE ACTIVE IN THE CIRCUS ⚠️
          </p>
          <p className="text-xs text-white/70 mt-1">Who has one? That stays secret.</p>
        </MotionDiv>
      )}

      {startAlert?.firstPlayerIndex != null && startAlert?.direction && (
        <MotionDiv
          initial={{ scale: 0.98, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="rounded-3xl border-2 border-circus-yellow/45 bg-black/30 p-5 text-center shadow-[0_0_26px_rgba(255,230,0,0.18)]"
        >
          <p className="text-xs uppercase tracking-widest text-circus-yellow font-bold">
            Who goes first?
          </p>
          <p className="font-[family-name:var(--font-display)] text-3xl text-circus-cyan mt-2 leading-tight">
            {session.players[startAlert.firstPlayerIndex - 1]?.displayName ||
              `Player ${startAlert.firstPlayerIndex}`}
          </p>
          <p className="text-white/75 text-sm mt-2 font-semibold">
            Go{' '}
            <span className="text-circus-magenta">
              {startAlert.direction === 'counterclockwise' ? 'counter‑clockwise' : 'clockwise'}
            </span>
            .
          </p>
        </MotionDiv>
      )}

      <div className="rounded-2xl border border-circus-cyan/30 bg-black/20 p-4 space-y-2">
        <p className="text-xs uppercase tracking-widest text-circus-cyan font-bold text-center">
          Cast — seen their card
        </p>
        <ul className="space-y-1.5 text-left">
          {session.players.map((p) => (
            <li
              key={p.playerIndex}
              className="flex justify-between gap-2 text-sm border-b border-white/5 pb-1.5 last:border-0"
            >
              <span className="font-semibold text-white">
                {p.displayName || `Player ${p.playerIndex}`}
              </span>
              <span className="text-circus-yellow shrink-0">✓ Ready</span>
            </li>
          ))}
        </ul>
      </div>

      {!basilisk && flags.showFakeImpostorWarning && (
        <MotionDiv
          initial={{ scale: 0.98, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="rounded-2xl border-2 border-white/20 bg-white/5 px-4 py-4 text-center"
        >
          <p className="font-semibold text-white/95 italic">
            ⚠️ <em>Fake Impostors might be among you…</em>
          </p>
        </MotionDiv>
      )}

      {!basilisk && flags.hasPrimeJester && (
        <MotionDiv
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="rounded-2xl border-4 border-circus-magenta bg-circus-red/20 px-4 py-4 text-center"
        >
          <p className="font-[family-name:var(--font-display)] text-2xl text-circus-yellow tracking-wide">
            ⚠️ A PRIME JESTER IS IN PLAY ⚠️
          </p>
        </MotionDiv>
      )}

      {!basilisk && flags.hasTrueJester && (
        <MotionDiv
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="rounded-2xl border-4 border-circus-yellow bg-circus-blue/25 px-4 py-4 text-center"
        >
          <p className="font-[family-name:var(--font-display)] text-2xl text-circus-cyan tracking-wide">
            ⚠️ A TRUE JESTER IS IN PLAY ⚠️
          </p>
        </MotionDiv>
      )}

      {!basilisk && flags.hasJester && !flags.hasTrueJester && !flags.hasPrimeJester && (
        <MotionDiv
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="rounded-2xl border-4 border-circus-yellow bg-circus-red/25 px-4 py-5 text-center shadow-[0_0_32px_rgba(255,230,0,0.35)]"
        >
          <p className="font-[family-name:var(--font-display)] text-3xl text-circus-yellow tracking-wide">
            ⚠️ A JESTER IS IN PLAY ⚠️
          </p>
          <p className="text-xs text-white/80 mt-2">
            Someone may be fishing for votes — stay sharp.
          </p>
        </MotionDiv>
      )}

      {!basilisk && flags.aspectInPlay && (
        <MotionDiv
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="rounded-2xl border-4 border-circus-magenta bg-circus-blue/20 px-4 py-5 text-center"
        >
          <p className="font-[family-name:var(--font-display)] text-2xl text-circus-cyan leading-tight">
            ⚠️ A JESTER OR IMPOSTOR IS IN PLAY ⚠️
          </p>
          <p className="text-xs text-white/75 mt-2">Aspect of Yin / Yang — win overrides are live.</p>
        </MotionDiv>
      )}

      {basilisk ? (
        <div className="rounded-3xl border-2 border-circus-magenta/40 bg-black/40 p-5 text-left">
          <p className="text-xs uppercase tracking-widest text-circus-magenta font-bold mb-2">
            Dominion vote
          </p>
          <p className="text-base font-semibold text-white leading-snug">
            Hostless ritual: agree on one vote per round. The Basilisk knows all — but speaking its
            true name correctly ends it. Trust nothing you see on the surface.
          </p>
        </div>
      ) : (
        <VotingBlock flags={flags} crazinessLevel={crazinessLevel} />
      )}

      <CircusButton variant="primary" onClick={onShowReveal}>
        {basilisk ? 'The Harvest — end ritual' : 'Big reveal — end game'}
      </CircusButton>

      <CircusButton variant="ghost" onClick={onNewGame}>
        {basilisk ? 'Abandon ritual (skip Harvest)' : 'New circus (skip reveal)'}
      </CircusButton>
    </MotionDiv>
  )
}
