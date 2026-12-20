import type { Card } from "./types";

export const tools: Card[] = [
  {
    id: "countdown",
    name: "Countdown Timer",
    description: "A simple countdown timer for your needs.",
    path: "/countdown",
    darkThumbnail: () => import("../../assets/tools/thumbnails/Countdown.png"),
    mobile: true,
  },
  {
    id: "todo",
    name: "To-Do List",
    description: "A simple to-do list for your needs.",
    path: "/todo",
    darkThumbnail: () => import("../../assets/tools/thumbnails/ToDoList.png"),
    mobile: true,
  },
  {
    id: "videotranslator",
    name: "Video Translator",
    description: "Translate videos with ease.",
    path: "/videotranslator",
    darkThumbnail: () =>
      import("../../assets/tools/thumbnails/VideoTranslator.png"),
    mobile: true,
  },
  {
    id: "videorater",
    name: "Video Rater",
    description: "Rate and review videos with ease.",
    path: "/videorater",
    darkThumbnail: () =>
      import("../../assets/tools/thumbnails/VideoRater.webp"),
    mobile: true,
  },
  {
    id: "baseconverter",
    name: "Base Converter",
    description:
      "Convert between different numberical bases(e.g binary, decimal, hexadecimal).",
    path: "/baseconverter",
    darkThumbnail: () =>
      import("../../assets/tools/thumbnails/BaseConverter.png"),
    mobile: true,
  },
  {
    id: "dailies-irl",
    name: "Dailies IRL",
    description:
      "Allows you to customize google tasks to give you scheduled random quests!",
    path: "/dailies-irl",
    lightThumbnail: () =>
      import("../../assets/other/dailies-irl/Dailies IRL Logo.webp"),
    mobile: true,
  },
];
