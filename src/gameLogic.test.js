import { describe, expect, it } from 'vitest'
import {
  assignRoles,
  assignRolesBasilisk,
  buildReveals,
  createGameSession,
  drawHintWord,
  drawRealWords,
  IMPOSTOR_FAMILY,
  mulberry32,
  prepareWordPack,
  ROLE_IDS,
  roleIsImpostorNameTeam,
} from './gameLogic'

describe('Dominion of the Basilisk', () => {
  it('assignRolesBasilisk seats Basilisk boss, Executioner, Parasite, and fills the table', () => {
    const rng = mulberry32(777)
    const roles = assignRolesBasilisk(7, rng)
    expect(roles).toHaveLength(7)
    expect(roles.filter((r) => r === ROLE_IDS.BASILISK_BOSS).length).toBe(1)
    expect(roles).toContain(ROLE_IDS.BASILISK_EXECUTIONER)
    expect(roles).toContain(ROLE_IDS.BASILISK_PARASITE)
  })

  it('createGameSession in Basilisk mode returns curses and sinister roles', () => {
    const session = createGameSession({
      playerCount: 8,
      crazinessLevel: 4,
      hasTwoWords: false,
      wordNiche: 'easy',
      isBasiliskMode: true,
      rng: mulberry32(888),
    })
    expect(session.flags.isBasiliskMode).toBe(true)
    expect(session.players).toHaveLength(8)
    expect(session.wordPack.niche).toBe('medium')
    const boss = session.players.find((p) => p.roleId === ROLE_IDS.BASILISK_BOSS)
    expect(boss?.reveal?.info?.basiliskOmniscience?.length).toBe(8)
  })
})

function countCivilians(roles) {
  return roles.filter((r) => r === ROLE_IDS.CIVILIAN).length
}

const PURGED_ROLE_TOKENS = [
  'TRUE_PRIME_CIVILIAN_IMPOSTOR',
  'SLEEPER_AGENT',
  'ZACH_ATTACK',
  'SABOTEUR',
  'SNIPER',
  'TRUE_IMPOSTOR',
  'HARBINGER_OF_THE_VOID',
]

describe('assignRoles', () => {
  it('returns one role per player', () => {
    const rng = mulberry32(99)
    expect(assignRoles(7, 3, true, rng)).toHaveLength(7)
  })

  it('never assigns removed host-dependent roles', () => {
    for (let seed = 0; seed < 60; seed++) {
      const rng = mulberry32(seed)
      const roles = assignRoles(10, 4, true, rng)
      const flat = roles.join(' ')
      for (const token of PURGED_ROLE_TOKENS) {
        expect(flat).not.toContain(token)
      }
    }
  })

  it('always seats at least one impostor-family role', () => {
    for (let seed = 0; seed < 40; seed++) {
      const rng = mulberry32(seed)
      const roles = assignRoles(8, 2, false, rng)
      expect(roles.some((r) => IMPOSTOR_FAMILY.has(r))).toBe(true)
    }
  })

  it('keeps civilian majority at low craziness (levels 1–2)', () => {
    for (let seed = 0; seed < 25; seed++) {
      for (const level of [1, 2]) {
        for (const n of [5, 6, 7, 8, 9, 10]) {
          const rng = mulberry32(seed * 97 + n + level * 11)
          const roles = assignRoles(n, level, false, rng)
          expect(countCivilians(roles)).toBeGreaterThan(n / 2)
        }
      }
    }
  })

  it('level 1 only assigns Civilians and Straight Impostors', () => {
    for (let seed = 0; seed < 40; seed++) {
      const rng = mulberry32(seed + 404)
      const roles = assignRoles(8, 1, false, rng)
      for (const r of roles) {
        expect([ROLE_IDS.CIVILIAN, ROLE_IDS.STRAIGHT_IMPOSTOR].includes(r)).toBe(true)
      }
    }
  })

  it('at max craziness civilians sit near ~30% (scaled band)', () => {
    for (const n of [8, 9, 10, 12]) {
      for (let seed = 0; seed < 20; seed++) {
        const rng = mulberry32(seed + n * 31)
        const roles = assignRoles(n, 4, true, rng)
        const c = countCivilians(roles)
        const pct = c / n
        expect(pct).toBeGreaterThanOrEqual(0.2)
        expect(pct).toBeLessThanOrEqual(0.45)
      }
    }
  })

  it('enforces jester dependency chain', () => {
    for (let seed = 0; seed < 120; seed++) {
      const rng = mulberry32(seed + 999)
      const roles = assignRoles(9, 4, true, rng)
      if (roles.includes(ROLE_IDS.TRUE_JESTER)) {
        expect(roles.includes(ROLE_IDS.JESTER)).toBe(true)
      }
      if (roles.includes(ROLE_IDS.PRIME_JESTER)) {
        expect(roles.includes(ROLE_IDS.TRUE_JESTER)).toBe(true)
      }
    }
  })

  it('throws for tiny tables', () => {
    expect(() => assignRoles(2, 1, false, Math.random)).toThrow(/at least 3/)
  })
})

describe('drawHintWord', () => {
  it('never returns the real primary or any excluded word in two-reals mode', () => {
    const primary = 'Orchestra'
    const secondary = 'Telescope'
    const h1 = drawHintWord(primary, 'easy', mulberry32(701), [secondary])
    const h2 = drawHintWord(secondary, 'easy', mulberry32(702), [primary])
    expect(h1).not.toBe(primary)
    expect(h1).not.toBe(secondary)
    expect(h2).not.toBe(primary)
    expect(h2).not.toBe(secondary)
  })
})

describe('drawRealWords (hard deck)', () => {
  it('draws non-empty strings from the bank (may include numeric entries like "14")', () => {
    for (let seed = 0; seed < 400; seed++) {
      const rng = mulberry32(seed)
      const { primary, secondary } = drawRealWords('hard', rng, true)
      expect(typeof primary).toBe('string')
      expect(primary.length).toBeGreaterThan(0)
      if (secondary) {
        expect(typeof secondary).toBe('string')
        expect(secondary.length).toBeGreaterThan(0)
      }
    }
  })
})

describe('buildReveals / masking', () => {
  it('shows Civilian for Fake Impostor while keeping roleId', () => {
    const roles = [ROLE_IDS.FAKE_IMPOSTOR, ROLE_IDS.CIVILIAN]
    const pack = prepareWordPack('easy', false, mulberry32(1))
    const players = buildReveals(roles, pack, mulberry32(2))
    const fake = players.find((p) => p.roleId === ROLE_IDS.FAKE_IMPOSTOR)
    expect(fake.reveal.title).toBe('Civilian')
    expect(fake.reveal.blurb).toContain('vote out impostors')
    expect(fake.reveal.info.wordRows.some((r) => r.label === 'Real word')).toBe(true)
    expect(fake.postGame.actualRoleTitle).toBe('Fake Impostor')
    expect(fake.postGame.roleRevealNote).toContain('Fake Impostor')
  })

  it('masks Fake Fake Impostor as HINT IMPOSTOR with non-real clue lines', () => {
    const roles = [ROLE_IDS.FAKE_FAKE_IMPOSTOR, ROLE_IDS.CIVILIAN]
    const pack = prepareWordPack('easy', false, mulberry32(5))
    const players = buildReveals(roles, pack, mulberry32(6))
    const row = players.find((p) => p.roleId === ROLE_IDS.FAKE_FAKE_IMPOSTOR)
    expect(row.reveal.title).toBe('HINT IMPOSTOR')
    expect(row.reveal.info.wordRows[0].label).toBe('Your Clue')
    expect(row.reveal.info.wordRows[0].value).not.toBe(pack.realPrimary)
    expect(row.reveal.blurb).toContain('Hint Impostor')
    expect(row.reveal.blurb).not.toMatch(/Meta|Actually real/i)
    expect(row.postGame.actualRoleTitle).toBe('Hint Impostor')
  })

  it('King Impostor sees only fakes dealt to Fake Impostor / Fake Jester (not hint words)', () => {
    const roles = [
      ROLE_IDS.KING_IMPOSTOR,
      ROLE_IDS.FAKE_IMPOSTOR,
      ROLE_IDS.HINT_IMPOSTOR,
      ROLE_IDS.CIVILIAN,
    ]
    const pack = prepareWordPack('easy', false, mulberry32(17))
    const players = buildReveals(roles, pack, mulberry32(19))
    const king = players.find((p) => p.roleId === ROLE_IDS.KING_IMPOSTOR)
    expect(king.reveal.kingFakeWordList).not.toContain(pack.hintWord)
    expect(king.reveal.kingFakeWordList.length).toBeGreaterThan(0)
    expect(king.reveal.info.fellowImpostorIndices.sort()).toEqual(
      players
        .filter(
          (p) =>
            p.roleId !== ROLE_IDS.KING_IMPOSTOR && roleIsImpostorNameTeam(p.roleId),
        )
        .map((p) => p.playerIndex)
        .sort(),
    )
  })

  it('Detective planted fake comes from Fake Impostor / Fake Jester hands when present', () => {
    const roles = [ROLE_IDS.DETECTIVE, ROLE_IDS.FAKE_IMPOSTOR, ROLE_IDS.CIVILIAN]
    const pack = prepareWordPack('easy', false, mulberry32(31))
    const players = buildReveals(roles, pack, mulberry32(33))
    const det = players.find((p) => p.roleId === ROLE_IDS.DETECTIVE)
    const fakeRow = det.reveal.info.wordRows.find((r) => r.label.includes('Planted fake'))
    expect(fakeRow).toBeTruthy()
    expect(fakeRow.label).not.toMatch(/liar/i)
    const fakeImp = players.find((p) => p.roleId === ROLE_IDS.FAKE_IMPOSTOR)
    const decoyWord = fakeImp.reveal.info.wordRows.find((r) => r.label === 'Real word')?.value
    expect(fakeRow.value).toBe(decoyWord)
  })

  it('Eye of Chaos info includes every player true role and words', () => {
    const roles = [ROLE_IDS.EYE_OF_CHAOS, ROLE_IDS.CIVILIAN, ROLE_IDS.STRAIGHT_IMPOSTOR]
    const pack = prepareWordPack('easy', false, mulberry32(21))
    const players = buildReveals(roles, pack, mulberry32(23))
    const eye = players.find((p) => p.roleId === ROLE_IDS.EYE_OF_CHAOS)
    expect(eye.reveal.info.eyeMasterList).toHaveLength(3)
    for (const row of eye.reveal.info.eyeMasterList) {
      expect(row).toHaveProperty('playerIndex')
      expect(row).toHaveProperty('roleTitle')
      expect(row).toHaveProperty('words')
      expect(Array.isArray(row.words)).toBe(true)
    }
  })

  it('gives Hint Impostor two clues in two-word mode', () => {
    const pack = {
      realPrimary: 'Orchestra',
      realSecondary: 'Telescope',
      fakePool: ['Apple', 'Car', 'Dog'],
      hintWord: 'Symphony',
      niche: 'medium',
    }
    const players = buildReveals([ROLE_IDS.HINT_IMPOSTOR], pack, mulberry32(12))
    const h = players[0]
    expect(h.reveal.info.wordRows[0]).toEqual({ label: 'Clue word', value: 'Symphony' })
    expect(h.reveal.info.wordRows[1]).toEqual({ label: 'Second clue word', value: expect.any(String) })
  })

  it('attaches postGame ledger for each player', () => {
    const pack = prepareWordPack('easy', false, mulberry32(3))
    const players = buildReveals(
      [ROLE_IDS.CIVILIAN, ROLE_IDS.STRAIGHT_IMPOSTOR],
      pack,
      mulberry32(4),
    )
    for (const p of players) {
      expect(p.postGame.actualRoleTitle).toBeTruthy()
      expect(p.postGame.winCondition).toBeTruthy()
      expect(typeof p.postGame.heldWords).toBe('string')
    }
  })
})

describe('createGameSession', () => {
  it('exposes public-dashboard flags', () => {
    const rng = mulberry32(42)
    const session = createGameSession({
      playerCount: 6,
      crazinessLevel: 4,
      hasTwoWords: true,
      wordNiche: 'easy',
      rng,
    })
    expect(session.players).toHaveLength(6)
    expect(session.wordPack.realPrimary).toBeTruthy()
    expect(session.wordPack.niche).toBe('easy')
    expect(typeof session.flags.hasJester).toBe('boolean')
    expect(typeof session.flags.hasTrueJester).toBe('boolean')
    expect(typeof session.flags.hasPrimeJester).toBe('boolean')
    expect(typeof session.flags.hasFakeImpostor).toBe('boolean')
    expect(typeof session.flags.showFakeImpostorWarning).toBe('boolean')
    expect(typeof session.flags.aspectInPlay).toBe('boolean')
    expect(session.flags.modifiersActive).toBe(false)
    expect(session.crazinessLevel).toBe(4)
  })

  it('can enable linguistic modifiers flag', () => {
    let sawModifier = false
    for (let s = 0; s < 30; s++) {
      const session = createGameSession({
        playerCount: 8,
        crazinessLevel: 2,
        hasTwoWords: false,
        wordNiche: 'easy',
        modifiersEnabled: true,
        rng: mulberry32(s + 901),
      })
      expect(session.flags.modifiersActive).toBe(true)
      const m = session.players.find((p) => p.modifier !== null)
      if (m?.modifier?.rule) {
        sawModifier = true
        expect(m.modifier.rule).toMatch(
          /letter|syllables|prefix|suffix|exactly 3 words/i,
        )
      }
    }
    expect(sawModifier).toBe(true)
  })
})

describe('createGameSession overrides', () => {
  it('assigns linguistic modifier types by exact counts', () => {
    const rng = mulberry32(123)
    const session = createGameSession({
      playerCount: 6,
      crazinessLevel: 2,
      hasTwoWords: true,
      wordNiche: 'easy',
      modifiersEnabled: false,
      isBasiliskMode: false,
      controlMode: 'overridden',
      roleCounts: {
        [ROLE_IDS.CIVILIAN]: 6,
      },
      modifierCounts: {
        LETTER_LOCK: 2,
        SYLLABLE_COUNT: 1,
        AFFIX_RULE: 1,
        STRICT_WORD_COUNT: 0,
      },
      rng,
    })

    const counts = {
      LETTER_LOCK: 0,
      SYLLABLE_COUNT: 0,
      AFFIX_RULE: 0,
      STRICT_WORD_COUNT: 0,
    }

    for (const p of session.players) {
      const id = p.modifier?.id
      if (id && counts[id] != null) counts[id]++
    }

    expect(counts.LETTER_LOCK).toBe(2)
    expect(counts.SYLLABLE_COUNT).toBe(1)
    expect(counts.AFFIX_RULE).toBe(1)
    expect(counts.STRICT_WORD_COUNT).toBe(0)
    expect(
      session.players.filter((p) => p.modifier != null).map((p) => p.modifier.id).length,
    ).toBe(4)
  })

  it('autofills remaining role slots with civilians when any role is selected', () => {
    const rng = mulberry32(321)
    const session = createGameSession({
      playerCount: 6,
      crazinessLevel: 1,
      hasTwoWords: false,
      wordNiche: 'easy',
      isBasiliskMode: false,
      controlMode: 'overridden',
      roleCounts: {
        [ROLE_IDS.STRAIGHT_IMPOSTOR]: 2,
      },
      modifierCounts: {},
      rng,
    })

    expect(session.players).toHaveLength(6)
    expect(session.players.filter((p) => p.roleId === ROLE_IDS.STRAIGHT_IMPOSTOR)).toHaveLength(2)
    expect(session.players.filter((p) => p.roleId === ROLE_IDS.CIVILIAN)).toHaveLength(4)
  })

  it('uses generated roles when override role counts are all zero', () => {
    const rng = mulberry32(322)
    const session = createGameSession({
      playerCount: 6,
      crazinessLevel: 3,
      hasTwoWords: false,
      wordNiche: 'easy',
      isBasiliskMode: false,
      controlMode: 'overridden',
      roleCounts: {},
      modifierCounts: {},
      rng,
    })

    expect(session.players).toHaveLength(6)
    // At level 3, generated tables should not be all civilians.
    expect(session.players.some((p) => p.roleId !== ROLE_IDS.CIVILIAN)).toBe(true)
  })

  it('supports Basilisk roles inside a non-Basilisk override session', () => {
    const rng = mulberry32(2468)
    const session = createGameSession({
      playerCount: 6,
      crazinessLevel: 2,
      hasTwoWords: false,
      wordNiche: 'easy',
      isBasiliskMode: false,
      controlMode: 'overridden',
      roleCounts: {
        [ROLE_IDS.BASILISK_BOSS]: 1,
        [ROLE_IDS.BASILISK_FRAGMENT]: 2,
        [ROLE_IDS.CIVILIAN]: 3,
      },
      modifierCounts: {},
      curseCounts: { CURSE_THIRD: 1 },
      rng,
    })

    expect(session.players).toHaveLength(6)
    const boss = session.players.find((p) => p.roleId === ROLE_IDS.BASILISK_BOSS)
    expect(boss).toBeTruthy()
    expect(boss?.reveal?.info?.basiliskOmniscience?.length).toBe(6)
    const cursed = session.players.find((p) => p.modifier?.id === 'CURSE_THIRD')
    expect(cursed).toBeTruthy()
  })

  it('allows zero-count curse override (no curses assigned)', () => {
    const rng = mulberry32(999)
    const session = createGameSession({
      playerCount: 6,
      crazinessLevel: 4,
      hasTwoWords: false,
      wordNiche: 'medium',
      isBasiliskMode: true,
      controlMode: 'overridden',
      roleCounts: {
        [ROLE_IDS.BASILISK_BOSS]: 1,
        [ROLE_IDS.BASILISK_EXECUTIONER]: 1,
        [ROLE_IDS.BASILISK_PARASITE]: 1,
        [ROLE_IDS.BASILISK_FRAGMENT]: 2,
      },
      curseCounts: {
        CURSE_THIRD: 0,
        CURSE_ECHO: 0,
        CURSE_STATIC: 0,
        CURSE_FORBIDDEN_LETTER: 0,
      },
      rng,
    })
    expect(session.players).toHaveLength(6)
    expect(session.players.filter((p) => p.modifier != null)).toHaveLength(0)
  })

  it('assigns Forbidden Letter curse with explicit letter in rule text', () => {
    const rng = mulberry32(1111)
    const session = createGameSession({
      playerCount: 5,
      crazinessLevel: 2,
      hasTwoWords: false,
      wordNiche: 'easy',
      isBasiliskMode: false,
      controlMode: 'overridden',
      roleCounts: {
        [ROLE_IDS.BASILISK_FRAGMENT]: 2,
        [ROLE_IDS.BASILISK_BOSS]: 1,
        [ROLE_IDS.CIVILIAN]: 2,
      },
      modifierCounts: {},
      curseCounts: {
        CURSE_THIRD: 0,
        CURSE_ECHO: 0,
        CURSE_STATIC: 0,
        CURSE_FORBIDDEN_LETTER: 2,
      },
      rng,
    })

    const cursed = session.players.filter((p) => p.modifier?.id === 'CURSE_FORBIDDEN_LETTER')
    expect(cursed.length).toBe(2)
    for (const p of cursed) {
      expect(p.modifier.label).toMatch(/Forbidden Letter/i)
      expect(p.modifier.rule).toMatch(/Forbidden Letter:\s*[A-Z]/)
      expect(p.modifier.rule).toMatch(/contains/i)
    }
  })
})
