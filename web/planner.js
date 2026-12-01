export const defaultBudget = 25;

let calendarFormatter;
let calendarTimeZone;

export function localDay(now = new Date(), timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  // Resolve the current system zone each time so a device setting change takes effect.
  if (!calendarFormatter || calendarTimeZone !== timeZone) {
    calendarFormatter = new Intl.DateTimeFormat('en', {
      calendar: 'iso8601', numberingSystem: 'latn', timeZone,
      year: 'numeric', month: '2-digit', day: 'numeric',
    });
    calendarTimeZone = timeZone;
  }
  const parts = calendarFormatter.formatToParts(now);
  const { year, month, day } = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return { date: `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`, timeZone };
}

export function newRoutine() {
  return { settings: null, book: null, nextBookId: 1, plans: {} };
}

export function savePreferences(routine, { budget, title, page }) {
  routine.settings = { budget };
  if (!title) {
    routine.book = null;
    return;
  }
  if (routine.book?.title === title) {
    routine.book.page = page ?? routine.book.page;
    return;
  }
  routine.book = { id: routine.nextBookId++, title, page };
}

export function ensurePlan(routine, day) {
  for (const [savedDate, saved] of Object.entries(routine.plans)) {
    const date = savedDate.replace(/-(\d)$/, '-0$1');
    if (date === savedDate) continue;
    const current = routine.plans[date];
    const plan = { ...saved, ...current, date };
    if (saved.readStories && current?.readStories) {
      plan.readStories = { ...saved.readStories, ...current.readStories };
    }
    routine.plans[date] = plan;
    delete routine.plans[savedDate];
  }
  if (!routine.settings || routine.plans[day.date]?.reading) return;
  const { budget } = routine.settings;
  routine.plans[day.date] = {
    ...day,
    ...routine.plans[day.date],
    budget,
    reading: { minutes: budget >= 10 ? 10 : 5, status: 'pending', book: null, outcome: null },
  };
}

export function updateReading(routine, date, action) {
  const reading = routine.plans[date]?.reading;
  if (!reading) return;
  const open = reading.status === 'pending' || reading.status === 'started';

  switch (action.type) {
    case 'estimate':
      if (open) reading.minutes = action.minutes;
      break;
    case 'start':
      if (reading.status === 'pending' && routine.book) {
        reading.book = { ...routine.book };
        reading.startPage = routine.book.page;
        reading.status = 'started';
      }
      break;
    case 'finish': {
      if (reading.status !== 'started') return;
      const currentBook = routine.book?.id === reading.book.id ? routine.book : null;
      const page = action.page ?? (currentBook ? currentBook.page : reading.book.page);
      const startPage = Object.hasOwn(reading, 'startPage') ? reading.startPage : reading.book.page;
      reading.startPage = startPage;
      reading.book.page = page;
      if (currentBook) currentBook.page = page;
      reading.outcome = { minutes: action.minutes, page };
      if (startPage != null && page > startPage) reading.outcome.pages = page - startPage;
      reading.status = 'completed';
      break;
    }
    case 'skip':
      if (open) reading.status = 'skipped';
      break;
    case 'undo':
      if (reading.status === 'completed' || reading.status === 'skipped') {
        if (reading.status === 'completed' && !Object.hasOwn(reading, 'startPage')) reading.startPage = null;
        reading.status = reading.book ? 'started' : 'pending';
        reading.outcome = null;
      }
      break;
  }
}

export function recentPlans(routine, date) {
  const earliest = new Date(`${date}T00:00:00Z`);
  earliest.setUTCDate(earliest.getUTCDate() - 6);
  const first = earliest.toISOString().slice(0, 10);
  return Object.keys(routine.plans).sort().reverse()
    .filter((key) => key >= first && key <= date)
    .map((key) => routine.plans[key]);
}
