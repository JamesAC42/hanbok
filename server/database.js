require('dotenv').config();
const { MongoClient, ObjectId } = require('mongodb');
const { setupCollections } = require('./models/schemas');

// MONGODB_URI (e.g. a managed cluster's mongodb+srv:// string) wins over the
// separate host/user/password settings.
const mongoUrl = process.env.MONGODB_URI || `mongodb://${process.env.MONGODB_USER}:${process.env.MONGODB_PASSWORD}@${process.env.MONGODB_HOST}:${process.env.MONGODB_PORT}/${process.env.MONGODB_DB.split('?')[0]}?authSource=admin`;

let db;

// One line in the API log whenever a database server stops answering or comes
// back (e.g. "RSPrimary -> Unknown (connection timed out)"), so an outage shows
// whether MongoDB was the side that failed.
function logTopologyChanges(client) {
  client.on('serverDescriptionChanged', (event) => {
    const before = event.previousDescription && event.previousDescription.type;
    const after = event.newDescription && event.newDescription.type;
    if (before === after) return;
    const error = event.newDescription && event.newDescription.error;
    console.log(`[mongo] ${event.address}: ${before} -> ${after}${error ? ` (${error.message || error})` : ''}`);
  });
  client.on('connectionPoolCleared', (event) => {
    console.log(`[mongo] ${event.address}: connection pool cleared`);
  });
}

async function connectToDatabase() {
  try {
    console.log('Connecting to MongoDB database:', process.env.MONGODB_DB);
    const client = new MongoClient(mongoUrl, process.env.MONGODB_URI ? {} : {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      authSource: 'admin',
      auth: {
        username: process.env.MONGODB_USER,
        password: process.env.MONGODB_PASSWORD
      }
    });
    logTopologyChanges(client);
    await client.connect();
    
    console.log('Connected to MongoDB');
    db = client.db(process.env.MONGODB_DB);
    
    // Setup collections with schema validation
    await setupCollections(db);
    
    // Create indexes
    await db.collection('users').createIndex({ email: 1 }, { unique: true });
    
    // Create googleId index with safety check for existing conflicting indexes
    try {
      await db.collection('users').createIndex({ googleId: 1 }, { 
        unique: true, 
        partialFilterExpression: { googleId: { $type: "string" } } 
      });
    } catch (error) {
      if (error.code === 85) { // Index already exists with different options
        console.log('Recreating googleId index with new configuration...');
        await db.collection('users').dropIndex({ googleId: 1 });
        await db.collection('users').createIndex({ googleId: 1 }, { 
          unique: true, 
          partialFilterExpression: { googleId: { $type: "string" } } 
        });
        console.log('Successfully recreated googleId index');
      } else {
        throw error;
      }
    }
    await db.collection('sentences').createIndex({ userId: 1 });
    await db.collection('sentences').createIndex({ userId: 1, dateCreated: -1 });
    // Finds the sentence a flashcard word came from (lib/sourceSentence.js)
    await db.collection('sentences').createIndex({ userId: 1, 'analysis.components.dictionary_form': 1 });
    await db.collection('words').createIndex({ userId: 1, dateSaved: -1 });
    await db.collection('sentences').createIndex({ sentenceId: 1 }, { unique: true });
    // Random ids for /sentence/ links; older sentences have none.
    await db.collection('sentences').createIndex(
      { publicId: 1 },
      { unique: true, partialFilterExpression: { publicId: { $type: 'string' } }, name: 'sentence_public_id' }
    );
    await db.collection('sentences').createIndex({ userId: 1, hiddenAt: 1, dateCreated: -1 });
    await db.collection('savedSentences').createIndex({ userId: 1, folderId: 1, dateSaved: -1 });
    await db.collection('savedSentences').createIndex(
      { userId: 1, sentenceId: 1 }, 
      { unique: true }
    );
    await db.collection('savedSentences').createIndex({ dateSaved: -1 });
    try {
      await db.collection('savedExtendedTexts').createIndex(
        { userId: 1, textId: 1 },
        { unique: true }
      );
    } catch (error) {
      if (error.code !== 85 && error.code !== 11000) {
        throw error;
      } else {
        console.log('savedExtendedTexts userId/textId index already exists with different name, continuing...');
      }
    }
    try {
      await db.collection('savedExtendedTexts').createIndex({ dateSaved: -1 });
    } catch (error) {
      if (error.code !== 85 && error.code !== 11000) {
        throw error;
      } else {
        console.log('savedExtendedTexts dateSaved index already exists, continuing...');
      }
    }

    // Helper to ignore index conflicts (error 85: IndexOptionsConflict, 11000: DuplicateKey)
    // when setupCollections() already created an index with a different name on the same keys.
    const safeCreateIndex = async (collection, keys, options = {}) => {
      try {
        await db.collection(collection).createIndex(keys, options);
      } catch (error) {
        if (error.code !== 85 && error.code !== 11000) {
          throw error;
        }
      }
    };

    // Invite links and the accounts made through them (utils/invites)
    await safeCreateIndex('users', { inviteCode: 1 }, {
      unique: true, partialFilterExpression: { inviteCode: { $type: 'string' } }, name: 'invite_code'
    });
    await safeCreateIndex('invites', { friendId: 1 }, {
      unique: true, partialFilterExpression: { friendId: { $type: 'number' } }, name: 'invite_friend'
    });
    await safeCreateIndex('invites', { inviterId: 1 });
    await safeCreateIndex('invites', { status: 1, givenAt: 1 });

    // Add indexes for feedback collection
    await safeCreateIndex('feedback', { dateCreated: -1 });
    await safeCreateIndex('feedback', { parentId: 1 });
    await safeCreateIndex('feedback', { feedbackId: 1 }, { unique: true });
    await safeCreateIndex('feedback', { userId: 1 });

    // Add index for feature_usage collection
    await safeCreateIndex('feature_usage', { userId: 1, feature: 1 }, { unique: true });

    // Date indexes for the admin dashboard's range queries
    await safeCreateIndex('users', { dateCreated: -1 });
    await safeCreateIndex('sentences', { dateCreated: -1 });
    await safeCreateIndex('words', { dateSaved: -1 });
    await safeCreateIndex('flashcards', { dateCreated: -1 });
    await safeCreateIndex('conversations', { lastUpdated: -1 });
    await safeCreateIndex('conversations', { dateCreated: -1 });
    await safeCreateIndex('extended_texts', { dateCreated: -1 });
    await safeCreateIndex('extension_events', { at: -1 });
    await safeCreateIndex('extended_text_jobs', { createdAt: -1 });
    await safeCreateIndex('compose_attempts', { userId: 1, createdAt: -1 });
    await safeCreateIndex('compose_attempts', { attemptId: 1 });
    await safeCreateIndex('compose_attempts', { userId: 1, language: 1, createdAt: -1 });
    await safeCreateIndex('compose_prompts', { promptId: 1 });
    await safeCreateIndex('compose_prompts', { userId: 1, language: 1, createdAt: -1 });
    await safeCreateIndex('compose_prompts', { createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });
    await safeCreateIndex('compose_sets', { userId: 1, createdAt: -1 });
    await safeCreateIndex('compose_sets', { setId: 1 });
    await safeCreateIndex('compose_sets', { userId: 1, status: 1, language: 1 });
    await safeCreateIndex('compose_attempts', { setId: 1 });
    await safeCreateIndex('compose_attempts', { createdAt: -1 });
    await safeCreateIndex('compose_sets', { createdAt: -1 });
    await safeCreateIndex('compose_events', { at: -1 });
    await safeCreateIndex('speak_sessions', { startedAt: -1 });
    await safeCreateIndex('speak_sessions', { userId: 1, startedAt: -1 });
    await safeCreateIndex('speak_sessions', { sessionId: 1 });
    await safeCreateIndex('speak_events', { at: -1 });
    await safeCreateIndex('speak_events', { sessionId: 1 });
    await safeCreateIndex('conversation_messages', { conversationId: 1, timestamp: 1 });
    await safeCreateIndex('conversation_messages', { timestamp: -1 });
    await safeCreateIndex('conversations', { userId: 1, dateCreated: -1 });
    await safeCreateIndex('tutor_events', { at: -1 });
    await safeCreateIndex('tutor_events', { conversationId: 1 });
    // Free questions from the signed-out Tutor page: limit by IP, daily cap, claim by id.
    await safeCreateIndex('tutor_tries', { ip: 1, createdAt: -1 });
    await safeCreateIndex('tutor_tries', { createdAt: -1 });
    // Free tutor questions (with the asker's IP) are deleted 8 days after they
    // were asked (TRY_TTL_DAYS in controllers/conversations/tutorTry.js).
    await safeCreateIndex('tutor_tries', { createdAt: 1 }, { expireAfterSeconds: 8 * 24 * 60 * 60 });
    await safeCreateIndex('tutor_tries', { userId: 1, createdAt: -1 });
    await safeCreateIndex('tutor_tries', { tryId: 1 }, { unique: true });
    // "Would you use a phone app?" card: one row per person.
    await safeCreateIndex('app_survey', { userId: 1 });
    await safeCreateIndex('app_survey', { visitorId: 1 });
    await safeCreateIndex('app_install_events', { at: -1 });
    await safeCreateIndex('ai_usage_hours', { hour: 1 });

    // Hot lookups that had no index. On the managed database every one of these
    // was a full collection scan: the analysis cache check (submitSentence,
    // lyric jobs) read every sentence ever analyzed, twice, before each new
    // analysis. Built in the background so a large collection doesn't hold up startup.
    for (const [collection, keys, options] of [
      ['sentences', { text: 1, originalLanguage: 1, translationLanguage: 1 }, { name: 'sentence_cache_lookup' }],
      ['users', { userId: 1 }, { name: 'user_id' }],
      // Review reminders (services/reviewEmails.js) and their counts in the metrics snapshot
      ['flashcards', { userId: 1, nextReviewDate: 1 }, { name: 'flashcards_user_due' }],
      ['study_progress', { userId: 1, lastUpdated: -1 }, { name: 'study_progress_user_updated' }],
      ['study_progress', { lastUpdated: -1 }, { name: 'study_progress_updated' }],
      ['email_log', { type: 1, sentAt: -1 }, { name: 'email_log_type_sent' }],
    ]) {
      safeCreateIndex(collection, keys, options).catch((error) => {
        console.error(`Index on ${collection} ${JSON.stringify(keys)} failed:`, error.message);
      });
    }

    // Add index for word_audio collection
    await safeCreateIndex('word_audio', { language: 1, word: 1, hiraganaReading: 1 }, { unique: true });

    // Add indexes for lyrics collections
    try {
      await db.collection('lyrics').createIndex({ lyricId: 1 }, { unique: true });
      await db.collection('lyrics').createIndex({ published: 1 });
      await db.collection('lyrics').createIndex({ language: 1 });
      
      await db.collection('lyrics_analysis').createIndex({ analysisId: 1 }, { unique: true });
      await db.collection('lyrics_analysis').createIndex({ lyricId: 1, language: 1 }, { unique: true });
      
      await db.collection('lyric_suggestions').createIndex({ suggestionId: 1 }, { unique: true });
      await db.collection('lyric_suggestions').createIndex({ upvotes: -1 });
      await db.collection('lyric_suggestions').createIndex({ userId: 1 });
      await db.collection('lyric_suggestions').createIndex({ status: 1 });
      
      // Add indexes for lyric suggestion upvotes
      await db.collection('lyric_suggestion_upvotes').createIndex(
        { userId: 1, suggestionId: 1 }, 
        { unique: true }
      );
      await db.collection('lyric_suggestion_upvotes').createIndex({ suggestionId: 1 });
    } catch (error) {
      // Ignore errors for indexes that already exist with different names
      if (error.code !== 85 && error.code !== 11000) {
        console.error('Error creating lyrics indexes:', error);
      } else {
        console.log('Lyrics indexes already exist with different names, continuing...');
      }
    }

    // Add index for rate_limits collection
    try {
      await db.collection('rate_limits').createIndex(
        { identifier: 1 }, 
        { unique: true }
      );
      await db.collection('rate_limits').createIndex(
        { weekStartDate: 1 }
      );
    } catch (error) {
      // Ignore errors for indexes that already exist with different names
      if (error.code !== 85 && error.code !== 11000) {
        console.error('Error creating rate_limits indexes:', error);
      } else {
        console.log('Rate limits indexes already exist with different names, continuing...');
      }
    }

    // Initialize counters - use upsert to avoid duplicate key errors
    const counters = [
      'userId', 'sentenceId', 'feedbackId', 'lyricId',
      'analysisId', 'suggestionId', 'conversationId', 'messageId', 'commentId', 'textId'
    ];
    
    for (const counterId of counters) {
      try {
        await db.collection('counters').updateOne(
          { _id: counterId },
          { $setOnInsert: { _id: counterId, seq: 0 } },
          { upsert: true }
        );
      } catch (error) {
        console.error(`Error initializing counter ${counterId}:`, error);
      }
    }
    
    return db;
  } catch (error) {
    console.error('Failed to connect to MongoDB:', error);
    process.exit(1);
  }
}

function getDb() {
  if (!db) {
    throw new Error('Database not initialized');
  }
  return db;
}

// Helper function to manually initialize missing counters
async function initializeCounters() {
  const database = getDb();
  const counters = [
    'userId', 'sentenceId', 'feedbackId', 'lyricId',
    'analysisId', 'suggestionId', 'conversationId', 'messageId', 'commentId', 'textId'
  ];
  
  for (const counterId of counters) {
    try {
      const existing = await database.collection('counters').findOne({ _id: counterId });
      if (!existing) {
        await database.collection('counters').insertOne({ _id: counterId, seq: 0 });
        console.log(`Initialized counter: ${counterId}`);
      } else {
        console.log(`Counter already exists: ${counterId} (seq: ${existing.seq})`);
      }
    } catch (error) {
      console.error(`Error checking/initializing counter ${counterId}:`, error);
    }
  }
}

module.exports = {
  connectToDatabase,
  getDb,
  initializeCounters,
};
