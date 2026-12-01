import type { ContentType } from "../../types/models.js";

/**
 * Curio's built-in knowledge: common topics people organise links into.
 *
 * A user's collection is linked to a topic when its NAME matches one of the
 * topic's `names` (so a collection called "Recipes" or "Cooking" gets the Food
 * topic's knowledge). A collection with an unusual name ("Things for Mum")
 * still works through its own name, description and keywords.
 *
 * Adding a topic or a keyword here is the easiest way to make suggestions smarter.
 */
export interface Topic {
  names: string[]; // collection names that mean this topic
  keywords: string[]; // words in a title/description that hint at it
  domains: string[]; // sites that are almost always about it
  contentTypes?: ContentType[]; // link types that strongly suggest it
}

export const TOPICS: Topic[] = [
  {
    names: ["food", "recipes", "recipe", "cooking", "baking", "kitchen", "eat", "eats", "meals", "dinner ideas"],
    keywords: [
      "recipe", "recipes", "cook", "cooking", "bake", "baking", "cake", "cookies", "bread", "dinner", "lunch",
      "breakfast", "dessert", "ingredients", "chef", "kitchen", "sauce", "noodles", "pasta", "curry", "soup",
      "salad", "chocolate", "vegan", "vegetarian", "biryani", "paneer", "dal", "restaurant", "snack", "flour",
      "cheesecake", "brownie", "cookie", "pie", "muffin", "pancake", "smoothie", "pizza", "burger", "sandwich",
      "chicken", "rice", "eggs", "masala", "chutney", "dosa", "idli", "roti", "noodle", "ramen", "sushi", "tacos",
      "no bake", "air fryer", "one pot", "meal prep",
    ],
    domains: [
      "seriouseats.com", "bonappetit.com", "allrecipes.com", "epicurious.com", "food52.com", "bbcgoodfood.com",
      "cooking.nytimes.com", "budgetbytes.com", "minimalistbaker.com", "indianhealthyrecipes.com",
      "hebbarskitchen.com", "vegrecipesofindia.com", "smittenkitchen.com", "kingarthurbaking.com",
    ],
    contentTypes: ["recipe"],
  },
  {
    names: ["technology", "tech", "programming", "code", "coding", "dev", "development", "software", "computer science", "cs", "engineering", "web dev"],
    keywords: [
      "python", "javascript", "typescript", "react", "node", "nodejs", "api", "tutorial", "programming", "code",
      "coding", "developer", "software", "github", "linux", "database", "sql", "algorithm", "algorithms", "css",
      "html", "backend", "frontend", "framework", "library", "compiler", "rust", "java", "docker", "git",
      "machine learning", "deep learning", "neural network", "llm", "data structures", "open source",
      "async", "frontend", "full stack", "web development", "android", "kotlin", "flutter", "swift", "ubuntu",
      "distro", "terminal", "command line", "vscode", "next js", "tailwind", "supabase", "postgres", "kubernetes",
    ],
    domains: [
      "github.com", "stackoverflow.com", "dev.to", "realpython.com", "freecodecamp.org", "geeksforgeeks.org",
      "developer.mozilla.org", "css-tricks.com", "smashingmagazine.com", "leetcode.com", "npmjs.com",
      "news.ycombinator.com", "digitalocean.com", "w3schools.com", "kaggle.com", "huggingface.co",
    ],
    contentTypes: ["tool"],
  },
  {
    names: ["design", "inspiration", "interiors", "interior design", "architecture", "typography", "ui", "ux", "visual", "art", "aesthetic"],
    keywords: [
      "design", "designer", "interior", "interiors", "architecture", "architect", "typography", "typeface", "font",
      "ui", "ux", "logo", "branding", "poster", "illustration", "furniture", "palette", "minimal", "figma",
      "layout", "graphic", "aesthetic", "home decor", "decor",
    ],
    domains: [
      "dribbble.com", "behance.net", "dezeen.com", "archdaily.com", "are.na", "awwwards.com", "designboom.com",
      "itsnicethat.com", "fontsinuse.com", "figma.com", "houzz.com", "architecturaldigest.com", "pinterest.com",
    ],
  },
  {
    names: ["science", "psychology", "physics", "space", "biology", "research", "brain", "nature"],
    keywords: [
      "science", "scientist", "scientists", "research", "study", "studies", "psychology", "psychologist", "brain",
      "neuroscience", "physics", "quantum", "space", "nasa", "astronomy", "planet", "galaxy", "biology", "evolution",
      "chemistry", "climate", "experiment", "cognitive", "behaviour", "behavior", "theory", "universe",
      "dream", "sleep", "memory", "mind", "animal", "species", "octopus", "dinosaur", "ocean", "genetics", "dna",
      "black hole", "physicist", "biologist",
    ],
    domains: [
      "nasa.gov", "nature.com", "scientificamerican.com", "quantamagazine.org", "newscientist.com",
      "psychologytoday.com", "sciencedaily.com", "science.org", "space.com", "phys.org", "nautil.us",
    ],
  },
  {
    names: ["travel", "trips", "places", "adventure", "explore", "wanderlust", "holidays", "destinations"],
    keywords: [
      "travel", "trip", "itinerary", "hotel", "hostel", "flight", "destination", "island", "beach", "hike",
      "hiking", "trek", "trekking", "road trip", "city guide", "visit", "tourist", "tourism", "backpacking",
      "mountains", "village", "lighthouse", "national park", "getaway", "weekend trip", "road trip", "vlog",
      // Popular destinations (add your own!)
      "japan", "tokyo", "kyoto", "bali", "thailand", "vietnam", "iceland", "paris", "italy", "europe", "switzerland",
      "goa", "kerala", "ladakh", "leh", "manali", "coorg", "ooty", "munnar", "rishikesh", "spiti", "sikkim",
      "meghalaya", "himalaya", "himalayas", "andaman", "hampi", "jaipur", "udaipur", "pondicherry",
    ],
    domains: [
      "lonelyplanet.com", "atlasobscura.com", "tripadvisor.com", "booking.com", "airbnb.com", "cntraveler.com",
      "travelandleisure.com", "nomadicmatt.com", "makemytrip.com", "holidify.com",
    ],
  },
  {
    names: ["long reads", "reading", "read later", "articles", "essays", "longform", "to read"],
    keywords: ["essay", "profile", "longform", "long read", "feature", "opinion"],
    // Only publications that are mostly long-form. Platforms like Medium or Substack
    // carry every topic, so their domain says nothing; the words decide instead.
    domains: ["newyorker.com", "theatlantic.com", "aeon.co", "longreads.com", "newyorkmag.com", "harpers.org"],
    contentTypes: ["article"],
  },
  {
    names: ["videos", "watch later", "watch", "youtube", "to watch"],
    keywords: ["video", "watch", "documentary", "episode"],
    domains: ["youtube.com", "youtu.be", "vimeo.com", "twitch.tv"],
    contentTypes: ["video"],
  },
  {
    names: ["music", "songs", "albums", "playlists", "listen"],
    keywords: ["music", "song", "album", "band", "playlist", "concert", "musician", "lyrics", "guitar", "piano"],
    domains: ["open.spotify.com", "spotify.com", "bandcamp.com", "soundcloud.com", "music.apple.com", "pitchfork.com"],
  },
  {
    names: ["films", "movies", "film", "cinema", "tv", "shows"],
    keywords: ["film", "movie", "cinema", "director", "trailer", "series", "season", "netflix", "review"],
    domains: ["letterboxd.com", "imdb.com", "rottentomatoes.com"],
  },
  {
    names: ["books", "reading list", "to read books"],
    keywords: ["book", "books", "novel", "author", "reading list", "fiction", "memoir"],
    domains: ["goodreads.com", "bookshop.org", "openlibrary.org"],
  },
  {
    names: ["health", "fitness", "workout", "wellness", "running", "gym", "exercise"],
    keywords: ["workout", "exercise", "fitness", "running", "gym", "yoga", "health", "sleep", "stretch", "strength", "nutrition"],
    domains: ["healthline.com", "runnersworld.com", "menshealth.com", "womenshealthmag.com"],
  },
  {
    names: ["money", "finance", "investing", "personal finance", "budget"],
    keywords: ["money", "finance", "invest", "investing", "stocks", "budget", "savings", "tax", "mutual fund", "crypto"],
    domains: ["investopedia.com", "moneycontrol.com", "zerodha.com", "economictimes.indiatimes.com"],
  },
  {
    names: ["career", "jobs", "work", "productivity", "internships"],
    keywords: ["career", "job", "jobs", "interview", "resume", "internship", "productivity", "hiring", "salary", "portfolio"],
    domains: ["linkedin.com", "glassdoor.com", "indeed.com", "wellfound.com"],
  },
  {
    names: ["learning", "courses", "study", "education", "learn"],
    keywords: ["course", "lecture", "learn", "lesson", "tutorial", "beginner", "guide", "notes"],
    domains: ["coursera.org", "edx.org", "khanacademy.org", "udemy.com", "nptel.ac.in", "ocw.mit.edu"],
  },
  {
    names: ["games", "gaming"],
    keywords: ["game", "games", "gaming", "playstation", "xbox", "nintendo", "steam", "indie game"],
    domains: ["store.steampowered.com", "itch.io", "ign.com", "polygon.com", "kotaku.com"],
  },
];
