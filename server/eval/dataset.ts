/**
 * A 40-link test library with topic clusters (several recipes, several coding
 * articles...), and 24 searches with the links a person would want back.
 * Six searches have NO right answer: a good search shows nothing for them.
 *
 * `keywords` are AI search keywords of the kind Gemini writes (migration 0006).
 * They were written by hand to resemble typical model output, one link at a time,
 * so treat results that use them as an estimate of the real effect.
 */
export const library = [
  // food (8)
  ["Best Fudgy Brownies Recipe", "Rich, fudgy and chocolatey brownies with a crackly top. Easy one-bowl recipe.", "sallysbakingaddiction.com"],
  ["Brown Butter Brownies", "Nutty brown butter and two kinds of chocolate make the ultimate brownie.", "bonappetit.com"],
  ["The one-bowl chocolate cake that never fails", "A dense, fudgy cake with hot coffee in the batter. No mixer, one bowl.", "seriouseats.com"],
  ["Classic lemon tart", "Buttery pastry shell filled with a silky, tangy lemon curd.", "bbcgoodfood.com"],
  ["Crispy chilli oil noodles in fifteen minutes", "Garlic, chilli flakes and hot oil poured over noodles. A fast weeknight dinner.", "seriouseats.com"],
  ["Chickpea and spinach curry", "A one-pot vegan curry with coconut milk, ready in 30 minutes.", "budgetbytes.com"],
  ["How to make sourdough starter from scratch", "Flour, water and a week of patience: feeding schedules and troubleshooting.", "theperfectloaf.com"],
  ["Masala chai at home", "Black tea simmered with milk, ginger, cardamom and cloves.", "youtube.com"],
  // programming (7)
  ["Python decorators, from first principles", "Functions that take functions, closures, and why @ is just syntax.", "realpython.com"],
  ["How DNS actually works, with comics", "A friendly zine-style walkthrough of resolvers, records and caching.", "jvns.ca"],
  ["React useEffect explained", "When effects run, cleanup functions, and the dependency array.", "react.dev"],
  ["A gentle introduction to Git branching", "Commits, branches, merges and rebases with diagrams.", "learngitbranching.js.org"],
  ["SQL joins visualised", "Inner, left, right and full outer joins explained with Venn diagrams.", "medium.com"],
  ["Big O notation for beginners", "How to reason about how fast an algorithm grows with input size.", "freecodecamp.org"],
  ["Excalidraw", "A virtual whiteboard for sketching hand-drawn-looking diagrams.", "excalidraw.com"],
  // travel (6)
  ["Faroe Islands in fog, a photo series", "Grass roofs, cliffs and very patient sheep.", "flickr.com"],
  ["Two weeks backpacking in Vietnam", "Hanoi to Ho Chi Minh City by train and bus, with costs.", "nomadicmatt.com"],
  ["Kyoto's quietest temples", "Skip the crowds: small temples and gardens worth an early start.", "cntraveler.com"],
  ["Hiking the Kumaon Himalayas", "A five-day trek route, permits and the best season to go.", "thrillophilia.com"],
  ["A library inside a lighthouse on the Norwegian coast", "You can stay the night, read anything on the shelves.", "atlasobscura.com"],
  ["Cheapest ways to travel across Europe by train", "Interrail passes, night trains and booking tips.", "seat61.com"],
  // science (5)
  ["Webb's newest image of a stellar nursery", "Pillars of dust and gas where new stars are forming, seen in infrared.", "nasa.gov"],
  ["How a mechanical watch actually works", "Gears, springs and escapements, explained with 3D animation.", "youtube.com"],
  ["Why the sky is blue", "Rayleigh scattering explained simply.", "youtube.com"],
  ["Black holes in 10 minutes", "Event horizons, spaghettification and Hawking radiation.", "kurzgesagt.org"],
  ["How vaccines train your immune system", "Antigens, antibodies and memory cells.", "nature.com"],
  // design (5)
  ["Choosing type for long-form reading", "x-height, contrast, and why your body text should be boring on purpose.", "practicaltypography.com"],
  ["A small Lisbon flat built around one long oak bench", "The architects removed every interior wall.", "dezeen.com"],
  ["Colour palettes from classic films", "Frames from famous movies turned into colour swatches.", "behance.net"],
  ["Are.na channel: hand-painted shop signs", "Lettering on shopfronts from around the world.", "are.na"],
  ["Designing dark mode the right way", "Contrast, elevation and why pure black is a mistake.", "uxdesign.cc"],
  // mind / productivity (5)
  ["Why boredom is good for you", "Psychologists argue boredom is a signal, not a problem to be solved.", "theguardian.com"],
  ["How to actually sleep better", "Light, caffeine timing and a consistent wake-up time matter most.", "nytimes.com"],
  ["The Pomodoro technique", "Work in 25-minute blocks with short breaks to stay focused.", "todoist.com"],
  ["Meditation for people who can't sit still", "Short walking and breathing practices for restless minds.", "headspace.com"],
  ["Deep work: rules for focused success", "Book summary: why distraction-free work is rare and valuable.", "blinkist.com"],
  // misc (4)
  ["What did people do for fun on long sea voyages in the 1700s?", "Card games, theatre, fiddles and a surprising amount of knitting.", "reddit.com"],
  ["The last typewriter repairman in the city", "A profile of a shop that has outlived three generations of technology.", "nytimes.com"],
  ["Beginner's guide to houseplants", "Which plants survive low light and forgetful watering.", "thespruce.com"],
  ["How to start running: couch to 5K", "A nine-week plan from walking to running 5 kilometres.", "nhs.uk"],
].map(([title, description, domain]) => ({ title, description, domain, siteName: null, notes: null }));

const t = (...titles: string[]) => titles;
// Expected = what a person would want to see for this search (meaning matches).
export const queries: [string, string[]][] = [
  ["sweet", t("Best Fudgy Brownies Recipe", "Brown Butter Brownies", "The one-bowl chocolate cake that never fails", "Classic lemon tart")],
  ["dessert", t("Best Fudgy Brownies Recipe", "Brown Butter Brownies", "The one-bowl chocolate cake that never fails", "Classic lemon tart")],
  ["baking", t("Best Fudgy Brownies Recipe", "Brown Butter Brownies", "The one-bowl chocolate cake that never fails", "Classic lemon tart", "How to make sourdough starter from scratch")],
  ["quick dinner ideas", t("Crispy chilli oil noodles in fifteen minutes", "Chickpea and spinach curry")],
  ["indian food", t("Chickpea and spinach curry", "Masala chai at home")],
  ["learn to code", t("Python decorators, from first principles", "React useEffect explained", "A gentle introduction to Git branching", "SQL joins visualised", "Big O notation for beginners")],
  ["databases", t("SQL joins visualised")],
  ["frontend development", t("React useEffect explained", "Designing dark mode the right way")],
  ["japan trip", t("Kyoto's quietest temples")],
  ["budget travel", t("Two weeks backpacking in Vietnam", "Cheapest ways to travel across Europe by train")],
  ["mountains", t("Hiking the Kumaon Himalayas")],
  ["astronomy", t("Webb's newest image of a stellar nursery", "Black holes in 10 minutes")],
  ["physics explained", t("Why the sky is blue", "Black holes in 10 minutes", "How a mechanical watch actually works")],
  ["typography", t("Choosing type for long-form reading", "Are.na channel: hand-painted shop signs")],
  ["interior design", t("A small Lisbon flat built around one long oak bench")],
  ["productivity", t("The Pomodoro technique", "Deep work: rules for focused success")],
  ["mental health", t("Why boredom is good for you", "Meditation for people who can't sit still", "How to actually sleep better")],
  ["exercise", t("How to start running: couch to 5K")],
  // nothing relevant saved: should show nothing (or very little)
  ["football scores", t()],
  ["filing income tax", t()],
  ["car insurance", t()],
  ["dog training", t()],
  ["cryptocurrency", t()],
  ["wedding dresses", t()],
];

export const keywords: Record<string, string> = {
  "Best Fudgy Brownies Recipe": "dessert, sweet, baking, chocolate, brownies, treat, bake, recipe, snack",
  "Brown Butter Brownies": "dessert, sweet, baking, chocolate, brownies, treat, bake, recipe",
  "The one-bowl chocolate cake that never fails": "dessert, sweet, baking, cake, chocolate, easy, recipe, bake",
  "Classic lemon tart": "dessert, sweet, baking, pastry, tart, lemon, french, recipe",
  "Crispy chilli oil noodles in fifteen minutes": "quick dinner, noodles, spicy, chinese food, weeknight meal, asian, recipe, easy",
  "Chickpea and spinach curry": "vegan, vegetarian, curry, indian food, dinner, healthy, one pot, recipe",
  "How to make sourdough starter from scratch": "bread, baking, sourdough, fermentation, yeast, homemade, guide",
  "Masala chai at home": "tea, drink, indian, chai, spices, beverage, recipe, video",
  "Python decorators, from first principles": "programming, python, coding, tutorial, functions, software development",
  "How DNS actually works, with comics": "networking, internet, programming, web, how it works, computer science, comic",
  "React useEffect explained": "react, javascript, frontend, web development, programming, hooks, tutorial",
  "A gentle introduction to Git branching": "git, version control, programming, developer tools, tutorial, coding",
  "SQL joins visualised": "sql, databases, data, programming, queries, tutorial",
  "Big O notation for beginners": "algorithms, computer science, programming, performance, coding interview, beginners",
  "Excalidraw": "whiteboard, drawing, diagrams, sketching, tool, design, collaboration",
  "Faroe Islands in fog, a photo series": "photography, travel, landscape, nordic, islands, nature, scenery",
  "Two weeks backpacking in Vietnam": "travel, backpacking, southeast asia, budget travel, itinerary, trip",
  "Kyoto's quietest temples": "japan, travel, temples, kyoto, culture, sightseeing, trip",
  "Hiking the Kumaon Himalayas": "hiking, trekking, mountains, himalayas, india, outdoors, travel",
  "A library inside a lighthouse on the Norwegian coast": "travel, unusual places, norway, books, accommodation, lighthouse",
  "Cheapest ways to travel across Europe by train": "travel, europe, trains, budget travel, rail, interrail, tips",
  "Webb's newest image of a stellar nursery": "space, astronomy, telescope, stars, nasa, science, jwst",
  "How a mechanical watch actually works": "watches, engineering, mechanics, how it works, horology, video",
  "Why the sky is blue": "physics, science, light, atmosphere, explained, video",
  "Black holes in 10 minutes": "space, astronomy, physics, black holes, science, video, explained",
  "How vaccines train your immune system": "health, biology, medicine, immunology, science, vaccines",
  "Choosing type for long-form reading": "typography, fonts, design, reading, web design, typefaces",
  "A small Lisbon flat built around one long oak bench": "architecture, interior design, apartment, home, furniture, portugal",
  "Colour palettes from classic films": "colour, design inspiration, film, cinema, palettes, art",
  "Are.na channel: hand-painted shop signs": "lettering, signs, typography, design inspiration, graphic design",
  "Designing dark mode the right way": "ui design, dark mode, ux, web design, colour, interface",
  "Why boredom is good for you": "psychology, mental health, wellbeing, boredom, mind, creativity",
  "How to actually sleep better": "sleep, health, wellbeing, habits, insomnia, rest",
  "The Pomodoro technique": "productivity, focus, time management, work, study tips",
  "Meditation for people who can't sit still": "meditation, mindfulness, mental health, anxiety, calm, wellbeing",
  "Deep work: rules for focused success": "productivity, focus, book summary, work, career, concentration",
  "What did people do for fun on long sea voyages in the 1700s?": "history, sailing, ships, 18th century, entertainment, reddit",
  "The last typewriter repairman in the city": "typewriters, craftsmanship, repair, profile, nostalgia, small business",
  "Beginner's guide to houseplants": "plants, gardening, houseplants, home, indoor plants, care",
  "How to start running: couch to 5K": "running, fitness, exercise, beginners, training plan, health",
};
