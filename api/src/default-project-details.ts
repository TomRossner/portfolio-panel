import type { ProjectDetails } from './store.js';

/**
 * The rich project-page content the Next.js portfolio shipped with (portfolio-v2 src/data/projects.ts),
 * keyed by project slug. Copied once into projects stored before these fields existed; see ContentStore.init().
 * Cover/video paths starting with /projects/ are served by the portfolio site itself.
 */
export const DEFAULT_PROJECT_DETAILS: Record<string, ProjectDetails> = {
  "strimz": {
    "overview": "Strimz lets you open a .torrent file, paste a magnet link or pick a movie from the built-in library, and playback starts as soon as enough of it has arrived. It registers itself as a .torrent handler, so double-clicking a torrent opens it straight in the player.\n\nUnder the hood an Electron shell launches a local Node.js + WebTorrent backend that streams pieces to a React player over a token-protected local API. FFmpeg converts audio codecs the player can't decode, and transcodes 4K/HDR movies on the fly for Chromecast, using the GPU encoder when one is available.",
    "platform": "Windows",
    "type": "Desktop app",
    "highlights": [
      "Instant playback from torrents & magnet links",
      "Cast to Chromecast with on-the-fly transcoding",
      "Auto-synced subtitles in any language"
    ],
    "features": [
      {
        "title": "Browse & discover",
        "items": [
          "Movie library with search, genre/quality/rating/year filters and sorting",
          "Home rails: In theatres, Trending, Because you watched…, Continue watching",
          "Movie pages with trailer, cast, quality tags and torrent health",
          "Favorites, watch list, custom lists and watch history"
        ]
      },
      {
        "title": "Streaming & casting",
        "items": [
          "Stream from the library, a .torrent file or a magnet link",
          "Resume where you left off, play-next overlay and keyboard shortcuts",
          "Chromecast discovery and full remote control from the app",
          "4K → 1080p and DTS/TrueHD → AC3 conversion so any TV can play it"
        ]
      },
      {
        "title": "Subtitles",
        "items": [
          "Automatic OpenSubtitles search, best matches first",
          "Audio-based auto-sync with frame-rate correction and manual delay",
          "Correct right-to-left rendering for Hebrew and Arabic"
        ]
      },
      {
        "title": "Downloads & app",
        "items": [
          "Downloads manager with pause, queue, resume after restart and disk-space checks",
          "Popcorn Catch: a mini-game to play while a movie loads",
          "Auto-updates from GitHub releases with an in-app changelog, system tray"
        ]
      }
    ],
    "cover": "/projects/strimz/cover.jpg",
    "video": ""
  },
  "ktivapp": {
    "overview": "Typing Arabic on a Hebrew keyboard is slow. KtivApp lets you write Arabic phonetically with Hebrew letters and transcribes it into Arabic script in real time, including letters that don't exist in Hebrew (e.g. ⁧ח'⁩ → ⁧خ⁩, ⁧ע'⁩ → ⁧غ⁩) and vowel marks via Alt shortcuts.\n\nThe transcription engine matches two-character combinations before single letters, flags characters it doesn't recognise, and reads from a dictionary you can extend or override. Your settings and custom entries are saved locally, and the app updates itself from GitHub releases.",
    "platform": "Windows · macOS · Linux",
    "type": "Desktop app",
    "highlights": [
      "Real-time transcription as you type",
      "Editable dictionary with custom overrides",
      "Arabic fonts, font size and dark mode"
    ],
    "features": [
      {
        "title": "Transcription",
        "items": [
          "Live auto-transcribe, or transcribe on demand",
          "Multi-character mappings (e.g. ⁧ת'⁩ → ⁧ث⁩) and vowel marks with Alt shortcuts",
          "Warns about characters that have no mapping",
          "One-click copy of the Arabic output"
        ]
      },
      {
        "title": "Dictionary",
        "items": [
          "Built-in reference of every letter and vowel mapping",
          "Add, edit and delete custom entries that override the defaults",
          "Custom dictionary persisted between sessions"
        ]
      },
      {
        "title": "Personalisation",
        "items": [
          "Arabic fonts: Calibri, Times New Roman, Gulzar, IBM Plex Sans Arabic",
          "Adjustable default font size",
          "Light and dark themes, responsive right-to-left layout"
        ]
      }
    ],
    "cover": "/projects/ktivapp/cover.jpg",
    "video": "/projects/ktivapp/demo.mp4"
  },
  "wordle": {
    "overview": "Each guess is scored with a two-pass algorithm: exact matches are marked green first, then misplaced letters are marked yellow from the letters that remain, so repeated letters are always scored correctly.\n\nGuesses are validated against a word list, invalid or short words shake the row, and the on-screen keyboard mirrors every hint so you can play with a mouse, touch or a physical keyboard.",
    "platform": "Browser",
    "type": "Web app",
    "highlights": [
      "Accurate scoring for repeated letters",
      "Physical & on-screen keyboard support",
      "Animations, sounds and end-of-game modal"
    ],
    "features": [
      {
        "title": "Gameplay",
        "items": [
          "Random secret word every game, 6 attempts",
          "Green / yellow / gray hints with flip animations",
          "Word-list validation with shake feedback"
        ]
      },
      {
        "title": "Experience",
        "items": [
          "On-screen keyboard that reflects every hint",
          "Keyboard input: letters, Enter and Backspace",
          "Sound effects and a win / game-over modal with replay"
        ]
      }
    ],
    "cover": "/projects/wordle/cover.jpg",
    "video": "/projects/wordle/demo.mp4"
  },
  "duffle": {
    "overview": "Duffle keeps a group trip in one place. Create a trip with dates and a home currency, invite the people who are going by email or with a join link, and everyone sees the same plan: destinations, flights, stays, the day-by-day schedule, the weather, documents, packing and who owes what.\n\nFlights are filled in from a flight number and date, split into legs when a flight stops on the way, and rechecked against the airline's schedule so everyone on board is notified when times or terminals change. Optional AI features read passports and insurance policies from an upload and suggest what to pack from your closet, the forecast and the day's plans.",
    "platform": "Browser",
    "type": "Web app",
    "highlights": [
      "Shared trips with invites, schedule and map",
      "Split expenses, budgets and settle-up",
      "Flight lookup with schedule-change alerts"
    ],
    "features": [
      {
        "title": "Plan together",
        "items": [
          "Invite travelers by email or share a join link, with in-app notifications when a trip changes",
          "Destinations with Google Maps place search, shown on a trip map",
          "Schedule as a timeline or calendar board, with all-day and repeating plans",
          "Stays with check-in times, addresses and booking details"
        ]
      },
      {
        "title": "Flights & weather",
        "items": [
          "Airport and airline autocomplete, and flight lookup by number and date",
          "Multi-leg flights with stops and layovers shown in the schedule",
          "Automatic schedule-change checks that notify everyone on the flight",
          "Daily forecast per destination, or typical weather for dates further out"
        ]
      },
      {
        "title": "Money",
        "items": [
          "Shared expenses in any currency, converted to the trip currency",
          "Split equally, by exact amounts or by percent",
          "Settle-up with the fewest payments, and recorded settlements",
          "Budget sheets for flights, lodging and cars, with Excel import"
        ]
      },
      {
        "title": "Documents & packing",
        "items": [
          "Passports and personal documents on your account, attached to trips as needed",
          "Insurance policies and trip files shared with the group, read from uploads by AI",
          "A closet of clothes with packing suggestions from the forecast and your plans",
          "Bags and a shared group list to check items off"
        ]
      }
    ],
    "cover": "/projects/duffle/cover.jpg",
    "video": "/projects/duffle/demo.mp4"
  }
};
