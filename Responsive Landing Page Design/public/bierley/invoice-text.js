const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

// A first guess for the owner to check. Blank is better than wrong.
export function guess(text, known = []) {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean), out = {};
  const low = text.toLowerCase();
  out.supplier = [...new Set([...known, 'Booker', 'Bestway', 'Parfetts', 'Dhamecha', 'Costco'])].find(k => k.length > 2 && low.includes(k.toLowerCase()))
    || lines.slice(0, 5).find(l => /\b(ltd|limited|plc|wholesale|foods?|bakery|dairy|supplies)\b/i.test(l))?.slice(0, 60) || '';
  out.number = /inv(?:oice)?\s*(?:no|number|num|#)\.?\s*[:#]?\s*([A-Z0-9][A-Z0-9/-]{2,19})/i.exec(text)?.[1] || '';
  const dateIn = l => {
    let m = /\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4}|\d{2})\b/.exec(l), d, mo, y;
    if (m) [, d, mo, y] = m.map(Number);
    else if ((m = /\b(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3})[a-z]*\.?,?\s+(\d{4})\b/i.exec(l))) { d = +m[1]; mo = MONTHS.indexOf(m[2].toLowerCase()) + 1; y = +m[3]; } else return '';
    if (y < 100) y += 2000;
    const iso = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`, x = new Date(iso + 'T12:00:00Z');
    return !isNaN(x) && x.toISOString().startsWith(iso) ? iso : '';
  };
  const due = lines.find(l => /\b(due|pay by|payable)\b/i.test(l) && dateIn(l));
  out.due_date = due ? dateIn(due) : '';
  out.date = dateIn(lines.find(l => l !== due && /date|tax point/i.test(l) && dateIn(l)) || lines.find(l => l !== due && dateIn(l)) || '');
  const money = l => [...l.matchAll(/(\d{1,3}(?:,\d{3})+|\d+)[.](\d{2})\b/g)].map(m => +(m[1].replace(/,/g, '') + '.' + m[2]));
  const last = re => { const l = lines.filter(l => re.test(l) && money(l).length).pop(); return l ? money(l).pop().toFixed(2) : ''; };
  out.total = last(/(amount|balance|total)\s*(now\s*)?(due|payable)|grand total|invoice total|total\s*(inc|to pay)/i) || last(/^(?!.*(sub|vat|net|goods)).*\btotal\b/i);
  out.vat = last(/\b(total vat|vat total|vat amount)\b/i) || last(/^vat\b(?!.*(no|reg|number))/i);
  return out;
}
