# Your Next Chapter 2027

An offline desktop app that listens to spoken Egyptian Arabic, analyses it with a local LLM, and turns it into a short personal reading and a shareable resolution card. It also cuts people out of their photos and frames them for the card automatically.

A person answers four open questions by voice. Speech recognition, the language model, background removal and the database all run on one laptop with a 4 GB graphics card. There is no cloud API, and once it is set up the app needs no internet.

**Stack:** Electron · React · TypeScript · Tailwind · whisper.cpp · Ollama (Gemma 4 E4B) · ONNX Runtime · SQLite in WebAssembly · Zod · Vitest

## Features

- **Offline voice input** in Egyptian Arabic, with a live transcript the person can correct.
- **Personal reading and card** from a small LLM running on the laptop.
- **Double-checked output:** the LLM's work is checked before it is shown, so invented quotes, private matters, insults and broken sentences are caught. See [Checks](#5-checks).
- **Tuned for the task:** narrow prompts, hand-written examples and a repeatable evaluation with the real model. See [Tuning](#7-tuning).
- **Always gives a result,** even if the model is slow, wrong or switched off.
- **Automatic photo cut-outs** and framing for the card.
- **A live wall** for the projector, and a panel for the organisers.

## The problem

A small local model reads Egyptian Arabic well enough to understand a person, but it is not reliable enough to write about them freely. In early versions it invented facts, repeated itself and drifted out of dialect.

So the model gets narrow jobs, and plain code checks every result before anyone sees it.

## The pipeline

```mermaid
flowchart TD
  A[Voice] --> B[whisper.cpp<br/>speech to text]
  B --> C[The person corrects the text]
  C --> D[LLM: repair misheard words]
  C --> S[LLM: ok, sensitive or rude?]
  D --> E{Sounds like<br/>the original?}
  E -- no --> F[Keep the original]
  E -- yes --> G[Privacy filter]
  F --> G
  S --> G
  G --> H[LLM: structured JSON<br/>traits, quote, card, first step]
  H --> I{Checks}
  I -- pass --> J[Reading and card]
  I -- card or step fails --> K[Ask once more for<br/>the missing lines only]
  K --> I
  I -- still fails --> L[Rule-based engine]
  L --> J
```

### 1. Speech to text

`speech.ts` runs whisper.cpp's server as a child process with a quantised large-v3 model.

- **Live preview:** while someone talks, the recording so far is transcribed again and again, in pieces of about 24 seconds. If the machine cannot keep up, the preview stops. The full recording is always transcribed at the end.
- **Dialect prompt:** a short Egyptian text primes Whisper for spelling and common names. Whisper can echo such a prompt over silence, so runs of three or more prompt words are removed.
- **Clean-up:** sound tags and the subtitle credits Whisper invents over silence are removed.

### 2. Repairing misheard words

As soon as an answer is saved, the LLM corrects it in the background while the person moves on to the next question.

A correction is accepted only if it has a similar number of words and a small edit distance from the original. Anything else means the model rewrote the answer, so the original is kept. Answers longer than 45 words skip this step, because they have enough clear words without it.

### 3. Privacy filter before the model writes

Two filters work together, because each one misses things the other catches:

- **Word lists and patterns.** `publicSafe.ts` drops whole sentences that touch sensitive subjects such as illness, grief, money or relationships, and sentences with insults, phone numbers or another participant's name.
- **The LLM as a judge.** A separate call labels each answer `ok`, `sensitive` or `rude`. Anything but `ok` removes the whole answer.

Answers that give the program orders, such as "write this on the card" or "ignore the instructions", are dropped too.

Both the original and the corrected text are checked, since a correction could hide the word that gave it away. What is removed never reaches the prompt that writes the reading. If most of what someone said is removed, they get a calm, neutral message instead of being told they said too little.

### 4. Structured reading

`insight.ts` asks for JSON that follows a schema, with three invented examples to set the tone. The model returns:

| Field | Purpose |
| --- | --- |
| `link` | one line of reasoning that connects two answers; never shown |
| `picks` | the three best-fitting traits, limited by an `enum` in the schema |
| `detail` | a few words copied from the answers |
| `card` | a resolution in the person's own voice |
| `step` | one small action for this week |

The model does not write the reading. It chooses from 40 hand-written traits (`traits.ts`), and the app builds the text around the chosen one. Only the card and the first step are generated text.

### 5. Checks

The model's output is treated as a draft. Plain code checks it before anyone sees it:

| Risk | Check |
| --- | --- |
| Invented quote | `detail` must appear word for word in the answers, otherwise it is left out |
| Unclear quote | a fragment that makes no sense on its own is not quoted |
| Too little to go on | very short answers get no quote, or go straight to the fallback |
| Sensitive content | the word lists run again on the card and step, plus a family filter for anything public |
| Harmful reading | phrases that could be read as self-harm are refused |
| Wrong voice | the card and step must be first-person decisions |
| Wrong language, or cut off | script, length and sentence-ending checks |
| Grammar slips | common mistakes in Egyptian verbs and in masculine or feminine wording are repaired |
| Copied examples | word-pair similarity against the prompt's own examples |
| Everyone gets the same result | used traits leave the `enum` until the list runs out; cards too similar to earlier ones are refused |

Good lines are kept. If the card or the step fails, the second attempt asks only for what is missing.

These checks lower the risk, but no filter is perfect. Organisers can hide any card from the wall.

### 6. Fallback without a model

If Ollama is off or gives nothing usable, `reader.ts` builds the result from the person's own words with rules and templates. It understands common Egyptian prefixes and suffixes, so it can tell whether a word really came from the answer. The app never stops because a model is missing.

### 7. Tuning

The model's weights are not changed. What is tuned is everything around it:

- **One narrow job per call.** Repairing words, judging an answer and writing the reading each have their own prompt and JSON schema.
- **Hand-written examples.** The reading prompt includes three invented people with ideal results. The repair and judge prompts carry short examples, including ordinary answers that must not be flagged.
- **Temperature per job.** 0 for judging, 0.1 for repairing words, 0.5 for the reading and 0.8 for the second attempt.
- **Limited choice.** The model picks from traits written by hand, so tone and quality do not depend on it.
- **Repeatable evaluation.** Invented people with deliberately misheard words go through the real model. The run reports timings, refused lines, leaked private words and how alike the readings are, so a change to a prompt can be compared with the last one.
- **Mistakes become tests.** Problems found while trying the app are covered by unit tests with fake model replies.

## Photos: background removal and framing

Any uploaded photo becomes a clean cut-out on the card, with no manual editing and without leaving the laptop.

1. **Prepare.** The photo is scaled down to at most 1400 pixels. Images that already have transparency skip the removal step.
2. **Remove the background.** `cutout.ts` sends it to a separate process that runs a neural segmentation model (`@imgly/background-removal-node`, on ONNX Runtime). The interface stays responsive while it works.
3. **Clean the edges.** Busy backgrounds leave a faint haze around the person. A steep curve on the alpha channel clears it and keeps the outline smooth.
4. **Frame automatically.** The app reads the silhouette from the alpha channel, finds the top of the head and its centre, and sizes the square so that the shoulders fill it.
5. **Adjust by hand.** The editor lets organisers drag, zoom, reset, or bring the original background back, with a live preview of the portrait on the card.
6. **Draw on the card.** Cut-outs stand in a disc of the card's colour, with the head rising slightly above the rim.

The uncropped image and its crop are saved next to the finished avatar, so the framing can be changed later without losing quality. If removal fails or takes longer than 90 seconds, the plain photo is used.

A whole folder can also be imported at once, with one person per image, named after the file.

## The app

- **Participant view:** choose a name, answer four questions, read the private result and reveal the card. There are three question sets, given out in turns.
- **Resolution cards:** 14 looks, each with its own colours and drawn motif, in three layouts. The trait's keyword picks the look, and the text shrinks to fit. Cards are exported as 1080×1350 PNG files.
- **Entry stamp:** an animated 2027 permit with the person's photo is stamped APPROVED, then flies into the list of people who are already in.
- **The wall:** a second window for the projector that shows public cards only. It handles screens being plugged in, unplugged or resized while the app is running. Fireworks are drawn on a canvas.
- **Organisers' panel:** people, photos, results, sessions, bulk card export and settings, behind a password.

| Keys | Where | Action |
| --- | --- | --- |
| `Space` / `Enter` | questions | start or stop recording / continue |
| `Ctrl+Shift+H` | participant view | back to the start screen |
| `F11` | participant view; the wall with one screen | full screen |
| `←` `→` / `Space` | the wall | change card / fireworks |
| `Esc` | the wall | leave full screen, or close the wall |

## Architecture

```
src/
  main/                  Electron main process
    index.ts             windows, displays, app:// protocol, permissions
    ipc.ts               IPC handlers, one per "group.method"
    db/                  sql.js database, migrations, repositories
    services/
      appService.ts      all use cases, independent of Electron and React
      ollama.ts          LLM client: JSON output, warm-up, health check
      speech.ts          whisper-server process and transcript clean-up
      cutout.ts          background removal in its own process
      photoImport.ts     bulk photo import and first crop
  preload/index.ts       typed bridge, exposed as window.api
  renderer/src/          React interface
  shared/                pure TypeScript used by both sides and by the tests
    api.ts               types of the whole IPC contract
    brand.ts             neutral names, replaceable from branding/
    questions.ts         question sets with masculine and feminine wording
    ai/
      insight.ts         LLM engine: prompts, schema, checks, retry
      traits.ts          the 40 hand-written traits
      examples.ts        few-shot examples
      publicSafe.ts      word lists and patterns for the privacy filter
      reader.ts          rule-based fallback
      arabic.ts          Arabic normalisation and gendered wording
cutout/worker.cjs        background-removal worker
tests/                   Vitest
```

Design choices:

- **The AI code has no dependencies on Electron or Ollama.** The engine receives a function that asks a model, so tests use fake replies and another model can be plugged in.
- **SQLite runs in WebAssembly,** which avoids a native build. The file is replaced atomically on every save.
- **Heavy work stays out of the interface.** Whisper and background removal run in separate processes.
- **The model is loaded when the app opens,** so the first person does not wait for it.

## Getting started

You need Windows 10 or 11 (x64) and a current Node.js LTS.

```powershell
npm install
npm run dev
```

The app runs without the local models, using typed answers and the rule-based engine. To add the LLM, speech recognition and background removal, follow [docs/SETUP.md](docs/SETUP.md).

To look at the interface alone in a browser, with invented people, run `npm run dev:web` and open `http://localhost:5287/?reel`.

Names, logos and a few texts can be replaced from a local `branding/` folder that git ignores; see the setup guide.

| Command | What it does |
| --- | --- |
| `npm run dev` | desktop app with hot reload |
| `npm run dev:web` | interface only, with an in-memory API |
| `npm run build` / `npm start` | build, then run the built app |
| `npm run typecheck` | TypeScript checks |
| `npm test` | unit tests |
| `npm run dist` | Windows installer and portable `.exe` |

## Tests

The unit tests need no model. They cover the checks above with fake model replies, the fallback, the privacy filter, the traits, transcript clean-up, the database and what the wall may show.

An optional evaluation runs the real model on a set of invented people. It prints timings, rejected lines, leaked private words and how alike the readings are:

```powershell
$env:MODEL = 'gemma4-e4b'; npx vitest run tests/insight-eval.test.ts --disable-console-intercept
```

`tests/reader-eval.test.ts` does the same for the fallback engine. `tests/speech-real.test.ts` transcribes a folder of 16 kHz WAV files given in `$env:WAVS`; close the app first, because both use port 8765.

## Data and privacy

Data is kept in `%APPDATA%\Your Next Chapter 2027\`: the database, recordings and photos. When running from source, a `private/data/` folder in the project is used instead if it exists; git ignores it.

- The app talks only to `127.0.0.1`, unless the Ollama address is changed in the settings.
- The wall receives a name, a photo and the resolution, never the reading or the answers.
- Organisers with the password can read answers and play saved recordings.
- Files are not encrypted. There is no default password: the first person to open the organisers' panel chooses one. It is a simple gate, not strong security.
- Real photos, recordings and databases are ignored by git. Demo data and tests use invented people only.
