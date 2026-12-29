<div align="center">

<a href="https://converso-50.vercel.app"><img src="docs/readme/hero.webp" alt="The Converso landing page: a person in headphones faces a giant record, and scrolling flies through it into a photograph for each subject" width="100%"></a>

# Converso

### Learn it out loud.

A voice tutor that talks with you, listens when you interrupt, and draws on the board while it explains.

**[Try it live](https://converso-50.vercel.app)** &nbsp;·&nbsp; [See it teach](#see-it-teach) &nbsp;·&nbsp; [How it works](#how-it-works) &nbsp;·&nbsp; [Run it yourself](#run-it-yourself)

![Next.js 15](https://img.shields.io/badge/Next.js_15-17111d?style=flat-square&logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React_19-17111d?style=flat-square&logo=react&logoColor=68b8ff)
![TypeScript](https://img.shields.io/badge/TypeScript-17111d?style=flat-square&logo=typescript&logoColor=68b8ff)
![Vapi](https://img.shields.io/badge/Vapi_voice-17111d?style=flat-square&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-17111d?style=flat-square&logo=supabase&logoColor=52d6a0)

</div>

<br>

Reading feels like understanding. Explaining it to someone is how you find out. So a Converso lesson is a conversation: you pick a topic, a tutor calls, and you do half the talking.

## See it teach

<img src="docs/readme/board.webp" alt="The tutor explains the area of a triangle: a rectangle is drawn, cut along its diagonal, and the halves move apart as the formula appears" width="100%">

The tutor has a real whiteboard. It draws one step, says a sentence about it, then draws the next, and each drawing waits until the voice reaches it.

<table>
<tr>
<td width="50%"><img src="docs/readme/graph.webp" alt="A parabola with a tangent line and the area beneath it shaded"></td>
<td width="50%"><img src="docs/readme/solid.webp" alt="A curve turned around the x axis into a solid, with the volume worked out beside it"></td>
</tr>
<tr>
<td><b>Graphs</b> with axes, tangents and shaded areas</td>
<td><b>Solids</b> made by spinning a curve, next to every step of the working</td>
</tr>
</table>

Say "clear the board" and it clears. Ask for every step again and it writes them all. The writing shrinks to fit, so earlier steps stay where you can see them.

## What you can do

| | |
|---|---|
| **Design your tutor** | Name it, choose the subject and exact topic, pick a voice, casual or formal, and how long you have. |
| **Talk or type** | Interrupt whenever you like. If you can't speak, mute the mic and type your replies. |
| **Watch it work** | Diagrams, graphs and formulas on the board. Coding lessons get a terminal with the full program instead. |
| **Keep the lesson** | Every call saves a searchable transcript and writes a recap you can export as Markdown. |
| **Pick up where you left off** | Continue a past lesson and the tutor remembers the recent conversation. |

Six subjects: maths, science, coding, language, history and economics.

<img src="docs/readme/voice.webp" alt="Voice mode: a record whose grooves move with the tutor's voice" width="100%">

<div align="center"><sub>Every tutor is a record. Its grooves are drawn from its name and topic, and they move with its voice.</sub></div>

## How it works

```mermaid
flowchart LR
    You([You]) <-->|voice or text| Vapi
    subgraph Vapi [Vapi call]
        direction TB
        STT[Deepgram<br>hears you] --> LLM[GPT-4o<br>teaches] --> TTS[ElevenLabs<br>speaks]
    end
    Vapi -->|board commands| Check[Validate<br>each command]
    Check --> Pace[Wait for<br>the voice]
    Pace --> Board[Whiteboard<br>or terminal]
    Vapi -->|transcript| DB[(Supabase)]
    DB --> Recap[Gemini<br>writes the recap]
```

The interesting parts are small and live in [`lib/classroom`](lib/classroom):

- **The tutor never sends code to run.** It sends commands such as `polygon`, `plot` or `clear`. Each one is checked by a schema, and a bad one is skipped without losing the rest. Graphs use a small parser in [`expression.ts`](lib/classroom/expression.ts), never `eval`.
- **Pictures wait for words.** A model thinks faster than it speaks. [`pacing.ts`](lib/classroom/pacing.ts) compares what was sent to the voice with what has been said, and releases each drawing at the right moment.
- **Labels find their own space.** [`labels.ts`](lib/classroom/labels.ts) wraps long labels, keeps them on the board and moves them off lines.
- **Maths is spoken in words.** [`speech.ts`](lib/classroom/speech.ts) turns `x^2` into "x squared" before it is read aloud.

<details>
<summary><b>Tech stack</b></summary>
<br>

| Layer | Built with |
|---|---|
| App | Next.js 15 (App Router), React 19, TypeScript |
| Interface | Tailwind CSS, Radix UI, Framer Motion, WebGL2 shaders, KaTeX |
| Voice | Vapi, with Deepgram, GPT-4o and ElevenLabs |
| Recaps and support chat | Google Gemini |
| Accounts and plans | Clerk |
| Lessons, transcripts, recaps | Supabase (PostgreSQL) |
| Learning logs, feedback, admin analytics | MongoDB |

</details>

<details>
<summary><b>Project layout</b></summary>
<br>

```text
app/
  marketing/          the landing page
  (authenticated)/    home, companions, lessons, history, recaps, journey
  admin/              admin dashboard
  api/                route handlers
components/
  marketing/          landing page scenes
  classroom/          whiteboard and code terminal
  brand/              the record and its voiceprint
hooks/
  useTutorSession.ts  runs a call from start to recap
lib/classroom/        board commands, pacing, labels, tutor instructions
database/             SQL setup scripts
tests/                lesson and board tests
```

</details>

## Run it yourself

You need Node.js 20 or newer, and accounts with [Clerk](https://clerk.com), [Supabase](https://supabase.com), [MongoDB](https://www.mongodb.com/atlas), [Vapi](https://vapi.ai) and [Google AI Studio](https://aistudio.google.com).

**1. Install**

```bash
git clone https://github.com/theanarchist123/Converso.git
cd Converso
npm install
```

**2. Add your keys**

```bash
cp .env.example .env.local
```

| Variable | What it is for |
|---|---|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Sign-in and plans |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Companions, transcripts and recaps |
| `NEXT_PUBLIC_VAPI_WEB_TOKEN` | Voice lessons. Use the **public** key |
| `GEMINI_API_KEY` | Recaps and the support chat |
| `MONGODB_URI` | Learning logs, feedback and admin data |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Admin sign-in |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional. Banning users from the admin area. Keep it secret |

**3. Create the tables**

Run [`database/complete_database_setup.sql`](database/complete_database_setup.sql) in the Supabase SQL editor.

**4. Start**

```bash
npm run dev
```

Open [localhost:3000](http://localhost:3000).

> [!IMPORTANT]
> Each call sends the whole tutor setup to Vapi, so your public key must allow **transient assistants**. Set up OpenAI, Deepgram and ElevenLabs in the same Vapi organisation. No saved assistant ID is needed.

> [!NOTE]
> Visual Classroom is on by default. Set `NEXT_PUBLIC_VISUAL_CLASSROOM_ENABLED=false` to hide it.

### Tests

```bash
npm test
```

They cover starting, continuing and ending lessons, every board command, and the timing between voice and drawings. No microphone or paid call is needed.

### Deploy

The live site runs on Vercel. There is also a [Docker guide](DOCKER_DEPLOYMENT.md) and a [CI/CD guide](CICD_SETUP.md).

## Good to know

- Starting a lesson needs microphone permission, even if you plan to type.
- The board is not saved after a call yet. The transcript and recap are.
- The tutor is an AI and can be wrong. Check anything important.

## Credits

Built by [theanarchist123](https://github.com/theanarchist123).

Landing page photographs from Unsplash by [Qiu MinFeng](https://unsplash.com/photos/XYi6_1YFMYo), [Jorgen Hendriksen](https://unsplash.com/photos/QaNVOvD1snk), [NASA](https://unsplash.com/photos/rTZW4f02zY8), [Alexandre Debiève](https://unsplash.com/photos/FO7JIlwjOtU), [Shai Pal](https://unsplash.com/photos/Iu4aaGvNrgs), [Guilherme Farinha](https://unsplash.com/photos/QsUif7GJ7qc) and [CHUTTERSNAP](https://unsplash.com/photos/kyCNGGKCvyw).

<br>

<div align="center">

### What do you want to understand?

**[Start a lesson](https://converso-50.vercel.app/sign-up)**

</div>
