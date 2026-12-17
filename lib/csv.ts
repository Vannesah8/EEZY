// Treat user-supplied spreadsheet text as text, not executable spreadsheet formulas.
export function csvCell(value:string|number|null|undefined){let s=String(value??"");if(typeof value==="string"&&(/^[\t\r\n]/.test(s)||/^\s*[=+\-@]/.test(s)))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
export function csv(rows:(string|number|null|undefined)[][]){return "\uFEFF"+rows.map(row=>row.map(csvCell).join(",")).join("\r\n")+"\r\n"}
export function exportDate(v:string){return /^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+"T00:00:00Z"))&&new Date(v+"T00:00:00Z").toISOString().slice(0,10)===v}
export function nextDay(v:string){return new Date(Date.parse(v+"T00:00:00Z")+86400000).toISOString().slice(0,10)}
export function exportRange(from:string,to:string){return exportDate(from)&&exportDate(to)&&from<=to&&(Date.parse(to)-Date.parse(from))/86400000<=365}
