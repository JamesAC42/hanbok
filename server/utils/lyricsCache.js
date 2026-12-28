const SupportedLanguages = require('../supported_languages');

// Access the Redis client from index.js
let redisClient;

// Function to set the Redis client reference
function setRedisClient(client) {
  redisClient = client;
}

/**
 * Cache key format: lyrics:data:{lyricId}:{language}
 * Expiration: 24 hours. Every edit to a song or its analysis clears its
 * entries (invalidateLyricsCache / invalidateLyricsMatching), so the long
 * expiry only means crawlers walking the catalog are served from Redis
 * instead of rebuilding each page from MongoDB.
 */
const CACHE_EXPIRATION = 24 * 60 * 60;

// Only these languages are cached (publicLyrics maps anything else to 'en'),
// so a song's keys can be listed without a KEYS scan of the whole store.
const LANGUAGES = Object.keys(SupportedLanguages);
const isCachedLanguage = (language) => LANGUAGES.includes(language);

/**
 * Cache lyrics data with analysis
 * @param {number|string} lyricId - The ID of the lyric
 * @param {string} language - The language of the analysis
 * @param {Object} data - The data to cache
 */
async function cacheLyricsData(lyricId, language, data) {
  try {
    if (!redisClient) {
      console.warn('Redis client not set for lyricsCache');
      return;
    }

    const cacheKey = `lyrics:data:${lyricId}:${language}`;
    await redisClient.set(cacheKey, JSON.stringify(data), {
      EX: CACHE_EXPIRATION
    });
    
    console.log(`Cached lyrics data for ${lyricId} in ${language}`);
  } catch (error) {
    console.error('Error caching lyrics data:', error);
  }
}

/**
 * Get cached lyrics data
 * @param {number|string} lyricId - The ID of the lyric
 * @param {string} language - The language of the analysis
 * @returns {Promise<Object|null>} - The cached data or null if not found
 */
async function getCachedLyricsData(lyricId, language) {
  try {
    if (!redisClient) {
      console.warn('Redis client not set for lyricsCache');
      return null;
    }

    const cacheKey = `lyrics:data:${lyricId}:${language}`;
    const cachedData = await redisClient.get(cacheKey);
    
    if (cachedData) {
      console.log(`Retrieved cached lyrics data for ${lyricId} in ${language}`);
      return JSON.parse(cachedData);
    }
    
    return null;
  } catch (error) {
    console.error('Error getting cached lyrics data:', error);
    return null;
  }
}

/**
 * Invalidate cached lyrics data
 * @param {number|string} lyricId - The ID of the lyric
 * @param {string} language - The language of the analysis (optional)
 */
async function invalidateLyricsCache(lyricId, language = null) {
  try {
    if (!redisClient) {
      console.warn('Redis client not set for lyricsCache');
      return;
    }

    if (!lyricId) return;
    const keys = (language ? [language] : LANGUAGES).map((lang) => `lyrics:data:${lyricId}:${lang}`);
    await redisClient.del(keys);
    console.log(`Invalidated lyrics cache for ${lyricId}${language ? ` in ${language}` : ''}`);
  } catch (error) {
    console.error('Error invalidating lyrics cache:', error);
  }
}

/**
 * Invalidate every song that matches a MongoDB filter on `lyrics`, for edits
 * that only know a song's _id. Never throws: a failed clear only means the
 * page refreshes when its entry expires.
 * @param {import('mongodb').Db} db
 * @param {Object} filter - e.g. { _id: ObjectId }
 */
async function invalidateLyricsMatching(db, filter) {
  try {
    const lyrics = await db.collection('lyrics').find(filter, { projection: { lyricId: 1 } }).toArray();
    await Promise.all(lyrics.map((lyric) => invalidateLyricsCache(lyric.lyricId)));
  } catch (error) {
    console.error('Error invalidating lyrics cache:', error);
  }
}

module.exports = {
  setRedisClient,
  cacheLyricsData,
  getCachedLyricsData,
  invalidateLyricsCache,
  invalidateLyricsMatching,
  isCachedLanguage,
  CACHE_EXPIRATION
}; 