// "Report this breakdown": people flag an AI breakdown that is offensive,
// harmful or wrong, without leaving the page. Google Play requires apps with
// AI-generated content to offer this. Reports are private (admin Surveys tab),
// unlike the public /feedback page.
const { getDb } = require('../database');

const REASONS = ['offensive', 'wrong', 'other'];
const KINDS = ['breakdown'];

// Pure: a clean report, or null when the body doesn't make sense.
const buildReport = (body = {}, userId = null, now = new Date()) => {
    const kind = KINDS.includes(body.kind) ? body.kind : null;
    const reason = REASONS.includes(body.reason) ? body.reason : null;
    if (!kind || !reason) return null;
    const sentenceId = Number.isInteger(Number(body.sentenceId)) && body.sentenceId !== null && body.sentenceId !== ''
        ? Number(body.sentenceId) : null;
    const text = typeof body.text === 'string' ? body.text.trim().slice(0, 500) : '';
    if (!sentenceId && !text) return null;
    const note = typeof body.note === 'string' ? body.note.trim().slice(0, 1000) : '';
    return { kind, reason, sentenceId, text, note, userId: userId ?? null, at: now, status: 'open' };
};

// POST /api/report { kind, reason, sentenceId?, text?, note? } (signed in or not)
const saveReport = async (req, res) => {
    const report = buildReport(req.body, req.session?.user?.userId);
    if (!report) return res.status(400).json({ success: false, error: 'Pick a reason' });
    try {
        await getDb().collection('content_reports').insertOne(report);
        console.log(`Content report: ${report.kind} ${report.sentenceId ?? '-'} (${report.reason})`);
        res.json({ success: true });
    } catch (error) {
        console.error('Content report failed:', error);
        res.status(500).json({ success: false, error: 'Could not send that. Please try again.' });
    }
};

// GET /api/admin/reports: the latest reports for the admin Surveys tab.
const listReports = async (req, res) => {
    try {
        const rows = await getDb().collection('content_reports').find({}).sort({ at: -1 }).limit(50).toArray();
        res.json({
            success: true,
            open: rows.filter((r) => r.status === 'open').length,
            reports: rows.map(({ _id, ...r }) => r),
        });
    } catch (error) {
        console.error('Admin reports failed:', error);
        res.status(500).json({ success: false, error: 'Failed to load reports' });
    }
};

module.exports = { saveReport, listReports, buildReport, REASONS };
