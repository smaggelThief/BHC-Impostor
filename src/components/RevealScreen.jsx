import { motion } from 'framer-motion'
import { displayNameForPlayer, ROLE_IDS } from '../gameLogic'
import { CircusButton } from './CircusButton'

const MotionDiv = motion.div
const MotionArticle = motion.article

export function RevealScreen({ session, onNewGame }) {
  const { players, flags } = session
  const basilisk = Boolean(flags?.isBasiliskMode)

  return (
    <MotionDiv
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 26 }}
      className="flex flex-col flex-1 min-h-0 gap-4"
    >
      <header className="text-center space-y-1 shrink-0">
        <p className="text-circus-cyan text-xs font-bold uppercase tracking-[0.2em]">
          {basilisk ? 'The veil burns away' : 'The truth'}
        </p>
        <h2 className="font-[family-name:var(--font-display)] text-4xl text-circus-yellow drop-shadow-[0_0_20px_rgba(255,230,0,0.35)]">
          {basilisk ? 'The Harvest' : 'Big reveal'}
        </h2>
        <p className="text-white/65 text-sm px-2">
          {basilisk
            ? 'True roles, words, and curses — the ritual is laid bare.'
            : 'Stage names, real roles, words, and linguistic modifier rules (where assigned).'}
        </p>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-3 pb-2">
        {players.map((p, idx) => (
          <MotionArticle
            key={p.playerIndex}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: idx * 0.04 }}
            className="rounded-2xl border-2 border-circus-magenta/50 bg-linear-to-br from-circus-panel/95 to-circus-ink/90 p-4 shadow-[0_0_24px_rgba(255,60,252,0.12)]"
          >
            <div className="flex flex-wrap items-baseline gap-2 gap-y-1 border-b border-white/10 pb-2 mb-2">
              <span className="font-[family-name:var(--font-display)] text-2xl text-circus-cyan">
                {p.displayName || `Player ${p.playerIndex}`}
              </span>
              <span className="text-white/40">|</span>
              <span className="font-bold text-circus-yellow text-base sm:text-lg">
                {p.postGame.roleRevealNote || p.postGame.actualRoleTitle}
              </span>
            </div>
            {(p.roleId === ROLE_IDS.ASPECT_YIN || p.roleId === ROLE_IDS.ASPECT_YANG) &&
              p.aspectTetherPlayerIndex != null && (
                <p className="text-sm text-circus-yellow font-medium mb-2">
                  Tethered to{' '}
                  <span className="text-circus-cyan">
                    {displayNameForPlayer(players, p.aspectTetherPlayerIndex)}
                  </span>
                </p>
              )}
            {p.roleId === ROLE_IDS.BASILISK_BOSS && p.reveal?.info?.basiliskOmniscience?.length > 0 ? (
              <div className="text-sm text-white/90 font-medium mb-2 space-y-1.5">
                <span className="text-circus-magenta/90">Dominion sight: </span>
                <ul className="list-none space-y-2 pl-0">
                  {p.reveal.info.basiliskOmniscience.map((row) => (
                    <li key={row.playerIndex} className="leading-snug">
                      <span className="text-circus-yellow font-[family-name:var(--font-display)]">
                        {displayNameForPlayer(players, row.playerIndex)}
                      </span>
                      <span className="text-white/45 text-xs mx-1">·</span>
                      <span className="text-circus-magenta font-semibold">{row.roleTitle}</span>
                      <span className="text-circus-cyan block mt-0.5 pl-0">
                        {row.words?.length ? row.words.join(', ') : 'No word'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : p.roleId === ROLE_IDS.EYE_OF_CHAOS && p.reveal?.info?.eyeMasterList?.length > 0 ? (
              <div className="text-sm text-white/90 font-medium mb-2 space-y-1.5">
                <span className="text-circus-cyan/90">Full table: </span>
                <ul className="list-none space-y-2 pl-0">
                  {p.reveal.info.eyeMasterList.map((row) => (
                    <li key={row.playerIndex} className="leading-snug">
                      <span className="text-circus-yellow font-[family-name:var(--font-display)]">
                        {displayNameForPlayer(players, row.playerIndex)}
                      </span>
                      <span className="text-white/45 text-xs mx-1">·</span>
                      <span className="text-circus-magenta font-semibold">{row.roleTitle}</span>
                      <span className="text-circus-cyan block mt-0.5 pl-0">
                        {row.words.length ? row.words.join(', ') : 'No word'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="text-sm text-white/90 font-medium mb-2">
                <span className="text-circus-cyan/90">Words: </span>
                {p.postGame.heldWords}
              </p>
            )}
            {p.modifier && (
              <p className="text-xs text-circus-magenta font-semibold mb-2 leading-snug">
                <span className="text-circus-yellow/90">
                  {basilisk || p.modifier.isCurse ? 'Curse' : 'Linguistic modifier'}:{' '}
                </span>
                {p.modifier.label} — {p.modifier.rule}
              </p>
            )}
            <p className="text-xs text-white/70 leading-relaxed border-l-2 border-circus-blue/60 pl-3">
              {p.postGame.winCondition}
            </p>
          </MotionArticle>
        ))}
      </div>

      <CircusButton variant="primary" onClick={onNewGame} className="shrink-0 mt-2">
        New game
      </CircusButton>
    </MotionDiv>
  )
}
