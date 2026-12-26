import type { ProjectPage } from "../projectsConfig";

const tango: ProjectPage = {
  name: "Tango",
  role: "Full Stack Developer",
  period: "November 2026",
  techStack: [
    "TypeScript",
    "React",
    "Tailwind CSS",
    "WXT",
    "Chrome Extension APIs",
    "Kotlin",
    "Jetpack Compose",
    "SpacetimeDB",
    "Node.js",
    "NVIDIA Nemotron",
  ],
  summary: `Tango is a multi-device app that protects you from scams and phishing while you browse and text. The Chrome extension checks the websites you visit, blocks the page if it's trying to scam you or steal your information, and silently gets rid of fake job, scholarship and apartment listings(you can always bring them back through the extension). The Android app alerts you when a text message is likely a phishing text, and the dashboard keeps track of every scam site you've run into.

One of our teammates got scammed out of a huge sum of money, which led him and his family to be in tough times for a while. This past plus some of the sponsors' stories led us to think about a way to protect users from the same experience. The theme of HackUTD: Zeroday was being against the hive, so every scam site you run into becomes a hornet for Tango to slay. The fewer people that have reported the site the rarer the hornet, and every kill has a real 1 in a million chance of being Mythic.

For this project we used a full stack approach across three frontends, so we first split the project into two parts, client and server side. The server side holds all the shared data and runs the scam investigations, and the client side is the Chrome extension, the dashboard website, and the Android app. We used SpacetimeDB as our database so every frontend could use the same backend, with tables acting as a queue for scans and a cache for reports. SpacetimeDB's reducers can't make outside web requests though, so we made a Node worker that polls the queue, claims scans, and does all the checking.

For each site the worker grabs the domain age, Google Safe Browsing, phishing blocklists, and a lookalike check all at once, then scores them with simple rules before any AI gets involved. Running AI on every website would be way too slow, so we used triage to decide which sites actually need it. Sites on blocklists or old sites with no red flags just get the rules, sites that are already clearly bad get Nemotron to write the report, and everything else gets the full investigation. For that we made Nemotron into an agent with 8 tools(web search, domain registration, DNS, certificate history, reading pages, etc.) that plans what to look up, runs its picks, then either calls more tools or gives the final report. We also made it so the AI can't lower the score of a site that's on a blocklist, and if Nemotron fails at any point the worker just falls back to the rules report.

On the client side the extension only sends facts about the page and never form values, cookies, or the page text. When a page gets a medium or high result we didn't want the user to be able to ignore it, so we block the whole page until they deal with our popup, then Tango rolls in and slices the hornet. For the Android app we didn't want to send anyone's texts to a server, so we used a notification listener and an offline detector that only flags a message if it finds at least two red flags.

Managing the 3 different frontends was difficult and very stressful because we were unsure if we could finish everything before the time limit. We also had many issues with the optimization of the website checking, we swapped from Claude to Nemotron due to speed differences, cost, and parallel agent processes. We learned a lot about web extensions, phishing sites, and Kotlin(which none of us had ever seen before), and most importantly how far you can go with a free plan in tech these days. The entirety of this project's testing cost me about 2 cents of credits, even with the multiple parallel agents.`,
  highlights: [
    "Built a scam detection platform at HackUTD with three frontends(Chrome extension, web dashboard and Android app) that all share one SpacetimeDB backend.",
    "Engineered an AI agent with 8 investigation tools that runs its checks in parallel, with rule-based triage so only suspicious sites use AI, keeping total testing costs to about 2 cents.",
    "Designed for privacy with on-device text message scanning, and a browser extension that never sends form values, cookies or page text.",
  ],
  links: [
    {
      name: "Devpost",
      link: "https://devpost.com/software/giggity-giggity",
    },
  ],
  architecture: [
    {
      label: "Clients",
      nodes: [
        {
          title: "Chrome Extension",
          description: "React - TypeScript - WXT",
        },
        {
          title: "Dashboard",
          description: "React - TypeScript - Tailwind CSS",
        },
        {
          title: "Android App",
          description: "Kotlin - Jetpack Compose - Material 3",
        },
      ],
    },
    {
      label: "Shared Backend",
      nodes: [
        {
          title: "SpacetimeDB",
          description: "Scan Queue - Report Cache - Reducers",
        },
      ],
    },
    {
      nodes: [
        {
          title: "Node Worker",
          description: "Rule Scoring - Triage - Agent",
        },
      ],
    },
    {
      label: "Evidence",
      nodes: [
        { title: "NVIDIA Nemotron", description: "Investigation and Reports" },
        {
          title: "Threat Checks",
          description: "Google Safe Browsing - Phishing Blocklists",
        },
        { title: "Web Search", description: "Tavily - Brave Search" },
      ],
    },
  ],
};

export default tango;
