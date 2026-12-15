# Hanbok

Hanbok (hanbokstudy.com) is a language learning app that breaks down Korean, Japanese and Chinese sentences word by word, with grammar, translation, audio and flashcards.

[Visit Hanbok](https://hanbokstudy.com) · [Pricing](https://hanbokstudy.com/pricing) · [How it compares to other tools](https://hanbokstudy.com/alternatives)

It started as a Korean app and now works for:

- Korean
- Japanese
- Chinese
- Spanish
- Italian
- French
- German
- Dutch
- Russian
- Turkish

## Features

- Sentence analysis
- Word analysis
- Grammar analysis
- Cultural analysis
- Image analysis
- Text to speech
- Vocabulary builder
- Cultural insights

## Chrome Extension

The `extension/` folder holds a Chrome extension that brings Hanbok to any web page: select text to analyze it, save words from the analysis to your deck, and see the words you've saved highlighted as you browse. It uses your hanbokstudy.com login.

To try it, open `chrome://extensions`, turn on Developer mode, click **Load unpacked**, and choose the `extension/` folder. See [extension/README.md](./extension/README.md) for details.

## Demo

### Basic Sentence Analysis
![Basic sentence analysis demo](./screenshots/demo1.webp)

Break down sentences into their components to understand grammar patterns, vocabulary, and usage.

### Image Text Extraction
![Image text extraction demo](./screenshots/demo2.webp)

Extract and analyze text from images to learn from real-world materials.

### Spaced Repetition Flashcards
![Flashcards demo](./screenshots/demo3.webp)

Study words in a built in spaced repetition flashcard program.

## Roadmap

Exciting new features coming soon:

- Song lyric database with grammar and vocab breakdowns
- Interactive Grammar Exercises  
- Structured Daily Lessons
- Real-time Voice Conversation Practice
- Typing practice for different languages

## Development and running locally

To run the app locally, you will need:

- Node.js
- npm
- redis
- mongodb

1. Clone the repo
2. Run `npm install` in both the `/server` and `/app` directories
3. Create a `.env` file in the `/server` directory with the following variables:

```
ANTHROPIC_API_KEY=          <-- Optional, depends on which LLM you want to use
GOOGLE_CLIENT_ID=           <-- For Google OAuth
GOOGLE_CLIENT_SECRET=       <-- For Google OAuth
ELEVENLABS_API_KEY=         <-- For text to speech
KRDICT_API_KEY=             <-- Optional, Korean Learners' Dictionary key for word levels, Hanja and word families
GEMINI_API_KEY=             <-- Optional, depends on which LLM you want to use
OPENAI_API_KEY=             <-- Optional, depends on which LLM you want to use
REDIS_PW=                   <-- For redis - leave blank if you don't want/need authentication for your server locally
LOCAL=true                  <-- For local development
SECURE_SESSION=false        <-- For local development
MONGODB_USER=               <-- For mongodb
MONGODB_PASSWORD=           <-- For mongodb
MONGODB_HOST=               <-- For mongodb
MONGODB_PORT=               <-- For mongodb
MONGODB_DB=hanbok           <-- Name of MongoDB database, should be hanbok
STORAGE_ENDPOINT=           <-- S3-compatible endpoint for audio files (Cloudflare R2: https://<account>.r2.cloudflarestorage.com)
STORAGE_BUCKET=             <-- Audio bucket name
STORAGE_REGION=             <-- "auto" for R2
STORAGE_ACCESS_KEY_ID=      <-- R2 API token access key
STORAGE_SECRET_ACCESS_KEY=  <-- R2 API token secret
STORAGE_PUBLIC_URL=         <-- Optional public bucket URL; unset = signed links
STRIPE_PUBLISHABLE_KEY=     <-- For Stripe payment processing
STRIPE_SECRET_KEY=          <-- For Stripe payment processing
STRIPE_WEBHOOK_SECRET=      <-- For Stripe payment processing
CLIENT_URL=                 <-- Redirect URL for Stripe payment processing
```

You'll need to then make the hanbok database in MongoDB and create a user for it with the same credentials you put in the `.env`

To run the server, run `node index` or `nodemon index` in the `/server` directory.

To run the client in development mode, run `npm run dev` in the `/app` directory.