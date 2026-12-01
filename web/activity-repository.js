import { mergeActivity } from './activity.js';

function dateKeys(date) {
  const legacy = date.replace(/-0([1-9])$/, '-$1');
  return legacy === date ? [date] : [legacy, date];
}

export function activityRepository(database) {
  const key = (date, id) => ['activity', date, id];

  function run(mode, operation) {
    return new Promise((resolve, reject) => {
      const transaction = database.transaction('routine', mode);
      const result = operation(transaction.objectStore('routine'));
      transaction.oncomplete = () => resolve(result?.());
      transaction.onabort = () => reject(transaction.error ?? new Error('Activity storage unavailable'));
    });
  }

  return {
    day(date) {
      return run('readonly', store => {
        const days = dateKeys(date).map(day => store.getAll(IDBKeyRange.bound(key(day, ''), key(day, []))));
        return () => {
          if (days.length === 1) return days[0].result;
          const entries = new Map();
          for (const request of days) {
            for (const entry of request.result) {
              const previous = entries.get(entry.id);
              entries.set(entry.id, previous ? mergeActivity(previous, entry) : { ...entry, date });
            }
          }
          return [...entries.values()];
        };
      });
    },
    record(entries) {
      return run('readwrite', store => {
        for (const entry of entries) {
          const id = key(entry.date, entry.id);
          const previous = store.get(id);
          previous.onsuccess = () => store.put(mergeActivity(previous.result, entry), id);
        }
      });
    },
    add(entry) {
      return run('readwrite', store => {
        const request = store.add(entry, key(entry.date, entry.id));
        return () => request.result;
      });
    },
    remove(date, id) {
      return run('readwrite', store => {
        for (const day of dateKeys(date)) {
          const entryKey = key(day, id);
          const record = store.get(entryKey);
          record.onsuccess = () => { if (record.result?.manual) store.delete(entryKey); };
        }
      });
    },
  };
}
