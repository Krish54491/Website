import type { ProjectPage } from "../projectsConfig";

const handRecognizer: ProjectPage = {
  name: "Hand Recognizer",
  role: "Solo Developer",
  period: "April 2026 - November 2026",
  techStack: [
    "Python",
    "MediaPipe",
    "scikit-learn",
    "FastAPI",
    "faster-whisper",
    "Rust",
    "Dioxus",
    "SQLite",
    "Supabase",
  ],
  links: [
    {
      name: "Download for Windows",
      link: "https://github.com/Krish54491/Hand-Recognizer/releases/latest",
    },
    {
      name: "GitHub",
      link: "https://github.com/Krish54491/Hand-Recognizer",
    },
  ],
  summary: `Hand Recognizer is a Windows desktop app that lets you control your computer with hand gestures instead of touching your keyboard or mouse. It watches your hands through your webcam, recognizes the gesture you're making, and presses whatever key, shortcut or mouse click you set for it, in whatever program you have open. The reins on what gestures can be trained are up to you too, whether you stick with the original ones I've trained, community creations, or even make your own.

First, I needed a way to turn a hand into something a model could learn from. MediaPipe gives 21 points for each hand, but the raw points change depending on where your hand is and how close it is to the camera. To fix that I made every point relative to the wrist and then scaled them all to be between -1 and 1, so a fist in the corner of the screen looks the same as a fist right in front of the camera. Then I made a collector to record samples and trained a random forest on them, with one model for one hand and another for two hands.

At the start I was making all of the samples myself, which works, but the models only really knew my hands. So I switched to a much bigger dataset(HaGRID) and kept my own samples for the gestures it didn't have. Holding a two handed gesture while trying to click save is also pretty much impossible, so I added a voice command that uses Whisper on your own computer to save a sample when you say "save". The mic is only on while you're collecting samples.

Next was actually pressing the keys. If it fired on every frame it would spam your keyboard, so a gesture has to be at least 75% confident and held for 5 frames in a row before it counts, and you can choose if it taps the key once or holds it down until you change gestures. All of those numbers can be changed in the settings.

Finally, I had to make it something people could actually install. The frontend is a Rust app made with Dioxus that starts the Python backend by itself. Sharing your samples is off by default, and only sends hand points. Since anyone can upload, the database can't trust anyone, so it only lets you read or add samples(never edit or delete) and rejects anything that isn't shaped like a real hand. My own samples get an original tag for those who don't trust the public(fair enough).`,
  highlights: [
    "Built and shipped a Windows desktop app that turns hand gestures into keyboard and mouse input, using MediaPipe hand tracking and random forest models that users can retrain with their own gestures.",
    "Designed a shared gesture dataset on Supabase with opt-in uploads, Row Level Security and database constraints that reject bad data without needing accounts.",
    "Packaged a Rust(Dioxus) frontend and Python backend into a single installer that launches and connects both automatically.",
  ],
  architecture: [
    {
      label: "Desktop App",
      nodes: [
        {
          title: "Frontend",
          description: "Rust - Dioxus - Starts the backend on a free local port",
        },
      ],
    },
    {
      label: "Python Backend",
      nodes: [
        {
          title: "Local API",
          description: "FastAPI - JSON endpoints - Live video stream",
        },
      ],
    },
    {
      nodes: [
        {
          title: "Camera Worker",
          description: "OpenCV - MediaPipe - Hand points for every frame",
        },
        {
          title: "Voice Listener",
          description: "faster-whisper - Only on while collecting samples",
        },
      ],
    },
    {
      nodes: [
        {
          title: "Live Recognizer",
          description: "Picks the 1 or 2 hand model - Confidence and hold checks",
        },
        {
          title: "Sample Collector",
          description: "Saves the current hand points with a label",
        },
        {
          title: "Model Trainer",
          description: "scikit-learn - Random forest per hand count",
        },
      ],
    },
    {
      label: "Output and Storage",
      nodes: [
        {
          title: "Keyboard and Mouse",
          description: "pynput - Tap or hold",
        },
        {
          title: "Local Data",
          description: "SQLite samples - Trained models - config.json",
        },
        {
          title: "Shared Dataset",
          description: "Supabase - Row Level Security - Opt-in uploads",
        },
      ],
    },
  ],
};

export default handRecognizer;
