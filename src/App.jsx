import { AnimatePresence } from 'framer-motion'
import { useCallback, useEffect, useState } from 'react'
import { createGameSession } from './gameLogic'
import { PassPlayScreen } from './components/PassPlayScreen'
import { SetupScreen } from './components/SetupScreen'
import { RevealScreen } from './components/RevealScreen'
import { SummaryScreen } from './components/SummaryScreen'

export default function App() {
  const [phase, setPhase] = useState('setup')
  const [session, setSession] = useState(null)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)

  const [playerCount, setPlayerCount] = useState(6)
  const [crazinessLevel, setCrazinessLevel] = useState(2)
  const [wordNiche, setWordNiche] = useState('easy')
  const [hasTwoWords, setHasTwoWords] = useState(false)
  const [modifiersEnabled, setModifiersEnabled] = useState(false)
  const [isBasiliskMode, setIsBasiliskMode] = useState(false)

  useEffect(() => {
    document.documentElement.classList.toggle('theme-void', isBasiliskMode)
    return () => document.documentElement.classList.remove('theme-void')
  }, [isBasiliskMode])

  const startGame = useCallback((control = null) => {
    const next = createGameSession({
      playerCount,
      crazinessLevel,
      hasTwoWords,
      wordNiche,
      modifiersEnabled,
      isBasiliskMode,
      ...(control && typeof control === 'object' ? control : null),
    })
    setSession(next)
    setCurrentIndex(0)
    setRevealed(false)
    setPhase('pass')
  }, [playerCount, crazinessLevel, hasTwoWords, wordNiche, modifiersEnabled, isBasiliskMode])

  const currentPlayer = session?.players[currentIndex]

  const revealCard = useCallback(() => setRevealed(true), [])

  const updateDisplayName = useCallback(
    (name) => {
      const label = name.trim() || `Player ${currentIndex + 1}`
      setSession((s) => {
        if (!s) return s
        return {
          ...s,
          players: s.players.map((p, i) =>
            i === currentIndex ? { ...p, displayName: label } : p,
          ),
        }
      })
    },
    [currentIndex],
  )

  const liveDisplayNameChange = useCallback(
    (raw) => {
      setSession((s) => {
        if (!s) return s
        const label = raw.length ? raw : `Player ${currentIndex + 1}`
        return {
          ...s,
          players: s.players.map((p, i) =>
            i === currentIndex ? { ...p, displayName: label } : p,
          ),
        }
      })
    },
    [currentIndex],
  )

  const handleHideAndPass = () => {
    setRevealed(false)
    if (!session) return
    if (currentIndex + 1 >= session.players.length) {
      setPhase('summary')
    } else {
      setCurrentIndex((i) => i + 1)
    }
  }

  const newGame = () => {
    setSession(null)
    setPhase('setup')
    setCurrentIndex(0)
    setRevealed(false)
  }

  const basiliskActive = Boolean(session?.flags?.isBasiliskMode)

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <AnimatePresence mode="wait">
        {phase === 'setup' && (
          <SetupScreen
            key="setup"
            playerCount={playerCount}
            setPlayerCount={setPlayerCount}
            crazinessLevel={crazinessLevel}
            setCrazinessLevel={setCrazinessLevel}
            wordNiche={wordNiche}
            setWordNiche={setWordNiche}
            hasTwoWords={hasTwoWords}
            setHasTwoWords={setHasTwoWords}
            modifiersEnabled={modifiersEnabled}
            setModifiersEnabled={setModifiersEnabled}
            isBasiliskMode={isBasiliskMode}
            setIsBasiliskMode={setIsBasiliskMode}
            onStart={startGame}
          />
        )}
        {phase === 'pass' && session && currentPlayer && (
          <PassPlayScreen
            key={currentIndex}
            totalPlayers={session.players.length}
            currentIndex={currentIndex}
            revealed={revealed}
            player={currentPlayer}
            allPlayers={session.players}
            isBasiliskMode={basiliskActive}
            onRevealCard={revealCard}
            onUpdateDisplayName={updateDisplayName}
            onLiveDisplayNameChange={liveDisplayNameChange}
            onHideAndPass={handleHideAndPass}
          />
        )}
        {phase === 'summary' && session && (
          <SummaryScreen
            key="summary"
            session={session}
            onShowReveal={() => setPhase('reveal')}
            onNewGame={newGame}
          />
        )}
        {phase === 'reveal' && session && (
          <RevealScreen key="reveal" session={session} onNewGame={newGame} />
        )}
      </AnimatePresence>
    </div>
  )
}
