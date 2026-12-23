/** The `<style>` that filters a list until CategoryFilter takes over. */
export const FILTER_STYLE_ID = "filter-init";

/**
 * Runs in the root layout before anything is drawn. The lists are static HTML
 * with every item in it, so a reload of `?category=…` would show them all and
 * then hide some. This hides them from the start, but only in a list that has
 * the category. The slug's pattern keeps anything else out of the CSS.
 */
export const FILTER_INIT_SCRIPT = `try{var c=new URLSearchParams(location.search).get("category");if(c&&/^[a-z0-9-]+$/.test(c)){var s=document.createElement("style"),m='[data-categories~="'+c+'"]';s.id="${FILTER_STYLE_ID}";s.textContent="[data-filter]:has(>"+m+")>:not("+m+"){display:none}";document.head.append(s)}}catch(e){}`;
