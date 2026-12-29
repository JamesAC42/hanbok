const { getDb } = require('../../database');
const lyricAutoPublish = require('../../services/lyricAutoPublish');

// POST /api/metrics/lyric-queue. Answers straight away; the songs are made in the
// background (a few minutes each), so call again with no songs to see results.
async function addToQueue(req, res) {
  try {
    if (!lyricAutoPublish.isEnabled()) {
      return res.status(409).json({ success: false, error: 'Auto-publish is off (LYRIC_AUTOPUBLISH_ENABLED)' });
    }
    const songs = req.body?.songs ?? [];
    if (!Array.isArray(songs) || songs.length > lyricAutoPublish.MAX_QUEUE_CALL) {
      return res.status(400).json({ success: false, error: `songs must be a list of at most ${lyricAutoPublish.MAX_QUEUE_CALL}` });
    }
    const db = getDb();
    const results = await lyricAutoPublish.queueSongs(db, songs);
    const queue = await lyricAutoPublish.queueStatus(db);
    res.json({ success: true, results, perDay: lyricAutoPublish.queuePerDay(), queue });
    if (results.some((r) => r.status === 'queued')) lyricAutoPublish.runQueue();
  } catch (error) {
    console.error('Lyric queue failed:', error);
    res.status(500).json({ success: false, error: 'Lyric queue failed' });
  }
}

module.exports = { addToQueue };
