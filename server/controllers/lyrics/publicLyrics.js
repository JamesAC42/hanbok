const { getDb } = require('../../database');
const { getCachedLyricsData, cacheLyricsData, isCachedLanguage } = require('../../utils/lyricsCache');
const {isAdmin} = require("./adminLyrics");

// Get all published lyrics
async function getPublishedLyrics(req, res) {
  try {
    const db = getDb();
    
    // Filter options
    const language = req.query.language;
    const genre = req.query.genre;
    const artist = req.query.artist;
    const query = { published: true };
    
    // Add filter conditions if provided
    if (language) query.language = language;
    if (genre) query.genre = genre;
    if (artist) query.artist = artist;
    
    // Get all published lyrics with optional filtering
    const lyrics = await db.collection('lyrics')
      .find(query)
      .project({
        lyricId: 1,
        title: 1,
        artist: 1,
        anime: 1,
        genre: 1,
        language: 1,
        youtubeUrl: 1,
        dateCreated: 1
      })
      .sort({ dateCreated: -1 })
      .toArray();
    
    // Get view counts for all lyrics
    const lyricIds = lyrics.map(lyric => lyric.lyricId);
    const viewCounts = await db.collection('lyric_views')
      .find({ lyricId: { $in: lyricIds } })
      .project({ lyricId: 1, viewCount: 1 })
      .toArray();
    
    // Get comment counts for all lyrics
    const commentCounts = await db.collection('lyric_comments')
      .aggregate([
        { 
          $match: { 
            lyricId: { $in: lyricIds },
            isDeleted: { $ne: true }
          } 
        },
        { 
          $group: { 
            _id: '$lyricId', 
            commentCount: { $sum: 1 } 
          } 
        }
      ])
      .toArray();
    
    // Create maps for efficient lookup
    const viewCountMap = {};
    viewCounts.forEach(view => {
      viewCountMap[view.lyricId] = view.viewCount;
    });
    
    const commentCountMap = {};
    commentCounts.forEach(comment => {
      commentCountMap[comment._id] = comment.commentCount;
    });
    
    // Add view counts and comment counts to lyrics
    const lyricsWithCounts = lyrics.map(lyric => ({
      ...lyric,
      viewCount: viewCountMap[lyric.lyricId] || 0,
      commentCount: commentCountMap[lyric.lyricId] || 0
    }));
    
    // Return the lyrics with view counts and comment counts
    return res.status(200).json({
      success: true,
      lyrics: lyricsWithCounts
    });
  } catch (error) {
    console.error('Error getting published lyrics:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to get published lyrics',
      error: error.message
    });
  }
}

// Get a single published lyric by ID
async function getPublishedLyric(req, res) {
  try {
    const lyricId = req.params.lyricId;
    // English unless a supported language is asked for. Any other value would
    // make its own cache entry and a fresh MongoDB read on every request.
    const language = isCachedLanguage(req.query.language) ? req.query.language : 'en';
    
    const db = getDb();
    
    // Get the lyric
    const lyric = await db.collection('lyrics').findOne({ 
      lyricId
    });
    
    if (!lyric) {
      return res.status(404).json({
        success: false,
        message: 'Lyrics not found or not published'
      });
    }

    const userIsAdmin = await isAdmin(req);

    if (!lyric.published && !userIsAdmin) {
      return res.status(404).json({
        success: false,
        message: 'Lyrics not found or not published'
      });
    }
    
    // Read the count only. POST /api/lyrics/:lyricId/view records the view, so
    // this GET stays a cacheable read and page render does not wait on a write.
    const viewData = await db.collection('lyric_views').findOne(
      { lyricId },
      { projection: { viewCount: 1 } }
    ) || { viewCount: 0 };
    
    // Get comment count for this lyric
    const commentCount = await db.collection('lyric_comments').countDocuments({
      lyricId: lyricId,
      isDeleted: { $ne: true }
    });
    
    const cachedData = await getCachedLyricsData(lyricId, language);
    if (cachedData) {
      return res.status(200).json({
        success: true,
        cached: true,
        lyric: {
          ...cachedData,
          viewCount: viewData.viewCount,
          commentCount: commentCount
        }
      });
    }
    
    // Get the analysis for the requested language
    const analysis = await db.collection('lyrics_analysis').findOne({
      lyricId: lyric._id.toString(),
      language: language
    });
    
    if (!analysis) {
      // Return the lyric without analysis if no analysis is available
      const result = {
        ...lyric,
        analysis: null,
        sentences: [],
        viewCount: viewData.viewCount,
        commentCount: commentCount
      };
      
      // Cache the result without viewCount and commentCount (we'll add them later when serving from cache)
      const cacheResult = {
        ...result
      };
      delete cacheResult.viewCount;
      delete cacheResult.commentCount;
      await cacheLyricsData(lyricId, language, cacheResult);
      
      return res.status(200).json({
        success: true,
        lyric: result
      });
    }
    
    // Parse the analysis data from JSON string
    const analysisData = JSON.parse(analysis.analysisData || '[]');
    
    // Get all sentences for this analysis
    const sentenceIds = analysisData.map(item => item.sentenceId);
    const sentences = await db.collection('sentences')
      .find({ sentenceId: { $in: sentenceIds } })
      .toArray();
    
    // Create a mapping of sentenceId to sentence data
    const sentenceMap = {};
    sentences.forEach(sentence => {
      sentenceMap[sentence.sentenceId] = sentence;
    });
    
    // Combine the analysis data with sentence data
    const analysisWithSentences = analysisData.map(item => ({
      ...item,
      sentence: sentenceMap[item.sentenceId] || null
    }));
    
    // Create the final result
    const result = {
      ...lyric,
      analysis: {
        ...analysis,
        analysisData: analysisWithSentences
      },
      viewCount: viewData.viewCount,
      commentCount: commentCount
    };
    
    // Cache the result without viewCount and commentCount (we'll add them later when serving from cache)
    const cacheResult = {
      ...result
    };
    delete cacheResult.viewCount;
    delete cacheResult.commentCount;
    await cacheLyricsData(lyricId, language, cacheResult);
    
    return res.status(200).json({
      success: true,
      lyric: result
    });
  } catch (error) {
    console.error('Error getting published lyric:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to get published lyric',
      error: error.message
    });
  }
}

// Get available filter options (languages, genres, artists)
async function getFilterOptions(req, res) {
  try {
    const db = getDb();
    
    // Get distinct languages, genres, and artists from published lyrics
    const languages = await db.collection('lyrics')
      .distinct('language', { published: true });
    
    const genres = await db.collection('lyrics')
      .distinct('genre', { published: true });
    
    const artists = await db.collection('lyrics')
      .distinct('artist', { published: true });
    
    return res.status(200).json({
      success: true,
      filterOptions: {
        languages,
        genres,
        artists
      }
    });
  } catch (error) {
    console.error('Error getting filter options:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to get filter options',
      error: error.message
    });
  }
}

// Get recently published lyrics (last 7 days)
async function getRecentLyrics(req, res) {
  try {
    const db = getDb();
    
    // Calculate date 7 days ago
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    // Get all published lyrics from the last 7 days
    const lyrics = await db.collection('lyrics')
      .find({ 
        published: true,
        dateCreated: { $gte: sevenDaysAgo }
      })
      .project({
        lyricId: 1,
        title: 1,
        artist: 1,
        anime: 1,
        genre: 1,
        language: 1,
        dateCreated: 1
      })
      .sort({ dateCreated: -1 })
      .toArray();
    
    // Get view counts for all recent lyrics
    const lyricIds = lyrics.map(lyric => lyric.lyricId);
    const viewCounts = await db.collection('lyric_views')
      .find({ lyricId: { $in: lyricIds } })
      .project({ lyricId: 1, viewCount: 1 })
      .toArray();
    
    // Get comment counts for all recent lyrics
    const commentCounts = await db.collection('lyric_comments')
      .aggregate([
        { 
          $match: { 
            lyricId: { $in: lyricIds },
            isDeleted: { $ne: true }
          } 
        },
        { 
          $group: { 
            _id: '$lyricId', 
            commentCount: { $sum: 1 } 
          } 
        }
      ])
      .toArray();
    
    // Create maps for efficient lookup
    const viewCountMap = {};
    viewCounts.forEach(view => {
      viewCountMap[view.lyricId] = view.viewCount;
    });
    
    const commentCountMap = {};
    commentCounts.forEach(comment => {
      commentCountMap[comment._id] = comment.commentCount;
    });
    
    // Add view counts and comment counts to lyrics
    const lyricsWithCounts = lyrics.map(lyric => ({
      ...lyric,
      viewCount: viewCountMap[lyric.lyricId] || 0,
      commentCount: commentCountMap[lyric.lyricId] || 0
    }));
    
    return res.status(200).json({
      success: true,
      lyrics: lyricsWithCounts
    });
  } catch (error) {
    console.error('Error getting recent lyrics:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to get recent lyrics',
      error: error.message
    });
  }
}

// Published songs for sitemap.xml, including the fields a <video:video>
// entry needs (title, artist, youtubeUrl, and language for the description
// template). No view counts, lyrics body, or comment aggregation: the full
// catalog handler can time out while this one stays cheap.
async function getSitemapLyrics(req, res) {
  try {
    const db = getDb();
    const lyrics = await db.collection('lyrics')
      .find({ published: true })
      .project({
        _id: 0,
        lyricId: 1,
        dateCreated: 1,
        title: 1,
        artist: 1,
        youtubeUrl: 1,
        language: 1,
      })
      .toArray();

    return res.status(200).json({
      success: true,
      lyrics
    });
  } catch (error) {
    console.error('Error getting sitemap lyrics:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to get sitemap lyrics',
      error: error.message
    });
  }
}

// Bots that fetch the HTML (and some that run JS) must not inflate lyric_views.
const CRAWLER_UA = /googlebot|adsbot-google|mediapartners-google|google-inspectiontool|storebot-google|bingbot|slurp|duckduckbot|baiduspider|yandexbot|sogou|exabot|facebot|facebookexternalhit|ia_archiver|applebot|semrushbot|ahrefsbot|mj12bot|dotbot|petalbot|bytespider|gptbot|claudebot|amazonbot|linkedinbot|twitterbot|embedly|quora link preview|pinterestbot|redditbot|whatsapp|telegrambot|discordbot|slackbot|headlesschrome|lighthouse|pagespeed/i;

// Lightweight view counter. The public page fires this once after paint.
async function recordLyricView(req, res) {
  try {
    const lyricId = req.params.lyricId;
    if (!lyricId || CRAWLER_UA.test(req.get('user-agent') || '')) {
      return res.status(204).end();
    }

    const db = getDb();
    const lyric = await db.collection('lyrics').findOne(
      { lyricId, published: true },
      { projection: { _id: 1 } }
    );
    if (!lyric) {
      return res.status(404).json({
        success: false,
        message: 'Lyrics not found or not published'
      });
    }

    await db.collection('lyric_views').updateOne(
      { lyricId },
      {
        $inc: { viewCount: 1 },
        $set: { lastViewed: new Date() }
      },
      { upsert: true }
    );
    return res.status(204).end();
  } catch (error) {
    console.error('Error recording lyric view:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to record lyric view',
      error: error.message
    });
  }
}

module.exports = {
  getPublishedLyrics,
  getPublishedLyric,
  getFilterOptions,
  getRecentLyrics,
  getSitemapLyrics,
  recordLyricView
}; 