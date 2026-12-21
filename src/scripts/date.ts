// short dates for the guestbook, home's ticker and the footer. en-GB writes
// september as "Sept" where every other month gets three letters, so it's
// cut back to "Sep" to keep the columns even
export const shortDate = (iso: string | Date, year = true) =>
  new Date(iso)
    .toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(year && { year: 'numeric' }), timeZone: 'UTC' })
    .replace('Sept', 'Sep');
