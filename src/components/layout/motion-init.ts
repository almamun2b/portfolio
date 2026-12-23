// Not in motion-toggle.tsx: the root layout can't read a string out of a
// "use client" file.

/** localStorage key of the visitor's choice. */
export const MOTION_KEY = "motion";

/** Runs before anything is drawn (root layout), so a paused page never animates. */
export const MOTION_INIT_SCRIPT = `try{if(localStorage.getItem("${MOTION_KEY}")==="paused")document.documentElement.dataset.motion="paused"}catch(e){}`;
