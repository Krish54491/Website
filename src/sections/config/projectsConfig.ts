export type ProjectCard = {
  // what shows on the general project page
  name: string;
  summary: string; // short summary of project
  techStack: string[]; // 2 - 5 tools/languages used in the creation of this Ex. Typescript, React, Cloudflare pages, Tailwind, Postgresql
  image: string; // path to image
  path: string; // slug for the case study, the card links to /projects/<path> E.g "pianoWizards"
};

type ArchitectureNode = {
  title: string;
  description?: string;
};

export type ArchitectureStage = {
  label?: string;
  nodes: ArchitectureNode[];
};

export type ProjectLink = {
  // for any links related to project Ex. name:github link: github.com
  name: string;
  link: string;
};

export type ProjectPage = {
  // the actual detailed project info
  name: string;
  role: string; // what I did in it
  period: string; // from when I started to ended(can end at present)
  techStack: string[]; // More lengthy version of the one for just the card
  links?: ProjectLink[];
  summary: string; // multi line string detailing the project 2 - 3 paragraphs, separate paragraphs with a blank line
  highlights: string[]; // bullet points(resume style) of the most important/cool bits
  architecture?: ArchitectureStage[];
};

// To add a project:
// 1. add its card to PROJECT_CARDS
// 2. make ./projects/<path>.ts that default exports a ProjectPage
// 3. add the <path> line to PROJECT_PAGES
// Pages are lazy loaded so each case study is its own small chunk and only downloads when opened
import PianoWizardsImage from "../../assets/projects/Piano Wizards.webp";
import ChipmunkImage from "../../assets/projects/Chipmunk.webp";
import DailiesIRL from "../../assets/other/dailies-irl/Dailies IRL Logo.webp";
import MintForgeImage from "../../assets/projects/MintForge.webp";
import NabuImage from "../../assets/projects/Nabu.png";
import TangoImage from "../../assets/projects/Tango.png";
import HandRecognizerImage from "../../assets/projects/HandRecognizer.png";
export const PROJECT_CARDS: ProjectCard[] = [
  // order is from newest to oldest for now
  {
    name: "MintForge",
    summary:
      "Collect monster cards, merge them to make them stronger, and take a team of three into battle! An open world fantasy RPG currently in development.",
    techStack: ["Unity", "C#", "URP"],
    image: MintForgeImage,
    path: "mintForge",
  },
  {
    name: "Nabu",
    summary:
      "Speak it, sign it, write it! A language learning app from UTD's Artificial Intelligence Society that gives you a hand in learning.",
    techStack: ["Python", "FastAPI", "React", "TypeScript", "Docker"],
    image: NabuImage,
    path: "nabu",
  },
  {
    name: "Tango",
    summary:
      "Scam sites are hornets and Tango is here to slay them. A browser extension, dashboard and Android app that catch scams and phishing before they catch you!",
    techStack: ["TypeScript", "React", "Kotlin", "SpacetimeDB", "Nemotron"],
    image: TangoImage,
    path: "tango",
  },
  {
    name: "Hand Recognizer",
    summary:
      "Control your computer with just your hands! Set any gesture to any input, and even train your own!",
    techStack: ["Python", "MediaPipe", "Rust", "Dioxus", "Supabase"],
    image: HandRecognizerImage,
    path: "handRecognizer",
  },
  {
    name: "Dailies IRL",
    summary:
      "Ever wanted randomized quests in real life? This extension allows you to customize google tasks to give you scheduled random quests!",
    techStack: ["JavaScript", "Google Apps Script", "Google Cloud Console"],
    image: DailiesIRL,
    path: "dailies-irl",
  },
  {
    name: "Piano Wizards",
    summary:
      "Hacklahoma 2026 1st Place Winner - A piano learning game that challenges you to match your opponent's wavelength. Improve your skills through fierce competition and repetition!",
    techStack: ["React", "JavaScript", "Tailwind CSS"],
    image: PianoWizardsImage,
    path: "pianoWizards",
  },
  {
    name: "Chipmunk",
    summary:
      "Hacklahoma 2025 3rd Place Winner - An unobtrusive assistant to make presentations effortless for the user. Contactless slide navigation, live subtitles, and automatic recording.",
    techStack: ["JavaScript", "HTML", "CSS"],
    image: ChipmunkImage,
    path: "chipmunk",
  },
];

export const PROJECT_PAGES: Record<
  string,
  () => Promise<{ default: ProjectPage }>
> = {
  mintForge: () => import("./projects/mintForge"),
  nabu: () => import("./projects/nabu"),
  tango: () => import("./projects/tango"),
  handRecognizer: () => import("./projects/handRecognizer"),
  "dailies-irl": () => import("./projects/dailiesIRL"),
  pianoWizards: () => import("./projects/pianoWizards"),
  chipmunk: () => import("./projects/chipmunk"),
};
