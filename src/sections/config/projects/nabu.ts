import type { ProjectPage } from "../projectsConfig";

const nabu: ProjectPage = {
  name: "Nabu",
  role: "Mentor",
  period: "September 2026 - December 2026",
  techStack: [
    "Python",
    "FastAPI",
    "PyTorch",
    "MediaPipe",
    "faster-whisper",
    "PaddleOCR",
    "React",
    "TypeScript",
    "Tailwind CSS",
    "Capacitor",
    "Docker",
  ],
  links: [
    {
      name: "GitHub",
      link: "https://github.com/aisutd/nabu",
    },
  ],
  summary: `Most language apps are really good at teaching you to tap the right answer, but not so much at actually using the language. Nabu is a language learning app made in UTD's Artificial Intelligence Society(AIS) that has you speak it, sign it, and write it down, then uses AI to give you feedback on how you did.

I was a mentor for this one, so the credit for the models and most of the app goes to the team. My job was to help them get unstuck and take care of the parts that would've slowed them down. I added the art for Nabu(the logo, icon, and all of the pieces of the mascot) and made the animation for when you get an answer wrong, where Nabu smacks into your screen and cracks it. Near the end I also put the whole project in Docker so that anyone could run it without spending a day on setup.

The app is split into three main parts. For speaking, Whisper transcribes what you said while MediaPipe tracks your lips, then your mouth movement gets lined up with a reference video using dynamic time warping, so it doesn't matter if you talk faster or slower than the example. For signing, MediaPipe tracks your hands and a model trained on ASL Citizen recognizes 25 words, along with fingerspelling. Finally, for handwriting PaddleOCR reads what you wrote and a separate check looks at the shape of your writing for mistakes.

The hardest part on my end was Docker. Everything worked fine on Windows, but on Linux MediaPipe needs graphics libraries that the small Python image doesn't come with, so both the signing and the mouth tracking would fail. A container also can't just open your webcam, so the browser has to send the camera frames instead.`,
  highlights: [
    "Mentored a student team in UTD's Artificial Intelligence Society building an app that teaches speaking, American Sign Language and handwriting.",
    "Containerized the React frontend and the Python machine learning backend with Docker, fixing the Linux dependencies that broke hand and mouth tracking.",
    "Added the logo and mascot art, and built an animated wrong answer effect using React and CSS.",
  ],
  architecture: [
    {
      label: "Inputs",
      nodes: [
        { title: "Camera" },
        { title: "Microphone" },
        { title: "Handwriting" },
      ],
    },
    {
      nodes: [
        {
          title: "Frontend",
          description: "React - TypeScript - Tailwind CSS - Capacitor",
        },
      ],
    },
    {
      nodes: [{ title: "Backend", description: "FastAPI - Docker" }],
    },
    {
      label: "Models",
      nodes: [
        {
          title: "Pronunciation",
          description: "faster-whisper - MediaPipe - PyTorch",
        },
        { title: "Sign Language", description: "MediaPipe - ASL Citizen" },
        { title: "Handwriting Check", description: "PaddleOCR" },
      ],
    },
  ],
};

export default nabu;
