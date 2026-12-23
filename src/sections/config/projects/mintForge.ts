import type { ProjectPage } from "../projectsConfig";

const mintForge: ProjectPage = {
  name: "MintForge",
  role: "Game Developer",
  period: "November 2026 - Present",
  techStack: ["Unity", "C#", "URP", "NUnit", "Unity Version Control"],
  summary: `MintForge is an open world fantasy RPG where you explore the kingdom of Forgevale, take on quests, fight monsters, and collect monster cards that you can duel other characters with in teams of three. There's also a separate multiplayer mode with 6v6 team battles. Every card has a rarity that never changes, but you can still level it up and merge copies of the same card to earn stars, so with enough work your favorite common card can keep up with the rarer ones. It's still being made by a small team of us, so expect some of this to change!

My biggest part so far is the 3v3 card battle system. You and your opponent pick moves without seeing what the other picked, then the whole round plays out in turn order. Each card has its own trait and skills, with rare cards and above getting an ultimate, and any card can use Protect to block all the damage for a round. The hard part wasn't any single move, it was all of them together. What happens if both teams die at the same time? Does a trait go off if the hit was blocked? What if the card dies and then comes back? We had to settle every one of those in our design docs before I could code them.

To keep it from turning into a mess, I made the battle engine completely separate from the visuals. It works out the whole round in memory and gives back a list of what happened, then the game just plays that list back as animations. That also meant I could test the rules without opening a battle, and since the random rolls can be swapped out for a set list, a test can check the exact damage every time.

It also let me run thousands of battles in a row to see how balanced the cards are. I ran 1,000 battles for each matchup, and it showed us things that would've taken forever to find by hand, like a dragon whose ultimate was ending fights in about two rounds, or skeletons that kept reviving and made theirs drag on for almost twenty.

After that I made a card viewer where you can spin the 3D model around and see its stats and moves, and moved on to making the world look nicer. Far away trees used to turn into plain cones, so I replaced them with flat images of the real tree that fade in as you get further away, and then reworked the shadows and lighting to match.`,
  highlights: [
    "Developed a 3v3 turn-based card battle system in Unity and C#, with hidden move selection, traits, status effects and ultimates.",
    "Separated the battle engine from the visuals so rules can be verified by 90+ automated tests with fully controlled randomness.",
    "Built a battle simulator that plays 1,000 seeded battles per matchup to find balance problems before players do.",
    "Improved the game's environment with distant tree impostors, smoother level of detail transitions and reworked lighting.",
  ],
  architecture: [
    {
      label: "What Runs It",
      nodes: [
        {
          title: "Balance Tools",
          description: "Battle Simulator - NUnit Tests",
        },
        {
          title: "Story Mode",
          description: "Open World - Quests - NPCs - Card Duels",
        },
        {
          title: "Multiplayer Client",
          description: "Movement Prediction - Interpolation - HUD",
        },
      ],
    },
    {
      label: "Rules",
      nodes: [
        {
          title: "Card Battle Engine",
          description: "Plain C# - Turns each round into a list of events",
        },
        {
          title: "Match Server",
          description: "Unity Transport - 30 ticks a second - Bots",
        },
      ],
    },
    {
      label: "Data",
      nodes: [
        {
          title: "Card Catalog",
          description: "Stats - Traits - Abilities - Battle Balance",
        },
        {
          title: "Multiplayer Data",
          description: "Maps - Loadouts - Its own balance",
        },
        {
          title: "Player Saves",
          description: "Card Collection - Multiplayer Profile",
        },
      ],
    },
  ],
};

export default mintForge;
