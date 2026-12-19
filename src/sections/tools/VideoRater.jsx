/* oxlint-disable no-await-in-loop -- retries and status checks have to happen one after another */
import { useEffect, useRef, useState } from "react";
import axios from "axios";
import InfoPanel from "../../components/ui/InfoPanel.tsx";

const API =
  import.meta.env.VITE_VIDEO_RATER_API ??
  "https://video-rating-ai-production.up.railway.app";
const PARALLEL_CHUNKS = 3;
const PARTS = [
  { key: "visual", label: "Visual" },
  { key: "audio", label: "Audio" },
  { key: "script", label: "Script" },
];

const buttonClass =
  "cursor-pointer rounded-md bg-primary px-4 py-2 font-semibold text-primary-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60";
const inputClass =
  "w-full min-w-0 rounded-md border border-border bg-background px-3 py-2 text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Retries when the server can't be reached, it's asleep most of the time so the first request can fail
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
async function uploadVideo(file, signal, onProgress) {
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
      <label htmlFor="review-email" className="mb-2 block">
        This one will take a while. Want the review emailed to you? You can
        close this page after.
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="review-email"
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

function Review({ review, jobId, hasTranscript }) {
  return (
    <InfoPanel title="Your review">
      <p className="text-4xl font-bold sm:text-5xl">
        {review.final_score === null ? (
          "Not rated"
        ) : (
          <>
            {review.final_score.toFixed(1)}
            <span className="text-xl text-muted-foreground"> / 10</span>
          </>
        )}
      </p>
      {review.comment && (
        <p className="mt-4 wrap-break-word">{review.comment}</p>
      )}
      <ul className="mt-5 divide-y divide-border">
        {PARTS.map(({ key, label }) => {
          const part = review.parts[key];
          return (
            <li key={key} className="py-4 last:pb-0">
              <div className="flex items-baseline justify-between gap-4">
                <h4 className="font-semibold">{label}</h4>
                <span className="text-right font-semibold">
                  {part.score === null
                    ? "Not rated"
                    : `${part.score.toFixed(1)} / 10`}
                </span>
              </div>
              {part.score === null && part.reason && (
                <p className="mt-1 text-sm text-muted-foreground">
                  {part.reason}
                </p>
              )}
              {part.issues.length > 0 && (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                  {part.issues.map((issue) => (
                    <li key={issue} className="wrap-break-word">
                      {issue}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      {hasTranscript && (
        <a
          href={`${API}/api/transcript/${jobId}`}
          download
          className={`mt-5 inline-block ${buttonClass}`}
        >
          Download Transcript
        </a>
      )}
    </InfoPanel>
  );
}

export function VideoRater() {
  const [source, setSource] = useState("file"); // "file" or "youtube"
  const [file, setFile] = useState(null);
  const [link, setLink] = useState("");
  const [phase, setPhase] = useState("idle"); // idle, waking, uploading, checking, rating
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
      setPhase("waking");
      await call({ url: "/api/status", signal });

      let current;
      if (source === "file") {
        setPhase("uploading");
        current = await uploadVideo(file, signal, (done) => {
          setPercent(done);
          if (done === 100) setPhase("checking");
        });
      } else {
        setPhase("checking");
        current = await call({
          method: "post",
          url: "/api/rate-youtube",
          data: { url: link.trim() },
          signal,
        });
      }

      setPhase("rating");
      showStatus(current);
      while (current.status === "queued" || current.status === "processing") {
        await wait(1500);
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
    waking: "Waking up the server...",
    uploading: `Uploading... ${percent}%`,
    checking: "Checking your video...",
    rating: job?.queue_position
      ? `You're number ${job.queue_position} in line`
      : `${job?.stage ?? "Starting"}...`,
  };

  return (
    <div className="section-page mx-auto w-full max-w-2xl px-4 py-6 sm:px-6 sm:py-10">
      <h1 className="text-center text-2xl font-bold sm:text-3xl">
        AI Video Rater
      </h1>
      <p className="mt-3 mb-6 text-center text-muted-foreground">
        Get a score for your video&apos;s visuals, audio and script. Works with
        English videos up to 2 hours long and 10 GB.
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
          </fieldset>

          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button type="submit" disabled={busy} className={buttonClass}>
              {busy ? "Working..." : "Rate my video"}
            </button>
            {(phase === "waking" || phase === "uploading") && (
              <button
                type="button"
                onClick={handleCancel}
                className="cursor-pointer rounded-md border border-border px-4 py-2 transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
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
            {phase === "rating" && job?.estimated_seconds && (
              <p className="mt-1 text-sm text-muted-foreground">
                Ready in {formatWait(job.estimated_seconds)}
              </p>
            )}
            {phase === "rating" && emailOffered && !job?.email_set && (
              <EmailForm jobId={job.job_id} />
            )}
            {phase === "rating" && job?.email_set && (
              <p className="mt-4">
                We&apos;ll email you the review, so you can close this page.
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

      {!busy && job?.review && (
        <div className="mt-6">
          <Review
            review={job.review}
            jobId={job.job_id}
            hasTranscript={job.has_transcript}
          />
        </div>
      )}

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Your video is deleted once it&apos;s rated. The transcript and a few
        screenshots are sent to free AI services, which may use them for
        training, so don&apos;t upload anything private.
      </p>
    </div>
  );
}
