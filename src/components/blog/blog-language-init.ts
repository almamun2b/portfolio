// Not in language-switch.tsx: the root layout can't read a string out of a
// "use client" file.

/** localStorage key of the language the visitor chose for the blog. */
export const BLOG_LANGUAGE_KEY = "blog-lang";

/**
 * Runs in the root layout before anything is drawn. /blog is one static page
 * with every post in both languages; this picks the copy to show, as
 * <html data-blog-lang>, and globals.css hides the other one. The visitor's own
 * choice comes first, then where they are: Bengali on Bangladesh time, English
 * everywhere else. The time zone is read in the browser, so no page depends on
 * the visitor's IP address and nothing leaves the device.
 */
export const BLOG_LANGUAGE_INIT_SCRIPT = `try{var b=null;try{b=localStorage.getItem("${BLOG_LANGUAGE_KEY}")}catch(e){}if(b!=="bn"&&b!=="en")b=/^Asia\\/(Dhaka|Dacca)$/.test(Intl.DateTimeFormat().resolvedOptions().timeZone)?"bn":"en";document.documentElement.dataset.blogLang=b}catch(e){}`;
