/** The `<style>` that filters a list until CategoryFilter takes over. */
export const FILTER_STYLE_ID = "filter-init";

/**
 * Runs in the root layout before anything is drawn. The lists are static HTML
 * with every item in it, so a reload of `?category=…` or `?page=…` would show
 * the wrong ones first. This picks the right ones from the start, but only in a
 * list that has them. A list with pages (`data-paged`) starts on page 1
 * through globals.css; `data-list-view` turns that off. The patterns keep
 * anything else out of the CSS.
 */
export const FILTER_INIT_SCRIPT = `try{var q=new URLSearchParams(location.search),c=q.get("category"),p=q.get("page");c=c&&/^[a-z0-9-]+$/.test(c)?c:"";p=p&&/^[1-9][0-9]{0,3}$/.test(p)?p:"1";if(c||p!=="1"){var s=document.createElement("style"),r=function(l,m){return l+":has(>"+m+")>:not("+m+"){display:none}"};s.id="${FILTER_STYLE_ID}";s.textContent=r("[data-paged]",'[data-pages~="'+(c||"all")+"-"+p+'"]')+(c?r("[data-filter]:not([data-paged])",'[data-categories~="'+c+'"]'):"");document.head.append(s);document.documentElement.dataset.listView=""}}catch(e){}`;
