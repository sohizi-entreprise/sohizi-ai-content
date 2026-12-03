export type FallbackProjectFormat =
  "storytime" | "explainer" | "documentary" | "presenter"

export const DEFAULT_FALLBACK_FORMAT: FallbackProjectFormat = "storytime"

export const FALLBACK_IDEAS_BY_FORMAT: Record<
  FallbackProjectFormat,
  readonly string[]
> = {
  storytime: [
    "A late-night subway conductor finds an unclaimed cassette walkman that plays conversations from the exact same train car twenty years in the future. When he hears his own voice warning passengers to get off at the next stop, he has sixty seconds to pull the emergency brake.",
    "An apprentice watchmaker in a flooded Venetian workshop is hired to repair a pocket watch that runs backward by exactly four minutes each midnight. On the night she finally fixes the gear, the water outside freezes and the client knocks twice—once from the street, once from inside the vault.",
    "A retired stunt driver working as a small-town school bus operator recognizes the matte-black sedan tailing her afternoon route from a heist she walked away from a decade ago. She uses every backroad shortcut on her map to get the kids home before the final turnoff.",
    "In a desert motel where neon signs hum louder than the highway, a night clerk checks in a guest carrying a locked botanical case that blooms only during power outages. Before sunrise, the clerk must decide whether to restore the grid or let the desert bloom for the first time in a century.",
    "A deaf foley artist recording footsteps in an abandoned theater notices the playback waveform includes a second pair of heels matching her rhythm half a beat late. Instead of fleeing, she taps out a question on the floorboards and waits for the room to answer.",
    "Two estranged brothers inherit a cramped noodle stall on a rainy Tokyo alley with one stipulation: they must cook the founder's unlisted midnight broth for seven consecutive nights without speaking. By night five, the regulars lining up outside aren't ordering food—they're returning favors owed to their father.",
    "A high-altitude weather balloon technician retrieves a downed camera payload from a glacier, only to find footage of a lush forest canopy where the ice field should be. Tracing the GPS drift leads him to a ridge that only exists during magnetic storms.",
    "A museum restorer cleaning soot from a seventeenth-century Dutch harbor painting uncovers a tiny figure in the crowd holding a modern disposable camera. That evening, a newly developed print of the gallery wall—taken from inside the frame—slides under her studio door.",
    "On the last ferry out of a seasonal island town, a teenage baker realizes the wedding cake in her delivery van belongs to the couple she just watched board the wrong boat. With the harbor fog rolling in, she commandeers a lobster skiff to make the handoff mid-channel.",
    "A municipal archivist cataloging dead-letter boxes from a demolished post office opens a postcard addressed to her apartment number, dated tomorrow, asking her not to throw away the blue umbrella in the hallway. When she gets home, a stranger's wet blue umbrella is leaning against her door.",
  ],
  explainer: [
    "Why do airplane windows have that tiny pinhole at the bottom, and what happens to cabin pressure at 35,000 feet if it clogs? Follow a single breath of air across the three panes to see how a millimeter-wide vent keeps the inner window from shattering.",
    "How does noise-canceling audio erase the roar of a jet engine without muting the flight attendant's voice right next to you? Visualize two sound waves colliding in slow motion to show how inverted phase turns loud chaos into flat silence in under a millisecond.",
    "What actually happens inside a lithium battery during the final ten percent of fast charging, and why does that last stretch take almost as long as the first eighty? Zoom into the graphite anode like a parking garage filling up at rush hour.",
    "How can a submarine navigate for weeks beneath polar ice without GPS, windows, or sonar pings that would give away its position? Trace the spinning gyroscopes and accelerometers of inertial navigation, where every tiny turn is integrated from a single starting coordinate.",
    "Why does wet pavement look glossy and dark from a distance even though water itself is completely transparent? Follow a beam of streetlight hitting dry concrete versus a thin water film to see how total internal reflection traps light before it reaches your eyes.",
    "How do undersea fiber-optic cables cross jagged mid-ocean ridges and shark-patrolled shelves to deliver a webpage across continents in sixty milliseconds? Slice open a garden-hose-sized deep-sea cable to reveal the hair-thin glass core, copper power tube, and laser repeaters firing every fifty miles.",
    "Why does freshly baked bread go stale faster in the refrigerator than on the counter, even though cold usually slows down spoilage? Watch starch molecules recrystallize at forty degrees and see why a quick toast temporarily rewinds the chemistry.",
    "How does a mechanical thermostat or quartz wristwatch keep precise rhythm for years using a microscopic tuning fork carved out of crystal? Slow down 32,768 vibrations per second until you can see the piezoelectric pulse counting out a single second.",
    "Why can figure skaters spin three times faster simply by pulling their arms in, with zero extra push from the ice? Map angular momentum onto a glowing ring around the skater's body to show how shrinking the radius forces rotational speed to spike.",
    "How does a single QR code still scan cleanly even when a logo covers the center or a coffee stain obscures a corner? Peel back the grid into data modules and Reed-Solomon error-correction blocks that reconstruct missing squares on the fly.",
  ],
  documentary: [
    "Every winter, a three-person crew rows out to a decommissioned Baltic sea fort to calibrate analog tide gauges that have run continuously since 1898. Through logbooks, salt-rusted brass gears, and storm footage, their routine reveals how a century of paper charts anchors modern climate models.",
    "Beneath a bustling overpass in Osaka, a retired typographer spends his nights rescuing hand-painted shop signs before demolition crews arrive at dawn. His warehouse of glowing acrylic kanji becomes an accidental museum of post-war neighborhood life.",
    "In the high Atacama desert, amateur astronomers share gravel turnouts with lithium haulers, racing encroaching industrial floodlights to photograph faint southern nebulae. Observational night-sky timelapses and quiet roadside interviews capture the last truly dark horizon on Earth.",
    "Once a week, a floating library boat navigates the flooded blackwater tributaries of the Peruvian Amazon to swap paperbacks at stilted river schools. Following one crate of dog-eared science books across three villages shows how stories travel where roads cannot.",
    "Inside a converted grain silo in rural Iceland, two acoustic engineers record the resonant hum of geothermal vents to archive disappearing subterranean soundscapes. Their field tapes document how shifting magma chambers slowly retune the valley underfoot.",
    "At 3 a.m. in New York's flower district, wholesale buyers inspect stems by flashlight in a ninety-minute window between cargo flights from Bogotá and morning florist vans. Tracking a single bundle of heirloom roses exposes the clockwork logistics behind a fleeting centerpiece.",
    "In a windswept village in northern Portugal, four septuagenarian weavers are the last speakers of a whistled shepherd dialect that carries two miles across granite gorges. Archival recordings and canyon echoes trace their effort to teach the language to local schoolchildren.",
    "A small team of forensic luthier-conservationists X-rays centuries-old cellos in Cremona without ever removing a single drop of varnish. Micro-CT scans of wormholes and alpine spruce tree rings reconstruct the exact winter frost that shaped their sound.",
    "Along the retired freight spurs of central Berlin, urban botanists catalog rare steppe wildflowers that arrived as seeds on nineteenth-century grain trains. Ground-level macro photography reveals a wild ecosystem thriving between rusted rails and concrete sleepers.",
    "For forty years, one projectionist in a single-screen neighborhood cinema in Manila has spliced 35mm prints by hand using tape, acetone, and memory. As the theater prepares for its final reel, the booth becomes a portrait of analog craft holding out against digital silence.",
  ],
  presenter: [
    "Open on a split screen of two identical coffee shops on the same block—one with a line out the door, one empty—then walk the viewer through the three menu-psychology cues hiding in plain sight.",
    "Hold up a crumpled receipt and a luxury watch box to the camera, then break down why our brains judge product quality in the first 400 milliseconds of touch and sound before we ever read a spec sheet.",
    "Start by muting the audio track for three seconds of dramatic footage, then step into frame to show how five everyday kitchen objects create the most convincing movie sound effects.",
    "Stand in front of a whiteboard covered in failed startup logos and walk through the survivorship bias trap that tricks creators into copying the wrong habits from industry winners.",
    "Drop a smartphone onto a desk next to a 1980s graphing calculator and explain, in three visual leaps, why rockets and medical devices still trust decades-old chips over bleeding-edge processors.",
    "Show two cuts of the exact same thirty-second scene—one edited on the beat, one cut three frames early—and demonstrate to the audience why invisible eye-trace editing feels faster without shortening the runtime.",
    "Place three everyday maps on a table and point out the coastlines that don't match, unpacking why flattening a sphere onto a screen forces every mapmaker to choose which truth to distort.",
    "Hold a single LED bulb at three different angles around your face in real time, showing creators how moving one light source by forty-five degrees flips a shot from comedy to thriller.",
    "Flip open a classic novel to its first sentence and break down the 'hook, friction, payoff' rhythm that keeps viewers watching past the first five seconds of any video.",
    "Line up four colored notebooks on a desk and walk the audience through a dead-simple constraint system for turning a vague creative hunch into a shoot-ready one-page brief in fifteen minutes.",
  ],
}

export function resolveFallbackFormat(
  format?: string | null,
): FallbackProjectFormat {
  const normalized = format?.trim().toLowerCase()
  if (!normalized) return DEFAULT_FALLBACK_FORMAT

  if (normalized === "storytime" || normalized === "storyteller") {
    return "storytime"
  }
  if (
    normalized === "explainer" ||
    normalized === "documentary" ||
    normalized === "presenter"
  ) {
    return normalized
  }

  return DEFAULT_FALLBACK_FORMAT
}

export function getRandomFallbackIdea(format?: string | null): string {
  const key = resolveFallbackFormat(format)
  const ideas = FALLBACK_IDEAS_BY_FORMAT[key]
  const index = Math.floor(Math.random() * ideas.length)
  return ideas[index] ?? FALLBACK_IDEAS_BY_FORMAT[DEFAULT_FALLBACK_FORMAT][0]!
}
