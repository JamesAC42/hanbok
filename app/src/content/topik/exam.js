// The test itself: 2027 dates, sections and pass marks for /topik. The dates are from the
// 2027 plan the Ministry of Education published in autumn 2026, checked against four published copies. Update once a year.
export const EXAM_YEAR = 2027;
export const DATES_CHECKED = 'January 2, 2027';

export const SITTINGS = [
    { name: '110th TOPIK', type: 'Paper', day: 'Jan 10', iso: '2027-01-10', results: 'Feb 4', register: 'Closed', abroad: false },
    { name: '17th TOPIK IBT', type: 'Computer', day: 'Feb 20', iso: '2027-02-20', results: 'Mar 12', register: 'Closed', abroad: false },
    { name: '18th TOPIK IBT', type: 'Computer', day: 'Mar 20', iso: '2027-03-20', results: 'Apr 9', register: 'Jan 12 to 18', abroad: true },
    { name: '111th TOPIK', type: 'Paper', day: 'Apr 11 (abroad Apr 10 or 11)', iso: '2027-04-10', results: 'May 31', register: 'Jan 26 to Feb 1', abroad: true },
    { name: '112th TOPIK', type: 'Paper', day: 'May 16 (abroad May 15 or 16)', iso: '2027-05-15', results: 'Jun 24', register: 'Mar 9 to 15', abroad: true },
    { name: '19th TOPIK IBT', type: 'Computer', day: 'Jun 12', iso: '2027-06-12', results: 'Jul 2', register: 'Apr 6 to 12', abroad: true },
    { name: '113th TOPIK', type: 'Paper', day: 'Jul 4 (abroad Jul 3 or 4)', iso: '2027-07-03', results: 'Aug 12', register: 'Apr 20 to 26', abroad: true },
    { name: '20th TOPIK IBT', type: 'Computer', day: 'Aug 28', iso: '2027-08-28', results: 'Sep 17', register: 'Jul 6 to 12', abroad: true },
    { name: '114th TOPIK', type: 'Paper', day: 'Oct 17 (abroad Oct 16 or 17)', iso: '2027-10-16', results: 'Dec 9', register: 'Aug 3 to 9', abroad: true },
    { name: '21st TOPIK IBT', type: 'Computer', day: 'Oct 23', iso: '2027-10-23', results: 'Nov 12', register: 'Aug 17 to 23', abroad: true },
    { name: '115th TOPIK', type: 'Paper', day: 'Nov 14', iso: '2027-11-14', results: 'Dec 23', register: 'Aug 31 to Sep 6', abroad: true },
    { name: '22nd TOPIK IBT', type: 'Computer', day: 'Nov 27', iso: '2027-11-27', results: 'Dec 17', register: 'Sep 21 to 27', abroad: true },
];

export const upcomingSittings = (today = new Date()) => {
    const day = today.toISOString().slice(0, 10);
    return SITTINGS.filter((s) => s.iso >= day);
};

// Paper test. Level = total score.
export const SECTIONS = [
    { exam: 'TOPIK I', levels: '1 and 2', parts: 'Listening: 30 questions, 40 minutes. Reading: 40 questions, 60 minutes.', total: 200 },
    { exam: 'TOPIK II', levels: '3 to 6', parts: 'Listening: 50 questions, 60 minutes. Writing: 4 questions, 50 minutes. Reading: 50 questions, 70 minutes.', total: 300 },
];
export const PASS_MARKS = [
    { level: 1, exam: 'TOPIK I', score: 80 }, { level: 2, exam: 'TOPIK I', score: 140 },
    { level: 3, exam: 'TOPIK II', score: 120 }, { level: 4, exam: 'TOPIK II', score: 150 },
    { level: 5, exam: 'TOPIK II', score: 190 }, { level: 6, exam: 'TOPIK II', score: 230 },
];
