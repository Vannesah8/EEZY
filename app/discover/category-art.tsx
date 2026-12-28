// Original editorial illustrations, not salon listings or portfolio photos.
export default function CategoryArt({category}:{category:string}){
 const stroke={fill:"none",stroke:"currentColor",strokeWidth:1.6,strokeLinecap:"round" as const,strokeLinejoin:"round" as const};
 const paths:Record<string,React.ReactNode>={
 all:<><rect x="17" y="12" width="15" height="15" rx="4"/><rect x="39" y="12" width="15" height="15" rx="4"/><rect x="17" y="34" width="15" height="15" rx="4"/><rect x="39" y="34" width="15" height="15" rx="4"/></>,
 hair:<><path d="M18 49c-4-9-5-22 0-32C24 6 44 6 50 20c4 9 2 21-1 29"/><path d="M24 48c-1-4-2-8-1-12m19 12c2-6 1-12-1-18M19 27c9 0 16-5 19-13 2 7 6 11 12 14"/><path d="M27 34c1 5 4 9 7 9s7-4 8-9M25 31h2m14 0h2"/><path d="M14 52c6-6 12-7 16-8m10 0c6 2 11 4 15 8"/></>,
 nails:<><path d="M18 48c-1-8 0-15 2-21l3-12c1-4 7-3 7 1v9l4-15c1-4 7-3 7 1l-1 16 4-11c2-4 7-2 6 2l-3 15 3-5c2-4 7-1 5 3l-7 17c-3 6-7 10-15 10-6 0-12-3-15-10Z"/><path d="m23 16-1 7 6 1 1-8m6-4-1 7 6 1 1-8m5 7-2 6 5 2 2-6"/><path d="M14 20c3-2 4-4 5-7m-9 1 4 4"/></>,
 lashes:<><path d="M10 34c6-10 16-14 25-14s18 4 27 14c-10 8-17 12-27 12S19 42 10 34Z"/><circle cx="35" cy="33" r="7"/><path d="m14 29-4-9m10 4-2-10m9 7-1-11m9 10V9m9 13 3-10m5 13 5-9m1 14 7-7"/></>,
 makeup:<><path d="M13 49l9-24 9 4-9 24c-1 4-10 1-9-4Z"/><path d="m22 25 2-6c4-9 13-11 18-13 0 8-2 17-10 23"/><rect x="41" y="32" width="15" height="23" rx="3"/><path d="M44 32V19c0-4 6-10 9-11v24m-11 7h13"/></>,
 other:<><path d="M34 53C18 44 12 35 14 25c2-8 12-11 20-2 8-9 18-6 20 2 2 10-4 19-20 28Z"/><path d="M34 7v9m-4-5h8m16 1v8m-4-4h8M11 44v8m-4-4h8"/></>
 };
 return <svg viewBox="0 0 72 64" width="70" height="64" aria-hidden="true" {...stroke}>{paths[category]??paths.other}</svg>;
}
