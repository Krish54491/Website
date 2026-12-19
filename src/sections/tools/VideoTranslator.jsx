/* oxlint-disable no-await-in-loop -- retries and status checks have to happen one after another */
import { useEffect, useRef, useState } from "react";
import axios from "axios";
import InfoPanel from "../../components/ui/InfoPanel.tsx";

const API =
  import.meta.env.VITE_VIDEO_TRANSLATOR_API ??
  "https://video-language-changer-production.up.railway.app";
const PARALLEL_CHUNKS = 3;
const LANGUAGES = [
  "Albanian",
  "Basque",
  "Cantonese",
  "Catalan",
  "Chinese (Mandarin/Taiwan)",
  "Chinese (Simplified)",
  "Croatian",
  "Czech",
  "Danish",
  "Dutch",
  "English",
  "Estonian",
  "Filipino",
  "Finnish",
  "French",
  "Galician",
  "German",
  "Greek",
  "Gujarati",
  "Hausa",
  "Hebrew",
  "Hindi",
  "Hungarian",
  "Icelandic",
  "Indonesian",
  "Italian",
  "Japanese",
  "Javanese",
  "Kannada",
  "Khmer",
  "Korean",
  "Latin",
  "Latvian",
  "Lithuanian",
  "Malay",
  "Malayalam",
  "Marathi",
  "Myanmar (Burmese)",
  "Nepali",
  "Norwegian",
  "Polish",
  "Portuguese (Brazil)",
  "Portuguese (Portugal)",
  "Punjabi (Gurmukhi)",
  "Romanian",
  "Russian",
  "Serbian",
  "Sinhala",
  "Slovak",
  "Spanish",
  "Sundanese",
  "Swahili",
  "Swedish",
  "Tamil",
  "Telugu",
  "Thai",
  "Turkish",
  "Ukrainian",
  "Urdu",
  "Vietnamese",
  "Welsh",
];

const buttonClass =
  "cursor-pointer rounded-md bg-primary px-4 py-2 font-semibold text-primary-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60";
const quietButtonClass =
  "cursor-pointer rounded-md border border-border px-4 py-2 transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const inputClass =
  "w-full min-w-0 rounded-md border border-border bg-background px-3 py-2 text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Retries when the server can't be reached, so a short network drop doesn't lose the video
async function call(config, tries = 6) {
  for (let attempt = 1; ; attempt++) {
    try {
      return (await axios({ baseURL: API, ...config })).data;
    } catch (err) {
      if (axios.isCancel(err)) throw err;
      const reply = err.response?.data;
      const canRetry = !reply?.code || reply.code === "chunk_incomplete";
      if (!canRetry || attempt >= tries) {
        throw new Error(
          reply?.error ??
            "The server can't be reached right now. Please try again in a minute.",
          { cause: err },
        );
      }
      await wait(Math.min(1000 * 2 ** attempt, 15000));
    }
  }
}

// Sends the file in pieces so a dropped connection only costs one piece, not the whole video
async function uploadVideo(file, language, signal, onProgress) {
  const { upload_id, chunk_size, chunks } = await call({
    method: "post",
    url: "/api/uploads",
    data: { filename: file.name, size: file.size },
    signal,
  });
  const sent = new Array(chunks).fill(0);
  let next = 0;

  async function sendChunks() {
    while (next < chunks) {
      const index = next++;
      const start = index * chunk_size;
      await call({
        method: "put",
        url: `/api/uploads/${upload_id}/${index}`,
        data: file.slice(start, start + chunk_size),
        headers: { "Content-Type": "application/octet-stream" },
        signal,
        onUploadProgress: ({ loaded }) => {
          sent[index] = loaded;
          const total = sent.reduce((sum, bytes) => sum + bytes, 0);
          onProgress(Math.min(Math.round((total / file.size) * 100), 100));
        },
      });
    }
  }

  try {
    await Promise.all(Array.from({ length: PARALLEL_CHUNKS }, sendChunks));
    return await call({
      method: "post",
      url: `/api/uploads/${upload_id}/complete`,
      data: { language },
      signal,
    });
  } catch (err) {
    // frees the space (and the user's spot) right away instead of after 30 minutes
    axios.delete(`${API}/api/uploads/${upload_id}`).catch(() => {});
    throw err;
  }
}

function formatWait(seconds) {
  if (seconds < 60) return `about ${Math.max(Math.round(seconds), 1)} seconds`;
  const minutes = Math.round(seconds / 60);
  return `about ${minutes} minute${minutes === 1 ? "" : "s"}`;
}

function EmailForm({ jobId }) {
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSending(true);
    setError(null);
    try {
      // once it's saved the next status check swaps this form for a confirmation
      await call({
        method: "post",
        url: `/api/jobs/${jobId}/email`,
        data: { email: email.trim() },
      });
    } catch (err) {
      setError(err.message);
      setSending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mt-4">
      <label htmlFor="translation-email" className="mb-2 block">
        This one will take a while. Want the files emailed to you? You can close
        this page after.
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="translation-email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
        />
        <button
          type="submit"
          disabled={sending}
          className={`shrink-0 ${buttonClass}`}
        >
          {sending ? "Saving..." : "Email me"}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}

function ProgressBar({ percent }) {
  return (
    <div
      role="progressbar"
      aria-label="Upload progress"
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
    >
      <div
        className="h-full bg-primary transition-[width] duration-200 motion-reduce:transition-none"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

function Transcript({ title, text, href }) {
  return (
    <details className="py-4 last:pb-0">
      <summary className="cursor-pointer rounded-sm font-semibold transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
        {title}
      </summary>
      <p
        dir="auto"
        className="mt-3 max-h-72 overflow-y-auto wrap-break-word whitespace-pre-line text-muted-foreground"
      >
        {text}
      </p>
      <a
        href={href}
        download
        className={`mt-3 inline-block ${quietButtonClass}`}
      >
        Download
      </a>
    </details>
  );
}

function Translation({ result, jobId }) {
  const files = `${API}/api/files/${jobId}`;
  return (
    <InfoPanel title={`Your video in ${result.language}`}>
      {result.has_video ? (
        // the voice is already in the language they picked, and the words are written out below
        <video
          src={`${files}/video`}
          controls
          playsInline
          preload="metadata"
          aria-label={`Your video in ${result.language}`}
          className="mx-auto max-h-[70dvh] max-w-full rounded-md"
        />
      ) : (
        <>
          <p className="mb-4">
            YouTube didn&apos;t let the server download this video, so
            here&apos;s the translated audio on its own.
          </p>
          <audio
            src={`${files}/audio`}
            controls
            preload="metadata"
            aria-label={`Your audio in ${result.language}`}
            className="w-full"
          />
        </>
      )}
      <div className="mt-5 flex flex-col justify-center gap-2 text-center sm:flex-row">
        {result.has_video && (
          <a
            href={`${files}/video?download=1`}
            download
            className={buttonClass}
          >
            Download Video
          </a>
        )}
        <a
          href={`${files}/audio?download=1`}
          download
          className={result.has_video ? quietButtonClass : buttonClass}
        >
          Download Audio
        </a>
      </div>
      <div className="mt-5 divide-y divide-border border-t border-border">
        <Transcript
          title="Translated transcript"
          text={result.translated}
          href={`${files}/translated`}
        />
        <Transcript
          title="Original transcript"
          text={result.transcript}
          href={`${files}/transcript`}
        />
      </div>
    </InfoPanel>
  );
}

export function VideoTranslator() {
  const [source, setSource] = useState("file"); // "file" or "youtube"
  const [file, setFile] = useState(null);
  const [link, setLink] = useState("");
  const [language, setLanguage] = useState("");
  const [phase, setPhase] = useState("idle"); // idle, connecting, uploading, checking, translating
  const [percent, setPercent] = useState(0);
  const [job, setJob] = useState(null); // latest reply from /api/status
  const [emailOffered, setEmailOffered] = useState(false); // stays true until the next video
  const [error, setError] = useState(null);
  const controller = useRef(null);
  const busy = phase !== "idle";

  // stop uploading and checking when leaving the page
  useEffect(() => () => controller.current?.abort(), []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (source === "file" && !file) {
      setError("Please choose a video file.");
      return;
    }
    controller.current = new AbortController();
    const { signal } = controller.current;
    setError(null);
    setJob(null);
    setEmailOffered(false);
    setPercent(0);

    // the server stops offering once the wait gets short, but the box shouldn't vanish while someone is typing
    const showStatus = (status) => {
      setJob(status);
      if (status.offer_email) setEmailOffered(true);
    };

    try {
      setPhase("connecting");
      await call({ url: "/api/status", signal });

      let current;
      if (source === "file") {
        setPhase("uploading");
        current = await uploadVideo(file, language, signal, (done) => {
          setPercent(done);
          if (done === 100) setPhase("checking");
        });
      } else {
        setPhase("checking");
        current = await call({
          method: "post",
          url: "/api/translate-youtube",
          data: { url: link.trim(), language },
          signal,
        });
      }

      setPhase("translating");
      showStatus(current);
      while (current.status === "queued" || current.status === "processing") {
        await wait(1000);
        current = await call({ url: `/api/status/${current.job_id}`, signal });
        showStatus(current);
      }
      if (current.status === "error") throw new Error(current.error);
    } catch (err) {
      if (signal.aborted) return;
      console.error(err);
      setError(err.message);
      setJob(null);
    }
    setPhase("idle");
  };

  const handleCancel = () => {
    controller.current?.abort();
    setPhase("idle");
  };

  const messages = {
    connecting: "Connecting to the server...",
    uploading: `Uploading... ${percent}%`,
    checking: "Checking your video...",
    translating: job?.queue_position
      ? `You're number ${job.queue_position} in line`
      : `${job?.stage ?? "Starting"}...`,
  };

  return (
    <div className="section-page mx-auto w-full max-w-2xl px-4 py-6 sm:px-6 sm:py-10">
      <h1 className="text-center text-2xl font-bold sm:text-3xl">
        AI Video Translator
      </h1>
      <p className="mt-3 mb-6 text-center text-muted-foreground">
        Get your video back with a new voice in another language. Works with
        videos up to 2 hours long and 10 GB.
      </p>

      <InfoPanel>
        <form onSubmit={handleSubmit}>
          <fieldset disabled={busy} className="min-w-0">
            <legend className="sr-only">Where is your video?</legend>
            <div className="mb-4 grid grid-cols-2 gap-2">
              {[
                { value: "file", label: "Upload a file" },
                { value: "youtube", label: "YouTube link" },
              ].map(({ value, label }) => (
                <label
                  key={value}
                  className="cursor-pointer rounded-md border border-border px-3 py-2 text-center transition-colors has-checked:border-primary has-checked:bg-secondary has-checked:font-semibold has-checked:text-secondary-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
                >
                  <input
                    type="radio"
                    name="source"
                    value={value}
                    checked={source === value}
                    onChange={() => {
                      setSource(value);
                      setFile(null); // the file box is emptied when it's swapped out
                      setError(null);
                    }}
                    className="sr-only"
                  />
                  {label}
                </label>
              ))}
            </div>

            {source === "file" ? (
              <label className="block">
                <span className="mb-2 block">Video file</span>
                <input
                  key="file"
                  type="file"
                  accept=".mp4,.mov,.mkv,.avi,.webm"
                  onChange={(e) => setFile(e.target.files[0] ?? null)}
                  className="w-full min-w-0 file:mr-3 file:cursor-pointer file:rounded-md file:border file:border-border file:bg-secondary file:px-3 file:py-1 file:text-secondary-foreground file:transition-colors hover:file:bg-accent hover:file:text-accent-foreground"
                />
              </label>
            ) : (
              <label className="block">
                <span className="mb-2 block">Link to a public video</span>
                <input
                  key="youtube"
                  type="text"
                  inputMode="url"
                  required
                  placeholder="https://www.youtube.com/watch?v=..."
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  className={inputClass}
                />
              </label>
            )}

            <label className="mt-4 block">
              <span className="mb-2 block">Translate to</span>
              <select
                required
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className={`cursor-pointer ${inputClass}`}
              >
                <option value="" disabled>
                  Choose a language
                </option>
                {LANGUAGES.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          </fieldset>

          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button type="submit" disabled={busy} className={buttonClass}>
              {busy ? "Working..." : "Translate my video"}
            </button>
            {(phase === "connecting" || phase === "uploading") && (
              <button
                type="button"
                onClick={handleCancel}
                className={quietButtonClass}
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        {busy && (
          <div className="mt-5 border-t border-border pt-5">
            <p role="status" className="font-semibold">
              {messages[phase]}
            </p>
            {phase === "uploading" && <ProgressBar percent={percent} />}
            {phase === "translating" && job?.estimated_seconds && (
              <p className="mt-1 text-sm text-muted-foreground">
                Ready in {formatWait(job.estimated_seconds)}
              </p>
            )}
            {phase === "translating" && emailOffered && !job?.email_set && (
              <EmailForm jobId={job.job_id} />
            )}
            {phase === "translating" && job?.email_set && (
              <p className="mt-4">
                We&apos;ll email you the files, so you can close this page.
              </p>
            )}
          </div>
        )}
        {error && (
          <p role="alert" className="mt-5 text-center text-destructive">
            {error}
          </p>
        )}
      </InfoPanel>

      {!busy && job?.result && (
        <div className="mt-6">
          <Translation result={job.result} jobId={job.job_id} />
        </div>
      )}

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Your original is deleted once it&apos;s translated, and the new files
        are deleted after an hour, or a day if you had them emailed. What&apos;s
        said in the video is sent to free AI services, which may use it for
        training, so don&apos;t upload anything private.
      </p>
    </div>
  );
}
// scrapped due to memory issues on server side
// import React, { useState } from "react";
// import axios from "axios";

// export function VideoRater() {
//   const [file, setFile] = useState(null);
//   const [loading, setLoading] = useState(false);
//   const [result, setResult] = useState(null);
//   const [error, setError] = useState(null);
//   const [transcriptUrl, setTranscriptUrl] = useState(null);

//   const handleSubmit = async (e) => {
//     e.preventDefault();
//     if (!file) {
//       setError("Please choose a video file.");
//       return;
//     }

//     setError(null);
//     setLoading(true);
//     setResult(null);
//     setTranscriptUrl(null);

//     const formData = new FormData();
//     formData.append("video", file);

//     try {
//       const response = await axios.post(
//         "https://video-rating-ai.onrender.com/api/rate",
//         formData,
//         {
//           headers: { "Content-Type": "multipart/form-data" },
//         }
//       );

//       setResult(response.data.result);
//       setTranscriptUrl("https://video-rating-ai.onrender.com/api_transcript");
//     } catch (err) {
//       console.error(err);
//       setError("An error occurred while processing the video. Please try again.");
//     } finally {
//       setLoading(false);
//     }
//   };

//   return (
//     <div style={{ maxWidth: 500, margin: "auto", padding: 20 }}>
//       <h1 className="flex flex-col items-center justify-normal mt-2">AI Video Rater</h1>
//       <h3  className="mb-4">
//         If the script score is -1, it means the AI errored out and could not give a rating. This tool only works for English videos shorter than 30 minutes. Sometimes due to issues with server it may take a while to respond.
//       </h3>
//       <form onSubmit={handleSubmit}>
//         <div className="flex flex-row mb-4">
//           <label>
//             Video file:
//             <input
//               type="file"
//               accept="video/*"
//               onChange={(e) => setFile(e.target.files[0])}
//               className="ml-1"
//             />
//           </label>
//         </div>
//         <div className="flex flex-row items-center justify-center">
//             <button type="submit" disabled={loading}  className="bg-primary text-primary-foreground p-2 my-1 rounded-md hover:text-accent-foreground hover:bg-accent">
//               {loading ? "Uploading..." : "Submit"}
//             </button>
//         </div>
//       </form>

//       {error && <p className="text-destructive">{error}</p>}

//       {result && (
//         <div className="flex flex-row items-center justify-center">
//           <div
//             dangerouslySetInnerHTML={{ __html: result }}
//             className="flex flex-col my-2"
//             />
//           {transcriptUrl && (
//             <a href={transcriptUrl} download
//             className="bg-primary text-primary-foreground p-2 my-1 rounded-md hover:text-accent-foreground hover:bg-accent"
//             >
//               Download Transcript
//             </a>
//           )}
//         </div>
//       )}
//     </div>
//   );
// }
