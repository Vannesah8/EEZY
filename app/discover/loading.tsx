import s from "./discover.module.css";
export default function Loading(){return <main className={s.page} aria-busy="true" aria-label="Loading discovery"><section className={s.intro}><div><p className={s.eyebrow}>THE BEAUTY EDIT</p><h1>Find a beauty professional.</h1><p>Loading discovery…</p></div></section><div className={s.skeleton}/></main>}
