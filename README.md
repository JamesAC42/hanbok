<div align="center">

<a href="https://hanbokstudy.com"><img src="./app/public/images/mascot/magpie-wave.webp" alt="Hanbok's magpie mascot, waving" width="130"></a>

# Hanbok

**Understand any Korean, Japanese or Chinese sentence, word by word.**

[Try it free](https://hanbokstudy.com) · [Pricing](https://hanbokstudy.com/pricing) · [Chrome extension](https://hanbokstudy.com/extension) · [What's new](https://hanbokstudy.com/updates) · [Discord](https://discord.gg/EQVvphzctc)

[![CI](https://github.com/JamesAC42/hanbok/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/JamesAC42/hanbok/actions/workflows/ci.yml)

</div>

<p align="center">
<a href="https://hanbokstudy.com">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./docs/readme/breakdown-dark.webp">
    <img src="./docs/readme/breakdown-light.webp" alt="A Korean sentence in Hanbok, split into words with their meanings. The verb 봤어요 is open, showing how it is built from 보다.">
  </picture>
</a>
</p>

Hanbok (hanbokstudy.com) is a language learning app that breaks down Korean, Japanese and Chinese sentences word by word, with grammar, translation, audio and flashcards.

Paste a line from a song, a drama or a text message. Hanbok shows what each word means, how it was conjugated and which grammar holds the sentence together. The words you want to keep become flashcards, and each card remembers the sentence it came from.

You can try it without an account. Free accounts get a few breakdowns every week, and [Plus](https://hanbokstudy.com/pricing) removes the limit.

**Contents:** [Features](#features) · [Languages](#languages) · [How it's built](#how-its-built) · [Run it locally](#run-it-locally) · [Contributing](#contributing) · [License](#license)

## Features

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="./docs/readme/other-ways.webp" alt="A Korean sentence with its words, and the same sentence in polite and casual Korean">
      <p><b>Sentence breakdowns</b><br>Every word with its meaning, reading and dictionary form. Go deeper with a map of the sentence, how it's pronounced, and how to say it to a friend, a stranger or your boss.</p>
    </td>
    <td width="50%" valign="top">
      <img src="./docs/readme/grammar.webp" alt="Grammar points found in a sentence, each explained with an example">
      <p><b>Grammar</b><br>Each pattern in the sentence is named and explained with examples. Save it to get a short lesson and practice questions. There are also <a href="https://hanbokstudy.com/grammar">Korean</a>, <a href="https://hanbokstudy.com/japanese/grammar">Japanese</a> and <a href="https://hanbokstudy.com/topik-grammar">TOPIK</a> grammar references.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="./docs/readme/flashcards.webp" alt="A flashcard for 어제 showing the sentence it was saved from">
      <p><b>Flashcards</b><br>Spaced repetition for the words you save, with audio and the original sentence on every card. With Plus, your library also exports to Anki.</p>
    </td>
    <td width="50%" valign="top">
      <img src="./docs/readme/compose.webp" alt="A graded Korean sentence with one wrong particle marked and corrected">
      <p><b>Compose</b><br>You get a sentence in English and write it, or say it, in the language you're learning. It comes back graded, with each mistake marked and explained.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="./docs/readme/tutor.webp" alt="Horang the tutor answering whether 밥 먹었어 is polite enough for a boss">
      <p><b><a href="https://hanbokstudy.com/tutor">Horang, the tutor</a></b><br>Ask why a sentence works the way it does, or whether you can say it to your boss. Answers come with examples and small exercises.</p>
    </td>
    <td width="50%" valign="top">
      <img src="./docs/readme/speak.webp" alt="The Speak page, where you pick a scene and talk with Horang and Sora">
      <p><b>Speak (beta)</b><br>Practice out loud in role-play scenes such as ordering at a café or taking a taxi, with help in English when you get stuck.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="./docs/readme/lyrics.webp" alt="A song page with Korean lyrics, romanization and an English translation">
      <p><b><a href="https://hanbokstudy.com/lyrics">Song lyrics</a></b><br>K-pop, J-pop and anime songs translated line by line. Tap a line to see every word and the grammar in it.</p>
    </td>
    <td width="50%" valign="top">
      <img src="./docs/readme/extension.webp" alt="The Chrome extension showing a sentence breakdown on top of a web page">
      <p><b><a href="https://hanbokstudy.com/extension">Chrome extension</a></b><br>Select a sentence on any website to break it down there. Words you've saved are highlighted as you browse. The code is in <a href="./extension">extension/</a>.</p>
    </td>
  </tr>
</table>

There's more on the site:

- **Photos:** take a picture of a [sign or menu](https://hanbokstudy.com/korean-photo-translator) or a [manga page](https://hanbokstudy.com/japanese-manga-translator) and break down the text in it.
- **Longer texts:** read a whole article or chapter with translations, key words, grammar and a short quiz.
- **Free guides:** [Korean grammar lessons](https://hanbokstudy.com/learn), [phrases from dramas and songs](https://hanbokstudy.com/phrases), [how to say it in Korean](https://hanbokstudy.com/how-to-say), [Hangeul](https://hanbokstudy.com/hangeul) and [Korean typing practice](https://hanbokstudy.com/typing).

### On your phone

Hanbok works in any mobile browser, and you can [add it to your home screen](https://hanbokstudy.com/app) so it opens like an app.

<p align="center">
  <img src="./docs/readme/phone-breakdown.webp" alt="A sentence breakdown on a phone" width="30%">
  &nbsp;
  <img src="./docs/readme/phone-word.webp" alt="How 봤어요 is built, step by step, on a phone" width="30%">
  &nbsp;
  <img src="./docs/readme/phone-home.webp" alt="The home page on a phone, with today's steps" width="30%">
</p>

## Languages

Korean, Japanese and Chinese (Simplified and Traditional) get the most attention. Breakdowns also work for English, Spanish, French, German, Italian, Dutch, Russian, Turkish, Indonesian, Vietnamese and Hindi.

Wondering how Hanbok differs from a translator, a dictionary or another learning app? See [how it compares to other tools](https://hanbokstudy.com/alternatives).

## How it's built

```mermaid
flowchart LR
    Web["Web app<br>Next.js"] --> API["API<br>Express"]
    Ext["Chrome extension"] --> API
    API --> Mongo[("MongoDB")]
    API --> Redis[("Redis<br>sessions, job queue")]
    API --> AI["Gemini, OpenAI<br>and ElevenLabs"]
    API --> Files[("S3-compatible storage<br>audio")]
    API --> Stripe["Stripe"]
```

| Part | Built with |
|---|---|
| Web app | Next.js 15, React 19, Sass |
| API | Node.js 24, Express, Bull |
| Data | MongoDB, Redis, S3-compatible storage for audio |
| Sentence breakdowns | Google Gemini |
| Tutor, Speak, text from photos | OpenAI |
| Spoken audio | ElevenLabs |
| Payments | Stripe |
| Tests and deploys | Node's test runner, Playwright, GitHub Actions, Docker |

| Folder | What's in it |
|---|---|
| [`app/`](./app) | The website |
| [`server/`](./server) | The API, prompts and background jobs |
| [`extension/`](./extension) | The Chrome extension |
| [`android/`](./android) | Settings for the Android app, which wraps the website |
| [`tests/smoke/`](./tests/smoke) | Browser tests that check sign-up on the running site |
| [`deploy/`](./deploy) | Docker Compose files and server scripts |
| [`docs/`](./docs) | Notes on deploys, flashcards and payments |

## Run it locally

You need [Node.js 24](https://nodejs.org), [Docker](https://docs.docker.com/get-docker/) for the two databases, and a [Gemini API key](https://aistudio.google.com/apikey) to break down sentences.

**1. Get the code and start MongoDB and Redis**

```sh
git clone https://github.com/JamesAC42/hanbok.git
cd hanbok
docker run -d --name hanbok-mongo -p 27017:27017 mongo:7
docker run -d --name hanbok-redis -p 6379:6379 redis:7
```

**2. Start the API** on port 5666

```sh
cd server
npm install
cp .env.example .env    # then add your GEMINI_API_KEY
npm start
```

**3. Start the web app** in a second terminal, from the `hanbok` folder

```sh
cd app
npm install
npm run dev
```

Open [localhost:3000](http://localhost:3000) and sign up with any email address. No email is sent in development: the verification link is printed in the API's terminal.

### Settings

[`server/.env.example`](./server/.env.example) lists the settings you're likely to need. The API won't start without a value for `OPENAI_API_KEY`, `ELEVENLABS_API_KEY` and `STRIPE_SECRET_KEY`, so the example fills in placeholders. Swap in real keys for the features you want to work on:

| Setting | Turns on |
|---|---|
| `GEMINI_API_KEY` | Sentence breakdowns |
| `OPENAI_API_KEY` | The tutor, Speak, Compose grading and text from photos |
| `ELEVENLABS_API_KEY` and `STORAGE_*` | Spoken audio |
| `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` | Payments (use test mode keys) |
| `KRDICT_API_KEY` | Word levels, Hanja and word families for Korean |
| `GOOGLE_CLIENT_ID` | Google sign-in |

### Tests

```sh
npm --prefix server test
npm --prefix app test
node --test extension/test/highlight.test.js
```

Run these from the `hanbok` folder. The server and app tests also run on every pull request.

## Contributing

Found a bug, or a breakdown that got something wrong? [Open an issue](https://github.com/JamesAC42/hanbok/issues) with the sentence and what you expected, or post it on the [feedback page](https://hanbokstudy.com/feedback).

For a code change, open an issue first so we can agree on the approach, then send a pull request against `main`.

Questions and ideas are welcome in the [Discord](https://discord.gg/EQVvphzctc).

## License

[Creative Commons Attribution-NonCommercial 4.0](./LICENSE.md). You can share and adapt the code if you give credit, but not for commercial use.

---

<div align="center">

[hanbokstudy.com](https://hanbokstudy.com) · [TikTok](https://www.tiktok.com/@hanbokstudy) · [Instagram](https://www.instagram.com/hanbokstudy) · [YouTube](https://www.youtube.com/@HanbokStudy) · [X](https://x.com/fifltriggi)

</div>
