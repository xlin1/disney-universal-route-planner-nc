export type RideType =
  | 'coaster'
  | 'thrill'
  | 'water'
  | 'dark'
  | 'simulator'
  | 'family'
  | 'scenic'
  | 'show'
  | 'maze'
  | 'other'

export const RIDE_TYPE_LABEL: Record<RideType, string> = {
  coaster: 'Coaster',
  thrill: 'Thrill ride',
  water: 'Water ride',
  dark: 'Dark ride',
  simulator: 'Simulator / 3D',
  family: 'Family ride',
  scenic: 'Scenic / transport',
  show: 'Show / tour',
  maze: 'Haunted maze',
  other: 'Attraction',
}

// The live data feed only says "attraction", so the category is inferred from the ride name.
// Order matters: the first matching rule wins.
const RULES: [RideType, RegExp][] = [
  [
    'maze',
    /hellraiser|evil dead|killer klowns|sinners|dead deader|killce|ozzy|stranger things|terror tram|horror nights|scarehouse/,
  ],
  [
    'coaster',
    /coaster|space mountain|big thunder|matterhorn|screamin|hagrid|velocicoaster|hulk|mummy|hollywood drift|hippogriff|flying unicorn|dragon racer|rock 'n'|everest|seven dwarfs|mine train|mine-cart|cosmic rewind|storm runner|rip ride|rockit|gringotts|sky school|primeval|werewolf|wing gliders|starfall|pteranodon/,
  ],
  [
    'water',
    /splash mountain|bayou adventure|river adventure|rapids|grizzly river|kali river|bilge|popeye|dudley|jaws|jurassic world - the ride|ripsaw|water(?!world)|log flume/,
  ],
  [
    'thrill',
    /tower of terror|fearfall|drop|doom|breakout|radiator springs racers|test track|storm force|astronomica|fyre drill/,
  ],
  [
    'simulator',
    /3d|4d|simulator|simpsons|transformers|despicable me|minion mayhem|spider-man|soarin|star tours|smugglers run|forbidden journey|skull island|kong|men in black|flight of passage|race through|mission: space|back to the future|shrek|e\.t\./,
  ],
  [
    'dark',
    /haunted mansion|pirates of|small world|peter pan|pinocchio|snow white|toad|alice in|winnie|buzz lightyear|roger rabbit|monsters|indiana jones|runaway railway|resistance|mario kart|cat in the hat|secret life of pets|kung fu panda|little mermaid|ariel|toy story|ratatouille|ministry|web slingers|stormfury|dark universe|ghost|villain-con/,
  ],
  [
    'family',
    /dumbo|carousel|carrousel|caro-seuss|orbitor|teacups|swirly|casey jr|duck pond|bowser jr|dinoplay|fun land|playground|play area|treehouse|tom sawyer|pirate's lair|autopia|roadsters|jamboree|jellyfish|swings|zephyr|pal-a-round|emotional whirlwind|challenge trail|yoshi|viking training|one fish|twirl|mad tea|how-to-play|minnie's house/,
  ],
  [
    'scenic',
    /railroad|riverboat|cruise|canoes|submarine|monorail|train|trolley|tram|express|sailing ship|skyway|gondola|boat|ferry|steamboat|vehicles/,
  ],
  [
    'show',
    /tour|tiki room|great moments|cinema|theat|show|stunt|magical life|exhibit|meet|greeting|shootin|fortune teller|ollivander|animal actors|discovery center|experience|film|gallery|turtle talk|philharmagic|academy|workshop|walkthrough|spotlight/,
  ],
]

export function classifyRide(name: string): RideType {
  const normalized = name
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[™®]/g, '')
  for (const [type, pattern] of RULES) {
    if (pattern.test(normalized)) return type
  }
  return 'other'
}
