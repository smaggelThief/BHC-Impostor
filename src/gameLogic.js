/**
 * Circus of Deceit — core game logic (client-side only).
 *
 * Hostless design: no roles that need mid-game bookkeeping or host adjudication.
 * Craziness tiers gate roles (1 Basic … 4 Chaos). Civilian share drops with craziness (≤30% at Chaos).
 * Jester → True Jester (tier 3+) → Prime Jester (tier 4).
 * Half Impostor only in two-word mode. Masked pass-and-play; post-game ledger shows truth.
 */

import wordBank from './data/words.json'

// ---------------------------------------------------------------------------
// Constants: role keys (stable IDs for logic + tests)
// ---------------------------------------------------------------------------

export const ROLE_IDS = {
  CIVILIAN: 'CIVILIAN',
  STRAIGHT_IMPOSTOR: 'STRAIGHT_IMPOSTOR',
  HINT_IMPOSTOR: 'HINT_IMPOSTOR',
  FAKE_IMPOSTOR: 'FAKE_IMPOSTOR',
  JESTER: 'JESTER',
  BLIND_JESTER: 'BLIND_JESTER',
  DETECTIVE: 'DETECTIVE',
  WILDCARD: 'WILDCARD',
  HALF_IMPOSTOR: 'HALF_IMPOSTOR',
  FAKE_JESTER: 'FAKE_JESTER',
  TRUE_JESTER: 'TRUE_JESTER',
  PRIME_JESTER: 'PRIME_JESTER',
  PRIME_IMPOSTOR: 'PRIME_IMPOSTOR',
  KING_IMPOSTOR: 'KING_IMPOSTOR',
  FAKE_FAKE_IMPOSTOR: 'FAKE_FAKE_IMPOSTOR',
  THE_ASSIST: 'THE_ASSIST',
  ASPECT_YIN: 'ASPECT_YIN',
  ASPECT_YANG: 'ASPECT_YANG',
  EYE_OF_CHAOS: 'EYE_OF_CHAOS',
  /** Dominion of the Basilisk (experimental) — separate role pool. */
  BASILISK_FRAGMENT: 'BASILISK_FRAGMENT',
  BASILISK_HOLLOW: 'BASILISK_HOLLOW',
  BASILISK_PARASITE: 'BASILISK_PARASITE',
  BASILISK_FALSE_PROPHET: 'BASILISK_FALSE_PROPHET',
  BASILISK_TRAITOR_CIVILIAN: 'BASILISK_TRAITOR_CIVILIAN',
  BASILISK_EXECUTIONER: 'BASILISK_EXECUTIONER',
  BASILISK_BOSS: 'BASILISK_BOSS',
}

/** Jester types that share the generic “A JESTER IS IN PLAY” banner (not True/Prime). */
export const GENERIC_JESTER_ROLES = new Set([
  ROLE_IDS.JESTER,
  ROLE_IDS.BLIND_JESTER,
  ROLE_IDS.FAKE_JESTER,
])

/** Yin/Yang — public summary warning only. */
export const ASPECT_ALERT_ROLES = new Set([ROLE_IDS.ASPECT_YIN, ROLE_IDS.ASPECT_YANG])

/**
 * Impostor-family for quotas and info roles (Fake Impostor counts here for logic).
 */
export const IMPOSTOR_FAMILY = new Set([
  ROLE_IDS.STRAIGHT_IMPOSTOR,
  ROLE_IDS.HINT_IMPOSTOR,
  ROLE_IDS.FAKE_IMPOSTOR,
  ROLE_IDS.HALF_IMPOSTOR,
  ROLE_IDS.PRIME_IMPOSTOR,
  ROLE_IDS.KING_IMPOSTOR,
  ROLE_IDS.FAKE_FAKE_IMPOSTOR,
  ROLE_IDS.THE_ASSIST,
  ROLE_IDS.EYE_OF_CHAOS,
])

export function isImpostorFamily(roleId) {
  return IMPOSTOR_FAMILY.has(roleId)
}

// ---------------------------------------------------------------------------
// RNG helpers (injectable for tests)
// ---------------------------------------------------------------------------

export function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffleInPlace(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

function pickManyUnique(pool, n, rng) {
  const copy = [...pool]
  shuffleInPlace(copy, rng)
  return copy.slice(0, n)
}

function pickOne(arr, rng) {
  return arr[Math.floor(rng() * arr.length)]
}

/** Stage name for UI: saved label or default `Player N`. */
export function displayNameForPlayer(players, playerIndex) {
  const p = players.find((x) => x.playerIndex === playerIndex)
  const n = p?.displayName?.trim()
  return n || `Player ${playerIndex}`
}

// ---------------------------------------------------------------------------
// Word generation
// ---------------------------------------------------------------------------

/**
 * @param {'tutorial'|'easy'|'medium'|'hard'} niche
 * @param {() => number} rng
 * @returns {{ primary: string, secondary?: string }}
 */
export function drawRealWords(niche, rng, twoWordMode) {
  const list =
    niche === 'tutorial'
      ? wordBank.tutorial
      : niche === 'easy'
        ? wordBank.easy
        : niche === 'medium'
          ? wordBank.medium
          : wordBank.hard

  const [primary, secondary] = pickManyUnique(list, twoWordMode ? 2 : 1, rng)
  return twoWordMode ? { primary, secondary } : { primary }
}

/**
 * Build a pool of decoy words distinct from the real word(s).
 */
export function buildFakeWordPool(realPrimary, realSecondary, niche, rng, size = 6) {
  const pool = new Set()
  const add = (w) => {
    if (w && w !== realPrimary && w !== realSecondary) pool.add(w)
  }

  ;[...wordBank.tutorial, ...wordBank.easy, ...wordBank.medium, ...wordBank.hard].forEach(add)

  const arr = shuffleInPlace([...pool], rng)
  return arr.slice(0, Math.max(size, 4))
}

/**
 * Related hint for Hint Impostor.
 */
/**
 * Related clue for Hint Impostor — never returns any excluded word (e.g. real primary/secondary).
 * @param {string[]} [alsoExclude]
 */
export function drawHintWord(anchorWord, niche, rng, alsoExclude = []) {
  const exclude = new Set([anchorWord, ...alsoExclude].filter(Boolean))
  const list =
    niche === 'tutorial'
      ? wordBank.tutorial
      : niche === 'easy'
        ? wordBank.easy
        : niche === 'medium'
          ? wordBank.medium
          : niche === 'hard'
            ? wordBank.hard
            : [...wordBank.easy, ...wordBank.medium]
  let candidates = list.filter((w) => !exclude.has(w))
  if (!candidates.length) {
    candidates = list.filter((w) => w !== anchorWord)
  }
  return pickOne(candidates.length ? candidates : list, rng)
}

/** Hint words draw from one step “easier” when the round uses the niche deck. */
function hintNicheForPack(packNiche) {
  if (packNiche === 'hard') return 'medium'
  return packNiche
}

// ---------------------------------------------------------------------------
// Role metadata (Pass & Play). Fake Impostor title/blurb are overwritten in buildReveals.
// ---------------------------------------------------------------------------

export const ROLE_UI = {
  [ROLE_IDS.CIVILIAN]: {
    title: 'Civilian',
    blurb:
      'You have the real word(s). Discuss, deduce, and vote out impostors. You win with the innocent majority.',
  },
  [ROLE_IDS.STRAIGHT_IMPOSTOR]: {
    title: 'Straight Impostor',
    blurb:
      'You receive no word. Blend in, mislead, and survive. You win if impostors outlast the table.',
  },
  [ROLE_IDS.HINT_IMPOSTOR]: {
    title: 'Hint Impostor',
    blurb:
      'You only get a related clue — not the real word. Sell the lie without getting caught.',
  },
  [ROLE_IDS.FAKE_IMPOSTOR]: {
    title: 'Civilian',
    blurb:
      'You have the real word(s). Discuss, deduce, and vote out impostors. You win with the innocent majority.',
  },
  [ROLE_IDS.JESTER]: {
    title: 'Jester',
    blurb:
      'You know the real word. Act suspicious and get voted out — that is your win.',
  },
  [ROLE_IDS.BLIND_JESTER]: {
    title: 'Blind Jester',
    blurb:
      'No word for you. Still: get voted out to win. Pure performance energy.',
  },
  [ROLE_IDS.DETECTIVE]: {
    title: 'Detective',
    blurb:
      'You know the real word(s) and one planted fake: either a word truly held by a Fake Impostor or Fake Jester, or a decoy labeled as liar-intel if none are in play.',
  },
  [ROLE_IDS.WILDCARD]: {
    title: 'Wildcard',
    blurb:
      'You receive the real word(s) plus only one or two decoys, all shuffled — order is meaningless; spot the truth.',
  },
  [ROLE_IDS.HALF_IMPOSTOR]: {
    title: 'Half Impostor',
    blurb:
      'Two-word mode: you only know ONE of the two real words. You are still evil-aligned.',
  },
  [ROLE_IDS.FAKE_JESTER]: {
    title: 'Fake Jester',
    blurb:
      'You have a fake word and want to be voted out. Sell a chaotic lie and collect those votes.',
  },
  [ROLE_IDS.TRUE_JESTER]: {
    title: 'True Jester',
    blurb:
      'Win only if eliminated specifically as the “Jester” — table politics get spicy.',
  },
  [ROLE_IDS.PRIME_JESTER]: {
    title: 'Prime Jester',
    blurb:
      'You win if voted out as Jester, True Jester, OR Impostor — flexible chaos.',
  },
  [ROLE_IDS.PRIME_IMPOSTOR]: {
    title: 'Prime Impostor',
    blurb:
      'You know who the other impostors are. You must be last standing — coordinate silently.',
  },
  [ROLE_IDS.KING_IMPOSTOR]: {
    title: 'King Impostor',
    blurb:
      'You see only the fake words dealt to Fake Impostors and Fake Jesters. You can only be eliminated unanimously — a split vote is an instant win for you.',
  },
  [ROLE_IDS.FAKE_FAKE_IMPOSTOR]: {
    title: 'Hint Impostor',
    blurb:
      'You are a Hint Impostor. You have been given a clue to the real word to help you assist the Impostors.',
  },
  [ROLE_IDS.THE_ASSIST]: {
    title: 'The Assist',
    blurb:
      'You know the real word and who the impostors are. You win if the impostors remain in play.',
  },
  [ROLE_IDS.ASPECT_YIN]: {
    title: 'Aspect of Yin',
    blurb:
      'Your win condition follows the player you are tethered to (name on your card). Their role stays secret.',
  },
  [ROLE_IDS.ASPECT_YANG]: {
    title: 'Aspect of Yang',
    blurb:
      'Your win condition opposes the player you are tethered to (name on your card). Their role stays secret.',
  },
  [ROLE_IDS.EYE_OF_CHAOS]: {
    title: 'Eye of Chaos',
    blurb:
      'You see every word in every hand. To win, you must get an innocent voted out.',
  },
}

/** One-line win condition for the Big Reveal screen (actual role names). */
export const ROLE_WIN_SUMMARY = {
  [ROLE_IDS.CIVILIAN]: 'Win with the innocent majority by voting out impostors.',
  [ROLE_IDS.STRAIGHT_IMPOSTOR]: 'Win if impostor-side outlasts the table (you have no word).',
  [ROLE_IDS.HINT_IMPOSTOR]: 'Win as impostor; you only had related clues, not the full words.',
  [ROLE_IDS.FAKE_IMPOSTOR]: 'Win as impostor while believing your decoy word was the real one.',
  [ROLE_IDS.JESTER]: 'Win by getting yourself voted out while knowing the real words.',
  [ROLE_IDS.BLIND_JESTER]: 'Win by getting voted out with no word — pure performance.',
  [ROLE_IDS.DETECTIVE]: 'Win with civilians using the real words plus intel on a planted fake.',
  [ROLE_IDS.WILDCARD]: 'Win with civilians; you saw the reals plus one or two shuffled decoys.',
  [ROLE_IDS.HALF_IMPOSTOR]: 'Win as impostor knowing only one of the two real words.',
  [ROLE_IDS.FAKE_JESTER]: 'Win by getting voted out while pushing a fake word.',
  [ROLE_IDS.TRUE_JESTER]: 'Win only if eliminated as the “Jester”.',
  [ROLE_IDS.PRIME_JESTER]: 'Win if voted out as Jester, True Jester, or Impostor.',
  [ROLE_IDS.PRIME_IMPOSTOR]: 'Win as last standing while coordinating with known impostors.',
  [ROLE_IDS.KING_IMPOSTOR]:
    'Win on a split vote against you; you saw only fakes held by Fake Impostors and Fake Jesters.',
  [ROLE_IDS.FAKE_FAKE_IMPOSTOR]:
    'Win as impostor; you had clues toward the real answer to help the impostor side.',
  [ROLE_IDS.THE_ASSIST]: 'Win if impostors stay in the game; you know who they are.',
  [ROLE_IDS.ASPECT_YIN]:
    'Win when your tethered player would win: with Impostors if they are Impostor-aligned, or by their elimination if they seek the vote (e.g. Jester).',
  [ROLE_IDS.ASPECT_YANG]:
    'Win the opposite of your tether: if they win with Impostors, you need Impostors to lose; if they want to be voted out, you need them to survive.',
  [ROLE_IDS.EYE_OF_CHAOS]: 'Win by getting an innocent voted out with full information.',
}

// ---------------------------------------------------------------------------
// Craziness tiers (slider 1–4): minimum level to appear in the role pool
// 1 Basic: Civ + Straight | 2 Normal: +Fake/Half/Jesters | 3 Wild: +Detective/Wildcard/…
// 4 Chaos: +Bosses + Prime Jester + deep chaos roles
// ---------------------------------------------------------------------------

/** Minimum craziness level (1–4) required for this role to be assignable. */
const ROLE_TIER_MIN = {
  [ROLE_IDS.CIVILIAN]: 1,
  [ROLE_IDS.STRAIGHT_IMPOSTOR]: 1,
  [ROLE_IDS.FAKE_IMPOSTOR]: 2,
  [ROLE_IDS.HALF_IMPOSTOR]: 2,
  [ROLE_IDS.JESTER]: 2,
  [ROLE_IDS.BLIND_JESTER]: 2,
  [ROLE_IDS.DETECTIVE]: 3,
  [ROLE_IDS.WILDCARD]: 3,
  [ROLE_IDS.FAKE_JESTER]: 3,
  [ROLE_IDS.TRUE_JESTER]: 3,
  [ROLE_IDS.HINT_IMPOSTOR]: 3,
  [ROLE_IDS.KING_IMPOSTOR]: 4,
  [ROLE_IDS.EYE_OF_CHAOS]: 4,
  [ROLE_IDS.ASPECT_YIN]: 4,
  [ROLE_IDS.ASPECT_YANG]: 4,
  [ROLE_IDS.PRIME_JESTER]: 4,
  [ROLE_IDS.PRIME_IMPOSTOR]: 4,
  [ROLE_IDS.FAKE_FAKE_IMPOSTOR]: 4,
  [ROLE_IDS.THE_ASSIST]: 4,
}

/** Impostors for the 2:1 “word holder” ratio (levels 1–3). */
const RATIO_IMPOSTOR_ROLES = new Set([
  ROLE_IDS.STRAIGHT_IMPOSTOR,
  ROLE_IDS.HINT_IMPOSTOR,
  ROLE_IDS.FAKE_IMPOSTOR,
  ROLE_IDS.HALF_IMPOSTOR,
  ROLE_IDS.KING_IMPOSTOR,
  ROLE_IDS.PRIME_IMPOSTOR,
  ROLE_IDS.FAKE_FAKE_IMPOSTOR,
  ROLE_IDS.EYE_OF_CHAOS,
])

/** Word-holders: real civilian-side words (for ratio vs ratio-impostors). */
const RATIO_WORD_HOLDER_ROLES = new Set([
  ROLE_IDS.CIVILIAN,
  ROLE_IDS.DETECTIVE,
  ROLE_IDS.WILDCARD,
  ROLE_IDS.THE_ASSIST,
])

function minPlayersFor(roleId) {
  if ([ROLE_IDS.KING_IMPOSTOR, ROLE_IDS.EYE_OF_CHAOS].includes(roleId)) {
    return 6
  }
  if ([ROLE_IDS.ASPECT_YIN, ROLE_IDS.ASPECT_YANG, ROLE_IDS.PRIME_IMPOSTOR].includes(roleId)) {
    return 6
  }
  if ([ROLE_IDS.DETECTIVE, ROLE_IDS.WILDCARD, ROLE_IDS.THE_ASSIST].includes(roleId)) {
    return 5
  }
  return 3
}

function roleEligible(roleId, n, crazinessLevel, hasTwoWords) {
  if (!hasTwoWords && roleId === ROLE_IDS.HALF_IMPOSTOR) return false
  const need = ROLE_TIER_MIN[roleId] ?? 99
  if (crazinessLevel < need) return false
  if (n < minPlayersFor(roleId)) return false
  return true
}

const CIVILIAN_RATIO_BY_LEVEL = {
  1: 0.66,
  2: 0.64,
  3: 0.44,
  4: 0.3,
}

const BOSS_ROLE_IDS = new Set([
  ROLE_IDS.KING_IMPOSTOR,
  ROLE_IDS.EYE_OF_CHAOS,
  ROLE_IDS.ASPECT_YIN,
  ROLE_IDS.ASPECT_YANG,
])

/**
 * Rare-first: at Crazy/Chaos we fill from the start so bosses and niche roles surface.
 * Jester → True Jester → Prime Jester order is preserved by `canPlaceEvil`.
 */
/** Single aspect hook — Yin vs Yang is chosen 50/50 when placed (see `withAspectCoinFlip`). */
const NICHE_EVIL_PRIORITY = [
  ROLE_IDS.EYE_OF_CHAOS,
  ROLE_IDS.KING_IMPOSTOR,
  ROLE_IDS.ASPECT_YIN,
  ROLE_IDS.FAKE_FAKE_IMPOSTOR,
  ROLE_IDS.PRIME_IMPOSTOR,
  ROLE_IDS.THE_ASSIST,
  ROLE_IDS.WILDCARD,
  ROLE_IDS.DETECTIVE,
  ROLE_IDS.HALF_IMPOSTOR,
  ROLE_IDS.FAKE_IMPOSTOR,
  ROLE_IDS.FAKE_JESTER,
  ROLE_IDS.BLIND_JESTER,
  ROLE_IDS.JESTER,
  ROLE_IDS.TRUE_JESTER,
  ROLE_IDS.PRIME_JESTER,
  ROLE_IDS.HINT_IMPOSTOR,
]

const SINGLETON_EVIL_ROLES = new Set([
  ...BOSS_ROLE_IDS,
  ROLE_IDS.PRIME_IMPOSTOR,
  ROLE_IDS.FAKE_FAKE_IMPOSTOR,
  ROLE_IDS.DETECTIVE,
  ROLE_IDS.WILDCARD,
  ROLE_IDS.THE_ASSIST,
  ROLE_IDS.TRUE_JESTER,
  ROLE_IDS.PRIME_JESTER,
  ROLE_IDS.HALF_IMPOSTOR,
  ROLE_IDS.FAKE_IMPOSTOR,
])

const LETTER_LOCK_POOL = ['A', 'S', 'T', 'P', 'B']
const AFFIX_PREFIX_POOL = ['Un-', 'Pre-', 'Post-']
const AFFIX_SUFFIX_POOL = ['-ing', '-ly', '-er']

/** Strict linguistic modifiers — ~40% of players when enabled. */
export function createLinguisticModifier(rng = Math.random) {
  const roll = rng()
  if (roll < 0.25) {
    const letter = pickOne(LETTER_LOCK_POOL, rng)
    return {
      id: 'LETTER_LOCK',
      label: 'Letter Lock',
      rule: `Your clue must start with the letter ${letter}.`,
    }
  }
  if (roll < 0.5) {
    const syllables = rng() < 0.5 ? 2 : 3
    return {
      id: 'SYLLABLE_COUNT',
      label: 'Syllable Count',
      rule: `Every word in your clue must be exactly ${syllables} syllables.`,
    }
  }
  if (roll < 0.75) {
    const usePrefix = rng() < 0.5
    const affix = usePrefix ? pickOne(AFFIX_PREFIX_POOL, rng) : pickOne(AFFIX_SUFFIX_POOL, rng)
    const kind = usePrefix ? 'prefix' : 'suffix'
    return {
      id: 'AFFIX_RULE',
      label: 'Prefix/Suffix Requirement',
      rule: `Every word in your clue must include the ${kind} “${affix}”.`,
    }
  }
  return {
    id: 'STRICT_WORD_COUNT',
    label: 'Strict Word Count',
    rule: 'Your clue must be exactly 3 words long. No more, no less.',
  }
}

function createLinguisticModifierOfType(typeId, rng = Math.random) {
  if (typeId === 'LETTER_LOCK') {
    const letter = pickOne(LETTER_LOCK_POOL, rng)
    return {
      id: 'LETTER_LOCK',
      label: 'Letter Lock',
      rule: `Your clue must start with the letter ${letter}.`,
    }
  }

  if (typeId === 'SYLLABLE_COUNT') {
    const syllables = rng() < 0.5 ? 2 : 3
    return {
      id: 'SYLLABLE_COUNT',
      label: 'Syllable Count',
      rule: `Every word in your clue must be exactly ${syllables} syllables.`,
    }
  }

  if (typeId === 'AFFIX_RULE') {
    const usePrefix = rng() < 0.5
    const affix = usePrefix ? pickOne(AFFIX_PREFIX_POOL, rng) : pickOne(AFFIX_SUFFIX_POOL, rng)
    const kind = usePrefix ? 'prefix' : 'suffix'
    return {
      id: 'AFFIX_RULE',
      label: 'Prefix/Suffix Requirement',
      rule: `Every word in your clue must include the ${kind} “${affix}”.`,
    }
  }

  if (typeId === 'STRICT_WORD_COUNT') {
    return {
      id: 'STRICT_WORD_COUNT',
      label: 'Strict Word Count',
      rule: 'Your clue must be exactly 3 words long. No more, no less.',
    }
  }

  // Unknown type: fall back to a random modifier so we never crash.
  return createLinguisticModifier(rng)
}

function assignLinguisticModifiersFromCounts(players, modifierCounts, rng = Math.random) {
  const indices = players
    .map((p, i) => (p.modifier == null ? i : -1))
    .filter((i) => i >= 0)
  shuffleInPlace(indices, rng)

  const typesInOrder = ['LETTER_LOCK', 'SYLLABLE_COUNT', 'AFFIX_RULE', 'STRICT_WORD_COUNT']
  let cursor = 0

  for (const typeId of typesInOrder) {
    const count = Math.max(0, Number(modifierCounts?.[typeId]) || 0)
    for (let i = 0; i < count; i++) {
      const playerIdx = indices[cursor]
      if (playerIdx == null) return
      players[playerIdx].modifier = createLinguisticModifierOfType(typeId, rng)
      cursor++
    }
  }
}

function buildOverrideRoles(playerCount, roleCounts, crazinessLevel, hasTwoWords, rng = Math.random) {
  const selected = []
  for (const roleId of Object.keys(roleCounts ?? {})) {
    const c = Number(roleCounts?.[roleId]) || 0
    if (c > 0) {
      for (let i = 0; i < c; i++) selected.push(roleId)
    }
  }
  if (selected.length > playerCount) {
    throw new Error('Role counters exceed player count.')
  }
  if (selected.length === playerCount) {
    return shuffleInPlace(selected, rng)
  }

  // User rule: if no roles were selected at all, generate full table;
  // otherwise autofill remaining seats with civilians only.
  if (selected.length === 0) {
    return assignRoles(playerCount, crazinessLevel, hasTwoWords, rng)
  }

  while (selected.length < playerCount) selected.push(ROLE_IDS.CIVILIAN)
  return shuffleInPlace(selected, rng)
}

const JESTER_ROLE_IDS = new Set([
  ROLE_IDS.JESTER,
  ROLE_IDS.BLIND_JESTER,
  ROLE_IDS.FAKE_JESTER,
  ROLE_IDS.TRUE_JESTER,
  ROLE_IDS.PRIME_JESTER,
])

/** Aspects may only tether to Straight Impostor or “straight” Jester (knows the real word). */
const TETHER_ANCHOR_ROLES = new Set([ROLE_IDS.STRAIGHT_IMPOSTOR, ROLE_IDS.JESTER])

function tetherAnchorInEvil(evil) {
  return evil.some((r) => TETHER_ANCHOR_ROLES.has(r))
}

/** Yin and Yang share one priority slot; coin flip picks which when an Aspect is seated. */
function withAspectCoinFlip(roleId, rng) {
  if (roleId === ROLE_IDS.ASPECT_YIN || roleId === ROLE_IDS.ASPECT_YANG) {
    return rng() < 0.5 ? ROLE_IDS.ASPECT_YIN : ROLE_IDS.ASPECT_YANG
  }
  return roleId
}

/**
 * Civilian share scales with craziness; Chaos caps civilians at ≤30%.
 * High craziness: rare-first niche pool + boosted jester chain odds.
 */
export function assignRoles(playerCount, crazinessLevel, hasTwoWords, rng = Math.random) {
  if (playerCount < 3) {
    throw new Error('Circus of Deceit needs at least 3 players.')
  }

  const n = playerCount
  const ratio = CIVILIAN_RATIO_BY_LEVEL[crazinessLevel] ?? 0.5
  let civCount = Math.round(n * ratio)
  if (crazinessLevel >= 4) {
    civCount = Math.min(civCount, Math.max(1, Math.floor(n * 0.3)))
  }
  civCount = Math.max(1, Math.min(civCount, n - 1))
  let evilCount = n - civCount
  if (evilCount < 1) {
    civCount = n - 1
    evilCount = 1
  }

  const eligible = (id) => roleEligible(id, n, crazinessLevel, hasTwoWords)

  const B1 = [ROLE_IDS.STRAIGHT_IMPOSTOR, ROLE_IDS.HINT_IMPOSTOR].filter(
    (id) => id === ROLE_IDS.STRAIGHT_IMPOSTOR || eligible(id),
  )
  const B2 = [ROLE_IDS.FAKE_IMPOSTOR, ROLE_IDS.HALF_IMPOSTOR].filter(eligible)

  function hasAnyBaseJester(evil) {
    return evil.some(
      (r) =>
        r === ROLE_IDS.JESTER ||
        r === ROLE_IDS.BLIND_JESTER ||
        r === ROLE_IDS.FAKE_JESTER,
    )
  }

  function bossCountIn(evil) {
    return evil.filter((r) => BOSS_ROLE_IDS.has(r)).length
  }

  function canPlaceEvil(evil, roleId) {
    if (!eligible(roleId)) return false
    if (roleId === ROLE_IDS.ASPECT_YIN || roleId === ROLE_IDS.ASPECT_YANG) {
      if (!tetherAnchorInEvil(evil)) return false
    }
    if (BOSS_ROLE_IDS.has(roleId)) {
      const bossCap = n < 8 ? 1 : 3
      if (bossCountIn(evil) >= bossCap) return false
    }
    if (roleId === ROLE_IDS.TRUE_JESTER && !evil.includes(ROLE_IDS.JESTER)) return false
    if (roleId === ROLE_IDS.PRIME_JESTER && !evil.includes(ROLE_IDS.TRUE_JESTER)) return false
    if (SINGLETON_EVIL_ROLES.has(roleId) && evil.includes(roleId)) return false
    if (
      (roleId === ROLE_IDS.JESTER ||
        roleId === ROLE_IDS.BLIND_JESTER ||
        roleId === ROLE_IDS.FAKE_JESTER) &&
      hasAnyBaseJester(evil)
    ) {
      return false
    }
    if (roleId === ROLE_IDS.KING_IMPOSTOR && evil.includes(ROLE_IDS.KING_IMPOSTOR)) return false
    if (roleId === ROLE_IDS.EYE_OF_CHAOS && evil.includes(ROLE_IDS.EYE_OF_CHAOS)) return false
    return true
  }

  function jesterBucket(currentEvil) {
    const hasJ = currentEvil.includes(ROLE_IDS.JESTER)
    const hasT = currentEvil.includes(ROLE_IDS.TRUE_JESTER)
    const opts = []
    if (crazinessLevel >= 4 && eligible(ROLE_IDS.PRIME_JESTER) && hasT) {
      opts.push(ROLE_IDS.PRIME_JESTER)
    }
    if (eligible(ROLE_IDS.TRUE_JESTER) && hasJ) opts.push(ROLE_IDS.TRUE_JESTER)
    for (const j of [ROLE_IDS.JESTER, ROLE_IDS.BLIND_JESTER, ROLE_IDS.FAKE_JESTER]) {
      if (eligible(j)) opts.push(j)
    }
    return shuffleInPlace([...new Set(opts)], rng)
  }

  const B4base = Object.values(ROLE_IDS).filter(
    (id) =>
      id !== ROLE_IDS.CIVILIAN &&
      id !== ROLE_IDS.STRAIGHT_IMPOSTOR &&
      eligible(id) &&
      !B1.includes(id) &&
      !B2.includes(id) &&
      !JESTER_ROLE_IDS.has(id) &&
      !BOSS_ROLE_IDS.has(id),
  )
  const B4 = shuffleInPlace([...B4base], rng)

  function pickAvoidDuplicateKing(pool, evilSoFar) {
    const kings = evilSoFar.filter((r) => r === ROLE_IDS.KING_IMPOSTOR).length
    const filtered =
      kings >= 1 ? pool.filter((r) => r !== ROLE_IDS.KING_IMPOSTOR) : [...pool]
    return filtered.length ? pickOne(filtered, rng) : null
  }

  function bossCandidates(evilSoFar) {
    if (n < 6 || crazinessLevel < 4) return []
    const raw = [...BOSS_ROLE_IDS].filter((id) => eligible(id) && !evilSoFar.includes(id))
    const deduped = []
    let seenAspect = false
    for (const id of raw) {
      if (id === ROLE_IDS.ASPECT_YIN || id === ROLE_IDS.ASPECT_YANG) {
        if (!seenAspect) {
          deduped.push(ROLE_IDS.ASPECT_YIN)
          seenAspect = true
        }
      } else {
        deduped.push(id)
      }
    }
    return shuffleInPlace(deduped, rng)
  }

  const highChaos = crazinessLevel >= 3
  const bossBias = crazinessLevel >= 4 ? 0.66 : 0.28 + crazinessLevel * 0.09
  const jesterPickBias = highChaos ? 0.82 : 0.42
  const nicheFillTarget =
    crazinessLevel >= 4
      ? Math.min(evilCount - 1, Math.max(3, Math.ceil((evilCount - 1) * 0.72)))
      : crazinessLevel === 3
        ? Math.min(evilCount - 1, Math.max(1, Math.ceil((evilCount - 1) * 0.35)))
        : 0

  const evil = []

  evil.push(
    crazinessLevel >= 3 && eligible(ROLE_IDS.HINT_IMPOSTOR) && rng() < 0.18
      ? ROLE_IDS.HINT_IMPOSTOR
      : ROLE_IDS.STRAIGHT_IMPOSTOR,
  )

  if (highChaos && nicheFillTarget > 0) {
    const bag = shuffleInPlace(
      NICHE_EVIL_PRIORITY.filter((id) => id !== ROLE_IDS.STRAIGHT_IMPOSTOR),
      rng,
    )
    bag.sort((a, b) => NICHE_EVIL_PRIORITY.indexOf(a) - NICHE_EVIL_PRIORITY.indexOf(b))

    let nicheAdded = 0
    for (const roleId of bag) {
      if (evil.length >= evilCount || nicheAdded >= nicheFillTarget) break
      if (!canPlaceEvil(evil, roleId)) continue
      if (rng() > (crazinessLevel >= 4 ? 0.82 : 0.9) && !BOSS_ROLE_IDS.has(roleId) && nicheAdded >= 2)
        continue
      evil.push(withAspectCoinFlip(roleId, rng))
      nicheAdded++
    }
  }

  if (highChaos && n >= 6 && evil.length < evilCount && rng() < jesterPickBias) {
    const baseJesters = [ROLE_IDS.JESTER, ROLE_IDS.BLIND_JESTER, ROLE_IDS.FAKE_JESTER].filter((id) =>
      canPlaceEvil(evil, id),
    )
    const tryJ = (() => {
      if (!baseJesters.length) return null
      if (crazinessLevel >= 4 && baseJesters.includes(ROLE_IDS.JESTER)) return ROLE_IDS.JESTER
      return pickOne(baseJesters, rng)
    })()
    if (tryJ) {
      const chain = [tryJ]
      if (tryJ === ROLE_IDS.JESTER && eligible(ROLE_IDS.TRUE_JESTER) && rng() < 0.68) {
        chain.push(ROLE_IDS.TRUE_JESTER)
      }
      if (
        crazinessLevel >= 4 &&
        chain.includes(ROLE_IDS.TRUE_JESTER) &&
        eligible(ROLE_IDS.PRIME_JESTER) &&
        rng() < 0.55
      ) {
        chain.push(ROLE_IDS.PRIME_JESTER)
      }
      for (const role of chain) {
        if (evil.length >= evilCount) break
        if (canPlaceEvil(evil, role)) evil.push(role)
      }
    }
  }

  while (evil.length < evilCount) {
    let pick = null
    const tryOrder = [
      () => {
        const bosses = bossCandidates(evil)
        if (!bosses.length) return null
        if (rng() > bossBias) return null
        const b = withAspectCoinFlip(pickOne(bosses, rng), rng)
        return canPlaceEvil(evil, b) ? b : null
      },
      () => {
        if (!B2.length || rng() >= 0.38) return null
        const b = pickOne(B2, rng)
        return canPlaceEvil(evil, b) ? b : null
      },
      () => {
        const jb = jesterBucket(evil)
        if (!jb.length) return null
        if (rng() > jesterPickBias && crazinessLevel < 4) return null
        const j = pickOne(jb, rng)
        return canPlaceEvil(evil, j) ? j : null
      },
      () => {
        const nicheOpts = shuffleInPlace(
          NICHE_EVIL_PRIORITY.filter((id) => canPlaceEvil(evil, id)),
          rng,
        )
        if (nicheOpts.length && rng() < 0.74) return nicheOpts[0]
        const k = pickAvoidDuplicateKing(B4, evil)
        if (k && canPlaceEvil(evil, k)) return k
        return pickAvoidDuplicateKing(B4, evil)
      },
      () => {
        if (!B1.length) return null
        const canHint = B1.includes(ROLE_IDS.HINT_IMPOSTOR)
        if (rng() < 0.72 && B1.includes(ROLE_IDS.STRAIGHT_IMPOSTOR)) {
          return ROLE_IDS.STRAIGHT_IMPOSTOR
        }
        if (canHint) return ROLE_IDS.HINT_IMPOSTOR
        return pickOne(B1, rng)
      },
    ]
    for (const t of tryOrder) {
      pick = t()
      if (pick && canPlaceEvil(evil, pick)) break
      pick = null
    }
    if (!pick) pick = ROLE_IDS.STRAIGHT_IMPOSTOR
    evil.push(withAspectCoinFlip(pick, rng))
  }

  if (!evil.some((r) => IMPOSTOR_FAMILY.has(r))) {
    evil[evil.length - 1] = ROLE_IDS.STRAIGHT_IMPOSTOR
  }

  let chosen = new Array(n).fill(ROLE_IDS.CIVILIAN)
  const evilSlots = shuffleInPlace(
    Array.from({ length: n }, (_, i) => i),
    rng,
  ).slice(0, evilCount)
  evilSlots.forEach((slot, i) => {
    chosen[slot] = evil[i]
  })

  if (crazinessLevel <= 3) {
    chosen = repairWordHolderRatio(chosen, crazinessLevel)
  }
  if (!chosen.some((r) => IMPOSTOR_FAMILY.has(r))) {
    const idx = chosen.findIndex((r) => r === ROLE_IDS.CIVILIAN)
    if (idx >= 0) chosen[idx] = ROLE_IDS.STRAIGHT_IMPOSTOR
  }
  if (crazinessLevel <= 3) {
    chosen = repairWordHolderRatio(chosen, crazinessLevel)
    if (!chosen.some((r) => IMPOSTOR_FAMILY.has(r))) {
      const idx = chosen.findIndex((r) => r === ROLE_IDS.CIVILIAN)
      if (idx >= 0) chosen[idx] = ROLE_IDS.STRAIGHT_IMPOSTOR
    }
  }

  stripAspectsWithoutTetherAnchor(chosen, n, crazinessLevel, hasTwoWords, rng)

  return chosen
}

/**
 * Aspects need a tether target (Straight Impostor or Jester). If none exists, swap Aspect
 * for another tier-4 role when possible instead of leaving a broken seat.
 */
function stripAspectsWithoutTetherAnchor(chosen, n, crazinessLevel, hasTwoWords, rng) {
  const anchorSlots = []
  for (let i = 0; i < chosen.length; i++) {
    if (TETHER_ANCHOR_ROLES.has(chosen[i])) anchorSlots.push(i + 1)
  }

  const eligible = (id) => roleEligible(id, n, crazinessLevel, hasTwoWords)

  function canSwapAspectFor(arr, newRole) {
    if (!eligible(newRole)) return false
    if (SINGLETON_EVIL_ROLES.has(newRole) && arr.includes(newRole)) return false
    if (newRole === ROLE_IDS.TRUE_JESTER && !arr.includes(ROLE_IDS.JESTER)) return false
    if (newRole === ROLE_IDS.PRIME_JESTER && !arr.includes(ROLE_IDS.TRUE_JESTER)) return false
    return true
  }

  const tier4FallbackPool = shuffleInPlace(
    [
      ROLE_IDS.FAKE_FAKE_IMPOSTOR,
      ROLE_IDS.THE_ASSIST,
      ROLE_IDS.PRIME_IMPOSTOR,
      ROLE_IDS.KING_IMPOSTOR,
      ROLE_IDS.EYE_OF_CHAOS,
    ],
    rng,
  )

  for (let i = 0; i < chosen.length; i++) {
    const r = chosen[i]
    if (r !== ROLE_IDS.ASPECT_YIN && r !== ROLE_IDS.ASPECT_YANG) continue
    const aspectPlayer = i + 1
    const hasTetherTarget = anchorSlots.some((slot) => slot !== aspectPlayer)
    if (hasTetherTarget) continue

    let replaced = false
    for (const cand of tier4FallbackPool) {
      if (canSwapAspectFor(chosen, cand)) {
        chosen[i] = cand
        replaced = true
        break
      }
    }
    if (!replaced) chosen[i] = ROLE_IDS.CIVILIAN
  }
}

/** Levels 1–3: at least 2 word-holders (Civ/Detective/Wildcard/Assist) per ratio-impostor. */
function repairWordHolderRatio(roles, crazinessLevel) {
  if (crazinessLevel >= 4) return roles
  const a = [...roles]

  function otherImpostorFamilyExists(skipIndex) {
    return a.some((r, i) => i !== skipIndex && IMPOSTOR_FAMILY.has(r))
  }

  for (let guard = 0; guard < 48; guard++) {
    let w = 0
    let i = 0
    for (const r of a) {
      if (RATIO_WORD_HOLDER_ROLES.has(r)) w++
      if (RATIO_IMPOSTOR_ROLES.has(r)) i++
    }
    if (i === 0 || w >= 2 * i) break
    const idx = a.findIndex((r) => RATIO_IMPOSTOR_ROLES.has(r))
    if (idx < 0) break
    const onlyRatioImp = a.filter((r) => RATIO_IMPOSTOR_ROLES.has(r)).length === 1
    if (onlyRatioImp && !otherImpostorFamilyExists(idx)) break
    a[idx] = ROLE_IDS.CIVILIAN
  }
  return a
}

/** Role labels for Eye of Chaos (true identities; Fake Impostor unmasked here only). */
function displayRoleTitle(roleId) {
  if (roleId === ROLE_IDS.FAKE_IMPOSTOR) return 'Fake Impostor'
  if (roleId === ROLE_IDS.FAKE_FAKE_IMPOSTOR) return 'Hint Impostor'
  return ROLE_UI[roleId]?.title ?? roleId
}

/** King / Assist fellow lists: title contains “Impostor” — excludes Jesters, Eye, Assist, Civilians, etc. */
export function roleIsImpostorNameTeam(roleId) {
  return /\bImpostor\b/i.test(displayRoleTitle(roleId))
}

/** Truthful word tokens per player for Eye of Chaos audit (post-assign). */
function truthWordsForEyePlayer(q, ctx) {
  switch (q.roleId) {
    case ROLE_IDS.CIVILIAN:
    case ROLE_IDS.JESTER:
    case ROLE_IDS.TRUE_JESTER:
    case ROLE_IDS.PRIME_JESTER:
    case ROLE_IDS.THE_ASSIST:
      return ctx.two ? [ctx.realPrimary, ctx.realSecondary] : [ctx.realPrimary]
    case ROLE_IDS.STRAIGHT_IMPOSTOR:
    case ROLE_IDS.BLIND_JESTER:
    case ROLE_IDS.PRIME_IMPOSTOR:
    case ROLE_IDS.ASPECT_YIN:
    case ROLE_IDS.ASPECT_YANG:
      return []
    case ROLE_IDS.HINT_IMPOSTOR:
      return ctx.secondClueWord
        ? [ctx.hintWord, ctx.secondClueWord]
        : [ctx.hintWord]
    case ROLE_IDS.FAKE_IMPOSTOR: {
      const xs = [ctx.dedicatedFake].filter(Boolean)
      if (ctx.two && ctx.secondFakeForFake) xs.push(ctx.secondFakeForFake)
      return xs
    }
    case ROLE_IDS.FAKE_JESTER: {
      const w = ctx.fakeJesterByIndex.get(q.playerIndex)
      return w ? [w] : []
    }
    case ROLE_IDS.FAKE_FAKE_IMPOSTOR:
      return ctx.secondClueWord ? [ctx.hintWord, ctx.secondClueWord] : [ctx.hintWord]
    case ROLE_IDS.HALF_IMPOSTOR:
      return ctx.halfByIndex.get(q.playerIndex) ?? []
    case ROLE_IDS.DETECTIVE: {
      const xs = [ctx.realPrimary]
      if (ctx.two) xs.push(ctx.realSecondary)
      xs.push(ctx.detectiveFake)
      return xs
    }
    case ROLE_IDS.WILDCARD:
      return [...(ctx.wcShuffleByIndex.get(q.playerIndex) ?? [])]
    case ROLE_IDS.KING_IMPOSTOR:
      return [...(ctx.kingFakesListSorted ?? [])]
    case ROLE_IDS.EYE_OF_CHAOS:
      return []
    default:
      return []
  }
}

/**
 * Per-player reveal payloads. Fake Impostor: same copy as Civilian (masked); `roleId` stays FAKE_IMPOSTOR for logic.
 */
export function buildReveals(roles, wordPack, rng = Math.random) {
  const realPrimary = wordPack.realPrimary
  const realSecondary = wordPack.realSecondary
  const fakes = [...wordPack.fakePool]
  const two = Boolean(realSecondary)
  const basiliskInMix = roles.some((r) => isBasiliskRoleId(r))

  const civilianCopy = {
    title: ROLE_UI[ROLE_IDS.CIVILIAN].title,
    blurb: ROLE_UI[ROLE_IDS.CIVILIAN].blurb,
  }

  const packNiche = wordPack.niche ?? 'medium'
  const hintNiche = hintNicheForPack(packNiche)
  const secondClueWord =
    two && realSecondary ? drawHintWord(realSecondary, hintNiche, rng, [realPrimary]) : null

  /** @type {{ playerIndex: number, roleId: string, displayName: string|null, aspectTetherPlayerIndex?: number|null, modifier: object|null, basiliskExecutionTargetIndex?: number|null, basiliskParasiteHostIndex?: number|null, reveal: object, postGame: object }[]} */
  const players = roles.map((roleId, i) => ({
    playerIndex: i + 1,
    roleId,
    displayName: null,
    aspectTetherPlayerIndex: null,
    basiliskExecutionTargetIndex: null,
    basiliskParasiteHostIndex: null,
    modifier: null,
    reveal: {
      title: ROLE_UI[roleId]?.title ?? roleId,
      blurb: ROLE_UI[roleId]?.blurb ?? '',
      lines: [],
      secretActions: [],
      basiliskHollowVoid: false,
      /** Pass & Play: structured payloads (stage names resolved in UI via playerIndex). */
      info: {
        wordRows: [],
        fellowImpostorIndices: null,
        fellowListLabel: null,
        kingFakeWords: null,
        eyeMasterList: null,
        wildcardNote: null,
        basiliskOmniscience: null,
        basiliskExecutionTargetIndex: null,
        basiliskParasiteHostIndex: null,
      },
    },
    postGame: {
      actualRoleTitle: '',
      winCondition: '',
      heldWords: '',
      roleRevealNote: null,
    },
  }))

  // Basilisk-in-mix support: assign targets/hosts and track per-card echoes for Parasite/Boss.
  const basiliskCardEcho = basiliskInMix ? new Map() : null
  const falseProphetFake = basiliskInMix && fakes.length ? pickOne(fakes, rng) : null

  if (basiliskInMix) {
    for (const p of players) {
      if (p.roleId === ROLE_IDS.BASILISK_EXECUTIONER) {
        const cand = players.filter((q) => q.playerIndex !== p.playerIndex).map((q) => q.playerIndex)
        p.basiliskExecutionTargetIndex = cand.length ? pickOne(cand, rng) : null
        p.reveal.info.basiliskExecutionTargetIndex = p.basiliskExecutionTargetIndex
      }
      if (p.roleId === ROLE_IDS.BASILISK_PARASITE) {
        const prefer = players.filter(
          (q) => q.playerIndex !== p.playerIndex && q.roleId !== ROLE_IDS.BASILISK_HOLLOW,
        )
        const poolP = prefer.length ? prefer : players.filter((q) => q.playerIndex !== p.playerIndex)
        p.basiliskParasiteHostIndex = poolP.length
          ? pickOne(
              poolP.map((q) => q.playerIndex),
              rng,
            )
          : null
        p.reveal.info.basiliskParasiteHostIndex = p.basiliskParasiteHostIndex
      }
    }
  }

  const impostorNameTeamIndices = players
    .filter((p) => roleIsImpostorNameTeam(p.roleId))
    .map((p) => p.playerIndex)
  const formatList = (nums) =>
    nums.length ? nums.map((x) => `Player ${x}`).join(', ') : 'No one (unexpected)'

  const fakeImpostor = players.find((p) => p.roleId === ROLE_IDS.FAKE_IMPOSTOR)
  const dedicatedFake = fakeImpostor ? pickOne(fakes, rng) : null

  let secondFakeForMaskedCivilian = null
  if (fakeImpostor && two && dedicatedFake) {
    const pool = fakes.filter((w) => w !== dedicatedFake)
    secondFakeForMaskedCivilian = pool.length ? pickOne(pool, rng) : pickOne(fakes, rng)
  }

  const fakeJesterByIndex = new Map()
  for (const p of players) {
    if (p.roleId === ROLE_IDS.FAKE_JESTER) {
      fakeJesterByIndex.set(p.playerIndex, pickOne(fakes, rng))
    }
  }

  const fakesFromFakeImpostorOrJesterHand = new Set()
  if (dedicatedFake) fakesFromFakeImpostorOrJesterHand.add(dedicatedFake)
  if (secondFakeForMaskedCivilian) fakesFromFakeImpostorOrJesterHand.add(secondFakeForMaskedCivilian)
  for (const w of fakeJesterByIndex.values()) {
    if (w) fakesFromFakeImpostorOrJesterHand.add(w)
  }
  const fromFakeRoleHands = [...fakesFromFakeImpostorOrJesterHand]
  let detectiveFake
  let detectiveFakeFromPool = false
  if (fromFakeRoleHands.length) {
    detectiveFake = pickOne(fromFakeRoleHands, rng)
  } else {
    detectiveFakeFromPool = true
    const decoyPool = fakes.filter((w) => w && w !== realPrimary && w !== realSecondary)
    detectiveFake = pickOne(decoyPool.length ? decoyPool : fakes, rng)
  }

  function buildKingFakesFromFakeImpostorAndFakeJester() {
    const set = new Set()
    if (dedicatedFake) set.add(dedicatedFake)
    if (secondFakeForMaskedCivilian) set.add(secondFakeForMaskedCivilian)
    for (const w of fakeJesterByIndex.values()) {
      if (w) set.add(w)
    }
    return [...set].sort((a, b) => a.localeCompare(b))
  }

  const kingFakesListSorted = buildKingFakesFromFakeImpostorAndFakeJester()

  const tetherAnchorIndices = players
    .filter((p) => TETHER_ANCHOR_ROLES.has(p.roleId))
    .map((p) => p.playerIndex)

  for (const p of players) {
    if (p.roleId !== ROLE_IDS.ASPECT_YIN && p.roleId !== ROLE_IDS.ASPECT_YANG) continue
    const candidates = tetherAnchorIndices.filter((idx) => idx !== p.playerIndex)
    p.aspectTetherPlayerIndex = candidates.length ? pickOne(candidates, rng) : null
  }

  const halfByIndex = new Map()
  const wcShuffleByIndex = new Map()
  const fakeJesterLineByIndex = new Map()

  for (const p of players) {
    const { reveal, roleId } = p
    const wordRows = []
    let fellowImpostorIndices = null
    let fellowListLabel = null
    let wildcardNote = null

    switch (roleId) {
      case ROLE_IDS.BASILISK_FRAGMENT: {
        const sc = scrambleLetters(realPrimary, rng)
        wordRows.push({ label: 'Scrambled truth (letters shuffled)', value: sc })
        basiliskCardEcho?.set(p.playerIndex, [sc])
        reveal.title = 'The Fragment'
        reveal.blurb =
          'You have the answer, but every letter is rearranged. You may look like a liar when you are not.'
        break
      }
      case ROLE_IDS.BASILISK_HOLLOW: {
        reveal.title = ''
        reveal.blurb = ''
        reveal.basiliskHollowVoid = true
        basiliskCardEcho?.set(p.playerIndex, [])
        break
      }
      case ROLE_IDS.BASILISK_FALSE_PROPHET: {
        if (falseProphetFake) {
          wordRows.push({ label: 'The true word', value: falseProphetFake })
          wordRows.push({ label: 'The false trail (disregard)', value: realPrimary })
          basiliskCardEcho?.set(p.playerIndex, [realPrimary, falseProphetFake])
        } else {
          wordRows.push({ label: 'The true word', value: realPrimary })
          basiliskCardEcho?.set(p.playerIndex, [realPrimary])
        }
        reveal.title = 'Chosen One'
        reveal.blurb =
          'You are chosen. The first line is the sacred truth. The second is poison meant to confuse you — trust the first.'
        p.postGame.roleRevealNote = 'Masked as Chosen One (true role: False Prophet)'
        break
      }
      case ROLE_IDS.BASILISK_TRAITOR_CIVILIAN: {
        wordRows.push({ label: 'Real word', value: realPrimary })
        basiliskCardEcho?.set(p.playerIndex, [realPrimary])
        reveal.title = 'Traitor Civilian'
        reveal.blurb =
          'You hold the truth like the faithful — but you win only if the Basilisk’s dominion wins.'
        break
      }
      case ROLE_IDS.BASILISK_EXECUTIONER: {
        wordRows.push({ label: 'Real word', value: realPrimary })
        basiliskCardEcho?.set(p.playerIndex, [realPrimary])
        reveal.title = 'The Executioner'
        reveal.blurb =
          'You have the truth and a mark (shown by stage name on this device). Win by convincing the table to vote them out, no matter their role.'
        break
      }
      case ROLE_IDS.BASILISK_BOSS: {
        basiliskCardEcho?.set(p.playerIndex, [])
        reveal.title = 'The Basilisk'
        reveal.blurb =
          'You see every role and word. If anyone correctly names you as the Basilisk during discussion, you lose instantly.'
        break
      }
      case ROLE_IDS.CIVILIAN:
      case ROLE_IDS.JESTER:
      case ROLE_IDS.PRIME_JESTER:
      case ROLE_IDS.TRUE_JESTER:
        wordRows.push({ label: 'Real word', value: realPrimary })
        if (two) wordRows.push({ label: 'Second word', value: realSecondary })
        if (basiliskInMix) basiliskCardEcho?.set(p.playerIndex, [realPrimary, ...(two ? [realSecondary] : [])])
        break
      case ROLE_IDS.THE_ASSIST:
        wordRows.push({ label: 'Real word', value: realPrimary })
        if (two) wordRows.push({ label: 'Second word', value: realSecondary })
        fellowImpostorIndices = impostorNameTeamIndices.filter((x) => x !== p.playerIndex)
        fellowListLabel = 'Fellow impostors'
        if (basiliskInMix) basiliskCardEcho?.set(p.playerIndex, [realPrimary, ...(two ? [realSecondary] : [])])
        break
      case ROLE_IDS.HINT_IMPOSTOR:
        wordRows.push({ label: 'Clue word', value: wordPack.hintWord })
        if (two && secondClueWord) wordRows.push({ label: 'Second clue word', value: secondClueWord })
        if (basiliskInMix) basiliskCardEcho?.set(p.playerIndex, [wordPack.hintWord, ...(two && secondClueWord ? [secondClueWord] : [])])
        break
      case ROLE_IDS.FAKE_IMPOSTOR:
        wordRows.push({ label: 'Real word', value: dedicatedFake })
        if (two && secondFakeForMaskedCivilian) {
          wordRows.push({ label: 'Second word', value: secondFakeForMaskedCivilian })
        }
        if (basiliskInMix) basiliskCardEcho?.set(p.playerIndex, [dedicatedFake, ...(two && secondFakeForMaskedCivilian ? [secondFakeForMaskedCivilian] : [])].filter(Boolean))
        break
      case ROLE_IDS.FAKE_JESTER: {
        const fj = fakeJesterByIndex.get(p.playerIndex) ?? pickOne(fakes, rng)
        fakeJesterLineByIndex.set(p.playerIndex, fj)
        wordRows.push({ label: 'Your fake word', value: fj })
        if (basiliskInMix) basiliskCardEcho?.set(p.playerIndex, [fj].filter(Boolean))
        break
      }
      case ROLE_IDS.FAKE_FAKE_IMPOSTOR:
        wordRows.push({ label: 'Your Clue', value: wordPack.hintWord })
        if (two && secondClueWord) wordRows.push({ label: 'Second clue word', value: secondClueWord })
        if (basiliskInMix)
          basiliskCardEcho?.set(p.playerIndex, [
            wordPack.hintWord,
            ...(two && secondClueWord ? [secondClueWord] : []),
          ])
        break
      case ROLE_IDS.HALF_IMPOSTOR: {
        const useFirst = rng() < 0.5
        const w = two ? (useFirst ? realPrimary : realSecondary) : realPrimary
        halfByIndex.set(p.playerIndex, [w])
        wordRows.push({
          label: two ? 'Real word (you only know one)' : 'Real word',
          value: w,
        })
        if (basiliskInMix) basiliskCardEcho?.set(p.playerIndex, [w].filter(Boolean))
        break
      }
      case ROLE_IDS.DETECTIVE:
        wordRows.push({ label: 'Real word', value: realPrimary })
        if (two) wordRows.push({ label: 'Second word', value: realSecondary })
        wordRows.push({
          label: detectiveFakeFromPool
            ? 'This word is being held by a liar.'
            : 'Planted fake (from a Fake Impostor or Fake Jester)',
          value: detectiveFake,
        })
        if (basiliskInMix) basiliskCardEcho?.set(p.playerIndex, [realPrimary, ...(two ? [realSecondary] : []), detectiveFake].filter(Boolean))
        break
      case ROLE_IDS.WILDCARD: {
        const nichePool = [...wordBank.medium, ...wordBank.hard].filter(
          (w) => w && w !== realPrimary && w !== realSecondary,
        )
        const nDecoys = rng() < 0.5 ? 1 : 2
        const decoys = pickManyUnique(nichePool, Math.min(nDecoys, Math.max(1, nichePool.length)), rng)
        const bag = shuffleInPlace([realPrimary, ...(two ? [realSecondary] : []), ...decoys], rng)
        wcShuffleByIndex.set(p.playerIndex, bag)
        p.reveal.wildcardWordBag = bag
        wildcardNote =
          'Your words are shuffled below — order is meaningless. The real answer is in the mix with only one or two decoys.'
        if (basiliskInMix) basiliskCardEcho?.set(p.playerIndex, [...bag])
        break
      }
      case ROLE_IDS.KING_IMPOSTOR:
        p.reveal.kingFakeWordList = kingFakesListSorted
        fellowImpostorIndices = impostorNameTeamIndices.filter((x) => x !== p.playerIndex)
        fellowListLabel = 'Fellow impostors'
        if (basiliskInMix) basiliskCardEcho?.set(p.playerIndex, [...(kingFakesListSorted ?? [])])
        break
      case ROLE_IDS.EYE_OF_CHAOS:
        if (basiliskInMix) basiliskCardEcho?.set(p.playerIndex, [])
        break
      case ROLE_IDS.PRIME_IMPOSTOR:
        fellowImpostorIndices = impostorNameTeamIndices.filter((x) => x !== p.playerIndex)
        fellowListLabel = 'Fellow impostors'
        if (basiliskInMix) basiliskCardEcho?.set(p.playerIndex, [])
        break
      case ROLE_IDS.ASPECT_YIN:
      case ROLE_IDS.ASPECT_YANG:
        if (basiliskInMix) basiliskCardEcho?.set(p.playerIndex, [])
        break
      default:
        break
    }

    if (roleId === ROLE_IDS.FAKE_IMPOSTOR) {
      reveal.title = civilianCopy.title
      reveal.blurb = civilianCopy.blurb
    }

    if (roleId === ROLE_IDS.FAKE_FAKE_IMPOSTOR) {
      reveal.title = 'HINT IMPOSTOR'
      reveal.blurb =
        'You are a Hint Impostor. You have been given a clue to the real word to help you assist the Impostors.'
    }

    reveal.info = {
      wordRows,
      fellowImpostorIndices,
      fellowListLabel,
      kingFakeWords: roleId === ROLE_IDS.KING_IMPOSTOR ? kingFakesListSorted : null,
      eyeMasterList: null,
      wildcardNote,
      basiliskOmniscience: null,
      basiliskExecutionTargetIndex: p.basiliskExecutionTargetIndex ?? null,
      basiliskParasiteHostIndex: p.basiliskParasiteHostIndex ?? null,
    }
    reveal.lines = []

    const held = truthHeldWords(roleId, {
      realPrimary,
      realSecondary,
      two,
      dedicatedFake,
      secondFakeForFake: secondFakeForMaskedCivilian,
      hintWord: wordPack.hintWord,
      secondClueWord,
      detectiveFake,
      fakes,
      fakeJesterWord: fakeJesterLineByIndex.get(p.playerIndex) ?? null,
      halfLine: roleId === ROLE_IDS.HALF_IMPOSTOR ? wordRows[0]?.value ?? null : null,
      assistExtra:
        roleId === ROLE_IDS.THE_ASSIST
          ? formatList(impostorNameTeamIndices.filter((x) => x !== p.playerIndex))
          : null,
      aspectTetherPlayerIndex: p.aspectTetherPlayerIndex,
      primeExtra:
        roleId === ROLE_IDS.PRIME_IMPOSTOR
          ? formatList(impostorNameTeamIndices.filter((x) => x !== p.playerIndex))
          : null,
      detectiveFakeFromPool,
      wildcardShuffled: wcShuffleByIndex.get(p.playerIndex)?.join(', ') || null,
      kingFakesListSorted,
    })

    p.postGame = {
      actualRoleTitle: displayRoleTitle(roleId),
      winCondition: ROLE_WIN_SUMMARY[roleId] ?? '',
      heldWords: held,
      roleRevealNote:
        roleId === ROLE_IDS.FAKE_IMPOSTOR
          ? 'Thought they were a Civilian (True Role: Fake Impostor)'
          : null,
    }
  }

  const eyeCtxFinal = {
    realPrimary,
    realSecondary,
    two,
    dedicatedFake,
    secondFakeForFake: secondFakeForMaskedCivilian,
    hintWord: wordPack.hintWord,
    secondClueWord,
    detectiveFake,
    fakeJesterByIndex,
    halfByIndex,
    wcShuffleByIndex,
    kingFakesListSorted,
  }

  for (const p of players) {
    if (p.roleId !== ROLE_IDS.EYE_OF_CHAOS) continue
    const eyeMasterList = players.map((q) => ({
      playerIndex: q.playerIndex,
      roleTitle: displayRoleTitle(q.roleId),
      words: truthWordsForEyePlayer(q, eyeCtxFinal),
    }))
    p.reveal.info = {
      ...p.reveal.info,
      eyeMasterList,
    }
    p.postGame.heldWords = eyeMasterList
      .map(
        (row) =>
          `${row.playerIndex} (${row.roleTitle}): ${row.words.length ? row.words.join(', ') : 'No word'}`,
      )
      .join(' | ')
  }

  if (basiliskInMix) {
    // Parasite siphons the host's echo (if any).
    for (const p of players) {
      if (p.roleId !== ROLE_IDS.BASILISK_PARASITE) continue
      const host = p.basiliskParasiteHostIndex
      const echo = host ? basiliskCardEcho?.get(host) ?? [] : []
      const siphoned = Array.isArray(echo) ? echo : []

      const wordRows = siphoned.length
        ? siphoned.map((v, i) => ({
            label: i === 0 ? 'Siphoned from your host' : `Siphoned echo ${i + 1}`,
            value: v,
          }))
        : [{ label: 'No signal from host', value: '—' }]

      p.reveal.title = 'The Parasite'
      p.reveal.blurb =
        'You steal your host’s words. If they are eliminated, you fall with them. If they survive to the end, you win alone.'
      p.reveal.info = { ...p.reveal.info, wordRows, basiliskParasiteHostIndex: host ?? null }
      basiliskCardEcho?.set(p.playerIndex, [...siphoned])
    }

    // Boss sees all role + word echoes.
    for (const p of players) {
      if (p.roleId !== ROLE_IDS.BASILISK_BOSS) continue
      const basiliskOmniscience = players.map((q) => ({
        playerIndex: q.playerIndex,
        roleTitle: BASILISK_DISPLAY_TITLE[q.roleId] ?? displayRoleTitle(q.roleId),
        words: [...(basiliskCardEcho?.get(q.playerIndex) ?? [])],
      }))
      p.reveal.info = { ...p.reveal.info, basiliskOmniscience }
    }
  }

  return players
}

/** What they actually held — for Big Reveal (not the lie shown in Pass & Play). */
function truthHeldWords(roleId, ctx) {
  const {
    realPrimary,
    realSecondary,
    two,
    dedicatedFake,
    secondFakeForFake,
    hintWord,
    secondClueWord,
    detectiveFake,
    fakes,
    fakeJesterWord,
    halfLine,
    assistExtra,
    aspectTetherPlayerIndex,
    primeExtra,
    wildcardShuffled,
    kingFakesListSorted,
    detectiveFakeFromPool,
  } = ctx

  switch (roleId) {
    case ROLE_IDS.CIVILIAN:
    case ROLE_IDS.JESTER:
    case ROLE_IDS.PRIME_JESTER:
    case ROLE_IDS.TRUE_JESTER:
      return two ? `${realPrimary} · ${realSecondary}` : realPrimary
    case ROLE_IDS.STRAIGHT_IMPOSTOR:
      return 'No word'
    case ROLE_IDS.HINT_IMPOSTOR:
      return two && secondClueWord
        ? `Clues: ${hintWord} · ${secondClueWord}`
        : `Clue: ${hintWord}`
    case ROLE_IDS.FAKE_IMPOSTOR:
      return two && secondFakeForFake
        ? `Believed real words: ${dedicatedFake} · ${secondFakeForFake}`
        : `Believed real word: ${dedicatedFake}`
    case ROLE_IDS.FAKE_FAKE_IMPOSTOR:
      return two && secondClueWord
        ? `Clues toward the real words: ${hintWord} · ${secondClueWord}`
        : `Clue toward the real word: ${hintWord}`
    case ROLE_IDS.FAKE_JESTER:
      return fakeJesterWord ?? '(fake word)'
    case ROLE_IDS.BLIND_JESTER:
      return 'No word'
    case ROLE_IDS.HALF_IMPOSTOR:
      return halfLine ?? '—'
    case ROLE_IDS.DETECTIVE: {
      const plantedNote = detectiveFakeFromPool
        ? `liar-intel (no Fake Impostor/Jester in play): ${detectiveFake}`
        : `planted from Fake Impostor/Jester: ${detectiveFake}`
      return two ? `${realPrimary} · ${realSecondary}; ${plantedNote}` : `${realPrimary}; ${plantedNote}`
    }
    case ROLE_IDS.WILDCARD:
      if (wildcardShuffled) return `Shuffled hand: ${wildcardShuffled}`
      return two
        ? `${realPrimary} · ${realSecondary}; decoys: ${fakes.join(', ')}`
        : `${realPrimary}; decoys: ${fakes.join(', ')}`
    case ROLE_IDS.KING_IMPOSTOR:
      if (kingFakesListSorted?.length)
        return `Fakes from Fake Impostors & Fake Jesters: ${kingFakesListSorted.join(', ')}`
      return '—'
    case ROLE_IDS.EYE_OF_CHAOS:
      return '(Full per-player word audit on your card)'
    case ROLE_IDS.PRIME_IMPOSTOR:
      return `No secret word; knew impostors: ${primeExtra}`
    case ROLE_IDS.THE_ASSIST:
      return two
        ? `${realPrimary} · ${realSecondary}; impostors: ${assistExtra}`
        : `${realPrimary}; impostors: ${assistExtra}`
    case ROLE_IDS.ASPECT_YIN:
    case ROLE_IDS.ASPECT_YANG:
      return aspectTetherPlayerIndex
        ? `Tethered to Player ${aspectTetherPlayerIndex} (stage name on pass & play)`
        : '—'
    default:
      return '—'
  }
}

export function prepareWordPack(wordNiche, twoWordMode, rng = Math.random) {
  const { primary, secondary } = drawRealWords(wordNiche, rng, twoWordMode)
  const fakePool = buildFakeWordPool(primary, secondary, wordNiche, rng, 8)
  const hintWord = drawHintWord(primary, hintNicheForPack(wordNiche), rng, secondary ? [secondary] : [])
  return {
    realPrimary: primary,
    realSecondary: secondary,
    fakePool,
    hintWord,
    niche: wordNiche,
  }
}

/**
 * @param {object} opts
 * @param {number} opts.playerCount
 * @param {1|2|3|4} opts.crazinessLevel
 * @param {boolean} opts.hasTwoWords
 * @param {'tutorial'|'easy'|'medium'|'hard'} opts.wordNiche
 * @param {boolean} [opts.isBasiliskMode] Dominion of the Basilisk experimental mode
 * @param {() => number} [opts.rng]
 */
export function createGameSession({
  playerCount,
  crazinessLevel,
  hasTwoWords,
  wordNiche,
  modifiersEnabled = false,
  isBasiliskMode = false,
  controlMode = 'generated',
  roleCounts,
  modifierCounts,
  curseCounts,
  rng = Math.random,
}) {
  const overridden = controlMode === 'overridden'

  const startAlert = {
    firstPlayerIndex: Math.floor(rng() * playerCount) + 1,
    direction: rng() < 0.5 ? 'clockwise' : 'counterclockwise',
  }

  if (isBasiliskMode) {
    if (overridden) {
      const roles = []

      // Allow user-driven counts; fill remaining players with a safe Basilisk filler.
      for (const roleId of Object.keys(roleCounts ?? {})) {
        const c = Number(roleCounts?.[roleId]) || 0
        if (c > 0) {
          for (let i = 0; i < c; i++) roles.push(roleId)
        }
      }

      if (roles.length > playerCount) {
        throw new Error('Role counters exceed player count.')
      }

      while (roles.length < playerCount) roles.push(ROLE_IDS.BASILISK_FRAGMENT)
      shuffleInPlace(roles, rng)

      const wordPack = prepareWordPackBasilisk(rng)
      const players = buildBasiliskReveals(roles, wordPack, rng)
      assignBasiliskCursesFromCounts(players, curseCounts ?? {}, rng)

      return {
        crazinessLevel: 4,
        players,
        wordPack,
        startAlert,
        flags: {
          isBasiliskMode: true,
          modifiersActive: true,
          cursesActive: true,
          hasJester: false,
          hasTrueJester: false,
          hasPrimeJester: false,
          hasFakeImpostor: false,
          showFakeImpostorWarning: false,
          aspectInPlay: false,
        },
      }
    }

    return createBasiliskSessionInternal({ playerCount, rng })
  }

  if (overridden) {
    const roles = buildOverrideRoles(playerCount, roleCounts, crazinessLevel, hasTwoWords, rng)

    const wordPack = prepareWordPack(wordNiche, hasTwoWords, rng)
    const players = buildReveals(roles, wordPack, rng)
    const anyCursesRequested = Boolean(
      curseCounts && Object.values(curseCounts).some((v) => (Number(v) || 0) > 0),
    )
    if (anyCursesRequested) assignBasiliskCursesFromCounts(players, curseCounts ?? {}, rng)
    assignLinguisticModifiersFromCounts(players, modifierCounts ?? {}, rng)

    const hasFakeImpostor = roles.includes(ROLE_IDS.FAKE_IMPOSTOR)
    const hasJester = roles.some((r) => GENERIC_JESTER_ROLES.has(r))
    const hasTrueJester = roles.includes(ROLE_IDS.TRUE_JESTER)
    const hasPrimeJester = roles.includes(ROLE_IDS.PRIME_JESTER)
    const aspectInPlay = roles.some((r) => ASPECT_ALERT_ROLES.has(r))

    return {
      crazinessLevel,
      players,
      wordPack,
      startAlert,
      flags: {
        hasJester,
        hasTrueJester,
        hasPrimeJester,
        hasFakeImpostor,
        showFakeImpostorWarning: hasFakeImpostor || crazinessLevel >= 2,
        aspectInPlay,
        modifiersActive:
          Boolean(
            Object.values(modifierCounts ?? {}).reduce(
              (acc, v) => acc + (Number(v) || 0),
              0,
            ),
          ) || anyCursesRequested,
        cursesActive: anyCursesRequested,
        isBasiliskMode: false,
      },
    }
  }

  const wordPack = prepareWordPack(wordNiche, hasTwoWords, rng)
  const roles = assignRoles(playerCount, crazinessLevel, hasTwoWords, rng)
  const players = buildReveals(roles, wordPack, rng)

  for (const p of players) {
    p.modifier = modifiersEnabled && rng() < 0.4 ? createLinguisticModifier(rng) : null
  }

  const hasFakeImpostor = roles.includes(ROLE_IDS.FAKE_IMPOSTOR)
  const hasJester = roles.some((r) => GENERIC_JESTER_ROLES.has(r))
  const hasTrueJester = roles.includes(ROLE_IDS.TRUE_JESTER)
  const hasPrimeJester = roles.includes(ROLE_IDS.PRIME_JESTER)
  const aspectInPlay = roles.some((r) => ASPECT_ALERT_ROLES.has(r))

  /** Wild+ paranoia when RNG skipped Fake Impostor. */
  const showFakeImpostorWarning = hasFakeImpostor || crazinessLevel >= 2

  return {
    crazinessLevel,
    players,
    wordPack,
    startAlert,
    flags: {
      hasJester,
      hasTrueJester,
      hasPrimeJester,
      hasFakeImpostor,
      showFakeImpostorWarning,
      aspectInPlay,
      modifiersActive: Boolean(modifiersEnabled),
      isBasiliskMode: false,
    },
  }
}

// ---------------------------------------------------------------------------
// Dominion of the Basilisk (experimental) — isolated branch; does not alter core assign/build.
// ---------------------------------------------------------------------------

export function isBasiliskRoleId(roleId) {
  return typeof roleId === 'string' && roleId.startsWith('BASILISK_')
}

function scrambleLetters(word, rng) {
  if (!word || word.length < 2) return word
  const chars = word.split('')
  for (let i = chars.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }
  const out = chars.join('')
  return out === word ? scrambleLetters(word, rng) : out
}

const BASILISK_DISPLAY_TITLE = {
  [ROLE_IDS.BASILISK_FRAGMENT]: 'The Fragment',
  [ROLE_IDS.BASILISK_HOLLOW]: 'The Hollow',
  [ROLE_IDS.BASILISK_PARASITE]: 'The Parasite',
  [ROLE_IDS.BASILISK_FALSE_PROPHET]: 'False Prophet',
  [ROLE_IDS.BASILISK_TRAITOR_CIVILIAN]: 'Traitor Civilian',
  [ROLE_IDS.BASILISK_EXECUTIONER]: 'The Executioner',
  [ROLE_IDS.BASILISK_BOSS]: 'The Basilisk',
}

const BASILISK_WIN_LINE = {
  [ROLE_IDS.BASILISK_FRAGMENT]: 'Survive and steer the table without being pegged as a liar.',
  [ROLE_IDS.BASILISK_HOLLOW]: 'Mimic those who have words; survive the vote with no signal.',
  [ROLE_IDS.BASILISK_PARASITE]:
    'Win alone if your host survives; you die if they are voted out.',
  [ROLE_IDS.BASILISK_FALSE_PROPHET]:
    'You were fed a reversed truth — win on the side your real word supports.',
  [ROLE_IDS.BASILISK_TRAITOR_CIVILIAN]: 'Win only if the Basilisk’s dominion wins.',
  [ROLE_IDS.BASILISK_EXECUTIONER]: 'Win if the group votes out your marked target.',
  [ROLE_IDS.BASILISK_BOSS]:
    'Dominate with full knowledge — lose instantly if anyone correctly names you as the Basilisk.',
}

const BASILISK_CURSES = [
  {
    id: 'CURSE_THIRD',
    label: 'Curse of the Third',
    rule: 'Every spoken sentence must be exactly three words. No more. No less.',
    isCurse: true,
  },
  {
    id: 'CURSE_ECHO',
    label: 'Curse of the Echo',
    rule: 'Repeat the last word of every sentence you speak three times before you continue.',
    isCurse: true,
  },
  {
    id: 'CURSE_STATIC',
    label: 'Curse of the Static',
    rule: 'Make a short hissing “static” sound before and after each time you speak.',
    isCurse: true,
  },
  {
    id: 'CURSE_FORBIDDEN_LETTER',
    label: 'Curse of the Forbidden Letter',
    rule: 'You may not speak any word containing your forbidden letter.',
    isCurse: true,
  },
]

const FORBIDDEN_LETTER_POOL = ['A', 'E', 'I', 'O', 'U', 'S', 'T', 'R', 'N']

function materializeBasiliskCurse(curseObj, rng = Math.random) {
  if (!curseObj) return null
  if (curseObj.id !== 'CURSE_FORBIDDEN_LETTER') {
    return { ...curseObj }
  }
  const letter = pickOne(FORBIDDEN_LETTER_POOL, rng)
  return {
    ...curseObj,
    label: `${curseObj.label} (${letter})`,
    rule: `Forbidden Letter: ${letter}. During discussion, you may not speak any word that contains “${letter}”.`,
  }
}

export function assignRolesBasilisk(playerCount, rng = Math.random) {
  if (playerCount < 5) {
    throw new Error('Dominion of the Basilisk requires at least 5 players.')
  }
  const core = [
    ROLE_IDS.BASILISK_BOSS,
    ROLE_IDS.BASILISK_EXECUTIONER,
    ROLE_IDS.BASILISK_PARASITE,
  ]
  const pool = [
    ROLE_IDS.BASILISK_FRAGMENT,
    ROLE_IDS.BASILISK_HOLLOW,
    ROLE_IDS.BASILISK_FALSE_PROPHET,
    ROLE_IDS.BASILISK_TRAITOR_CIVILIAN,
  ]
  const extras = []
  for (let i = 0; i < playerCount - 3; i++) {
    extras.push(pool[i % pool.length])
  }
  return shuffleInPlace([...core, ...extras], rng)
}

function prepareWordPackBasilisk(rng) {
  const { primary } = drawRealWords('medium', rng, false)
  const fakePool = buildFakeWordPool(primary, undefined, 'medium', rng, 8)
  return {
    realPrimary: primary,
    realSecondary: undefined,
    fakePool,
    hintWord: null,
    niche: 'medium',
    isBasiliskPack: true,
  }
}

function assignBasiliskCurses(players, rng) {
  for (const p of players) {
    if (rng() < 0.7) {
      p.modifier = materializeBasiliskCurse(pickOne(BASILISK_CURSES, rng), rng)
    } else {
      p.modifier = null
    }
  }
}

function assignBasiliskCursesFromCounts(players, curseCounts, rng = Math.random) {
  const getCurse = (id) => BASILISK_CURSES.find((c) => c.id === id)

  const effective = {
    CURSE_THIRD: Math.max(0, Number(curseCounts?.['CURSE_THIRD']) || 0),
    CURSE_ECHO: Math.max(0, Number(curseCounts?.['CURSE_ECHO']) || 0),
    CURSE_STATIC: Math.max(0, Number(curseCounts?.['CURSE_STATIC']) || 0),
    CURSE_FORBIDDEN_LETTER: Math.max(0, Number(curseCounts?.['CURSE_FORBIDDEN_LETTER']) || 0),
  }

  // Remaining curse assignments beyond the oracle cards.
  const remainingCounts = { ...effective }

  const remainingPlayerIndices = players
    .map((p, i) => (p.modifier == null ? i : -1))
    .filter((i) => i >= 0)
  shuffleInPlace(remainingPlayerIndices, rng)

  const typesInOrder = ['CURSE_THIRD', 'CURSE_ECHO', 'CURSE_STATIC', 'CURSE_FORBIDDEN_LETTER']
  let cursor = 0
  for (const typeId of typesInOrder) {
    const count = Math.max(0, remainingCounts[typeId] || 0)
    const curseObj = getCurse(typeId)
    if (!curseObj || count === 0) continue
    for (let i = 0; i < count; i++) {
      const playerIdx = remainingPlayerIndices[cursor]
      if (playerIdx == null) return
      players[playerIdx].modifier = materializeBasiliskCurse(curseObj, rng)
      cursor++
    }
  }
}

function buildBasiliskReveals(roles, wordPack, rng) {
  const realPrimary = wordPack.realPrimary
  const fakes = [...wordPack.fakePool]
  const falseProphetFake = pickOne(fakes, rng)

  const players = roles.map((roleId, i) => ({
    playerIndex: i + 1,
    roleId,
    displayName: null,
    aspectTetherPlayerIndex: null,
    basiliskExecutionTargetIndex: null,
    basiliskParasiteHostIndex: null,
    modifier: null,
    reveal: {
      title: '',
      blurb: '',
      lines: [],
      secretActions: [],
      basiliskHollowVoid: false,
      info: {
        wordRows: [],
        fellowImpostorIndices: null,
        fellowListLabel: null,
        kingFakeWords: null,
        eyeMasterList: null,
        wildcardNote: null,
        basiliskOmniscience: null,
        basiliskExecutionTargetIndex: null,
        basiliskParasiteHostIndex: null,
      },
    },
    postGame: {
      actualRoleTitle: '',
      winCondition: '',
      heldWords: '',
      roleRevealNote: null,
    },
  }))

  for (const p of players) {
    if (p.roleId === ROLE_IDS.BASILISK_EXECUTIONER) {
      const cand = players.filter((q) => q.playerIndex !== p.playerIndex).map((q) => q.playerIndex)
      p.basiliskExecutionTargetIndex = pickOne(cand, rng)
      p.reveal.info.basiliskExecutionTargetIndex = p.basiliskExecutionTargetIndex
    }
    if (p.roleId === ROLE_IDS.BASILISK_PARASITE) {
      const prefer = players.filter(
        (q) => q.playerIndex !== p.playerIndex && q.roleId !== ROLE_IDS.BASILISK_HOLLOW,
      )
      const poolP = prefer.length ? prefer : players.filter((q) => q.playerIndex !== p.playerIndex)
      p.basiliskParasiteHostIndex = pickOne(
        poolP.map((q) => q.playerIndex),
        rng,
      )
      p.reveal.info.basiliskParasiteHostIndex = p.basiliskParasiteHostIndex
    }
  }

  const cardEcho = new Map()

  for (const p of players) {
    if (p.roleId === ROLE_IDS.BASILISK_PARASITE) continue
    const { reveal, roleId } = p
    let wordRows = []
    switch (roleId) {
      case ROLE_IDS.BASILISK_FRAGMENT: {
        const sc = scrambleLetters(realPrimary, rng)
        wordRows = [{ label: 'Scrambled truth (letters shuffled)', value: sc }]
        cardEcho.set(p.playerIndex, [sc])
        reveal.title = 'The Fragment'
        reveal.blurb =
          'You have the answer, but every letter is rearranged. You may look like a liar when you are not.'
        break
      }
      case ROLE_IDS.BASILISK_HOLLOW: {
        reveal.title = ''
        reveal.blurb = ''
        reveal.basiliskHollowVoid = true
        cardEcho.set(p.playerIndex, [])
        break
      }
      case ROLE_IDS.BASILISK_FALSE_PROPHET: {
        wordRows = [
          { label: 'The true word', value: falseProphetFake },
          { label: 'The false trail (disregard)', value: realPrimary },
        ]
        cardEcho.set(p.playerIndex, [realPrimary, falseProphetFake])
        reveal.title = 'Chosen One'
        reveal.blurb =
          'You are chosen. The first line is the sacred truth. The second is poison meant to confuse you — trust the first.'
        p.postGame.roleRevealNote = 'Masked as Chosen One (true role: False Prophet)'
        break
      }
      case ROLE_IDS.BASILISK_TRAITOR_CIVILIAN: {
        wordRows = [{ label: 'Real word', value: realPrimary }]
        cardEcho.set(p.playerIndex, [realPrimary])
        reveal.title = 'Traitor Civilian'
        reveal.blurb =
          'You hold the truth like the faithful — but you win only if the Basilisk’s dominion wins.'
        break
      }
      case ROLE_IDS.BASILISK_EXECUTIONER: {
        wordRows = [{ label: 'Real word', value: realPrimary }]
        cardEcho.set(p.playerIndex, [realPrimary])
        reveal.title = 'The Executioner'
        reveal.blurb =
          'You have the truth and a mark (shown by stage name on this device). Win by convincing the table to vote them out, no matter their role.'
        break
      }
      case ROLE_IDS.BASILISK_BOSS: {
        cardEcho.set(p.playerIndex, [])
        reveal.title = 'The Basilisk'
        reveal.blurb =
          'You see every role and word. If anyone correctly names you as the Basilisk during discussion, you lose instantly.'
        break
      }
      default:
        break
    }
    reveal.info = { ...reveal.info, wordRows }
    reveal.lines = []
  }

  for (const p of players) {
    if (p.roleId !== ROLE_IDS.BASILISK_PARASITE) continue
    const { reveal } = p
    const host = p.basiliskParasiteHostIndex
    const echo = cardEcho.get(host) ?? []
    let wordRows = []
    if (echo.length) {
      wordRows = echo.map((v, i) => ({
        label: i === 0 ? 'Siphoned from your host' : `Siphoned echo ${i + 1}`,
        value: v,
      }))
    } else {
      wordRows = [{ label: 'No signal from host', value: '—' }]
    }
    cardEcho.set(p.playerIndex, [...echo])
    reveal.title = 'The Parasite'
    reveal.blurb =
      'You steal your host’s words. If they are eliminated, you fall with them. If they survive to the end, you win alone.'
    reveal.info = { ...reveal.info, wordRows }
  }

  for (const p of players) {
    const roleId = p.roleId
    p.postGame.actualRoleTitle = BASILISK_DISPLAY_TITLE[roleId] ?? roleId
    p.postGame.winCondition = BASILISK_WIN_LINE[roleId] ?? ''
    const echo = cardEcho.get(p.playerIndex) ?? []
    p.postGame.heldWords = echo.length ? echo.join(' · ') : 'No word'

    if (roleId === ROLE_IDS.BASILISK_BOSS) {
      const basiliskOmniscience = players.map((q) => ({
        playerIndex: q.playerIndex,
        roleTitle: BASILISK_DISPLAY_TITLE[q.roleId] ?? q.roleId,
        words: [...(cardEcho.get(q.playerIndex) ?? [])],
      }))
      p.reveal.info = { ...p.reveal.info, basiliskOmniscience }
      p.postGame.heldWords = '(Full dominion view on your card)'
    }
  }

  return players
}

function createBasiliskSessionInternal({ playerCount, rng }) {
  const wordPack = prepareWordPackBasilisk(rng)
  const roles = assignRolesBasilisk(playerCount, rng)
  const players = buildBasiliskReveals(roles, wordPack, rng)
  assignBasiliskCurses(players, rng)

  return {
    crazinessLevel: 4,
    players,
    wordPack,
    startAlert: {
      firstPlayerIndex: Math.floor(rng() * playerCount) + 1,
      direction: rng() < 0.5 ? 'clockwise' : 'counterclockwise',
    },
    flags: {
      isBasiliskMode: true,
      modifiersActive: true,
      cursesActive: true,
      hasJester: false,
      hasTrueJester: false,
      hasPrimeJester: false,
      hasFakeImpostor: false,
      showFakeImpostorWarning: false,
      aspectInPlay: false,
    },
  }
}
