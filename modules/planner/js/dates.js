/* Planner Maker: calendar maths in UTC (no time-zone drift). */
(() => {
  const CBB = (window.CBB = window.CBB || {});
  const P = (CBB.Planner = CBB.Planner || {});
  const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const DAYS = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
  const D = (y, m, d) => new Date(Date.UTC(y, m, d));
  const addDays = (dt, n) => new Date(dt.getTime() + n * 86400000);
  const daysInMonth = (y, m) => D(y, m + 1, 0).getUTCDate();
  const isLeap = y => daysInMonth(y, 1) === 29;
  const daysInYear = y => isLeap(y) ? 366 : 365;
  const dayOfYear = dt => Math.round((dt - D(dt.getUTCFullYear(), 0, 1)) / 86400000) + 1;
  const short = dt => MONTHS[dt.getUTCMonth()].slice(0, 3) + " " + dt.getUTCDate();
  const long = dt => `${MONTHS[dt.getUTCMonth()]} ${dt.getUTCDate()}, ${dt.getUTCFullYear()}`;
  const dowOrder = ws => Array.from({ length: 7 }, (_, i) => (ws + i) % 7);

  /* Month grid: rows of 7 cells (day number or 0). */
  function monthGrid(y, m, ws) {
    const first = (D(y, m, 1).getUTCDay() - ws + 7) % 7, n = daysInMonth(y, m);
    const cells = Array(first).fill(0);
    for (let d = 1; d <= n; d++) cells.push(d);
    while (cells.length % 7) cells.push(0);
    const rows = [];
    for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
    return rows;
  }

  /* Weeks touching the year. Each week belongs to the month of its first day,
     except the opening week, which belongs to January. */
  function weeks(y, ws) {
    let start = D(y, 0, 1);
    while (start.getUTCDay() !== ws) start = addDays(start, -1);
    const out = [], end = D(y, 11, 31);
    let n = 1;
    for (; start <= end; start = addDays(start, 7), n++) {
      const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
      const inYear = days.filter(dt => dt.getUTCFullYear() === y);
      out.push({ n, start, end: days[6], days, inYear, month: inYear[0].getUTCMonth() === 0 && n === 1 ? 0 : start.getUTCFullYear() < y ? 0 : start.getUTCMonth() });
    }
    return out;
  }

  P.Dates = { MONTHS, DAYS, D, addDays, daysInMonth, isLeap, daysInYear, dayOfYear, short, long, dowOrder, monthGrid, weeks };
})();
