import { POST_LANGUAGE } from "../../src/lib/post-language";
import type { PostFile, readPosts } from "./post-file";

const escape = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const CSS = `
:root{color-scheme:light dark;--line:light-dark(#d9d6e3,#3a3547);--soft:light-dark(#f4f2f9,#1e1a29);--muted:light-dark(#5b5568,#b1aabf);--accent:light-dark(#5b21b6,#7c3aed);--warn:light-dark(#9a3412,#fdba74)}
*{box-sizing:border-box}
body{margin:0;font:16px/1.75 system-ui,"Noto Sans Bengali",sans-serif;background:light-dark(#fff,#13101b);color:light-dark(#1b1726,#eeebf5)}
main{max-width:48rem;margin:auto;padding:1.5rem 1rem 5rem}
a{color:light-dark(#5b21b6,#c4b5fd)}
.bar{position:sticky;top:0;z-index:1;display:flex;flex-wrap:wrap;gap:.75rem 1.25rem;align-items:center;padding:.75rem 1rem;background:var(--soft);border-bottom:1px solid var(--line)}
.bar nav{display:flex;gap:1rem;margin-right:auto}
button{font:inherit;font-size:.9rem;cursor:pointer;border:1px solid var(--line);border-radius:.6rem;padding:.3rem .8rem;background:var(--soft);color:inherit}
button.main{font-size:1rem;font-weight:600;padding:.5rem 1.2rem;background:var(--accent);border-color:var(--accent);color:#fff}
:is(a,button):focus-visible{outline:2px solid currentColor;outline-offset:2px}
dl{border:1px solid var(--line);border-radius:.8rem;margin:1rem 0 2.5rem}
dl>div{display:grid;grid-template-columns:8.5rem 1fr auto;gap:1rem;align-items:start;padding:.65rem 1rem}
dl>div+div{border-top:1px solid var(--line)}
dt{color:var(--muted)}dd{margin:0;overflow-wrap:anywhere}
@media(max-width:36rem){dl>div{grid-template-columns:1fr auto}dd{grid-column:1/-1;grid-row:2}}
.problems{border:1px solid var(--warn);color:var(--warn);border-radius:.8rem;padding:.75rem 1rem .75rem 2rem}
.note{color:var(--muted)}
img{max-width:100%;height:auto;border-radius:.6rem}
article{border-top:1px solid var(--line);padding-top:1.5rem}
h1,h2,h3{line-height:1.4}
pre{overflow-x:auto;background:var(--soft);border:1px solid var(--line);border-radius:.6rem;padding:.8rem 1rem}
code{font-family:ui-monospace,monospace;font-size:.9em}
:not(pre)>code{background:var(--soft);border-radius:.3rem;padding:.1em .35em}
table{display:block;overflow-x:auto;border-collapse:collapse}th,td{border:1px solid var(--line);padding:.4rem .7rem;text-align:left;vertical-align:top}
ul[data-type=taskList]{list-style:none;padding:0}ul[data-type=taskList] li{display:flex;gap:.6rem}ul[data-type=taskList] li::before{content:"☐"}ul[data-type=taskList] li[data-checked=true]::before{content:"☑"}ul[data-type=taskList] p{margin:0}
`;

// The "copy" event is what puts the page's own HTML on the clipboard as it is;
// navigator.clipboard.write() lets the browser rewrite it first.
const SCRIPT = `
const status=document.getElementById("status");
function put(types){
  const onCopy=(event)=>{event.preventDefault();for(const [type,value] of Object.entries(types))event.clipboardData.setData(type,value)};
  document.addEventListener("copy",onCopy,{once:true});
  const ok=document.execCommand("copy");
  document.removeEventListener("copy",onCopy);
  return ok;
}
document.addEventListener("click",(event)=>{
  const button=event.target.closest("button[data-copy]");
  if(!button)return;
  const article=document.querySelector("article");
  const ok=button.dataset.copy==="post"
    ?put({"text/html":article.innerHTML,"text/plain":article.innerText})
    :put({"text/plain":button.closest("div").querySelector("dd").dataset.value});
  const name=button.dataset.name;
  status.textContent=ok?name+" copied":"The browser refused to copy";
  if(!ok)return;
  const label=button.textContent;
  if(label==="Copied")return;
  button.textContent="Copied";
  setTimeout(()=>{button.textContent=label},1500);
});
`;

const page = (title: string, body: string) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escape(title)}</title><link rel="icon" href="data:,"><style>${CSS}</style></head><body>${body}</body></html>`;

export const postPath = ({
  slug,
  language,
}: Pick<PostFile, "slug" | "language">) =>
  `/${slug}/${POST_LANGUAGE[language].tag}`;

const problemList = (problems: string[]) =>
  problems.length
    ? `<ul class="problems" role="alert">${problems.map((p) => `<li>${escape(p)}</li>`).join("")}</ul>`
    : "";

export function indexPage(posts: ReturnType<typeof readPosts>): string {
  const rows = posts.map(({ number, slug, copies }) => {
    const links = copies.map(({ language, post }) => {
      const { label, tag } = POST_LANGUAGE[language];
      if (!post) return `<li class="note">${label}: not written yet</li>`;
      const count = post.problems.length;
      const fix = count ? ` (${String(count)} to fix)` : "";
      return `<li><a href="${escape(postPath(post))}" lang="${tag}">${escape(post.meta?.title ?? label)}</a>${fix}</li>`;
    });
    return `<h2>${number ? `${number}. ` : ""}${escape(slug)}</h2><ul>${links.join("")}</ul>`;
  });
  return page(
    "Blog posts",
    `<main><h1>Blog posts</h1><p class="note">From content/blog. Open one to copy it into the live editor.</p>${rows.join("") || "<p>No posts yet.</p>"}</main>`,
  );
}

function fields(post: PostFile): string {
  if (!post.meta) return "";
  const { meta, cover } = post;
  const typed: [string, string][] = [
    ["Title", meta.title],
    ["Slug", meta.slug],
    ["Summary", meta.summary],
    ["Cover file", cover?.file ?? meta.cover],
    ["Cover alt text", meta.coverAlt],
    ["SEO title", meta.seoTitle],
    ["SEO description", meta.seoDescription],
    ["Tags (not on this site)", meta.tags.join(", ")],
  ];
  const chosen: [string, string][] = [
    ["Language", POST_LANGUAGE[meta.language].label],
    ["Categories", meta.categories.join(", ")],
    ["Status", meta.status === "DRAFT" ? "Draft" : "Published"],
  ];
  const lang = POST_LANGUAGE[post.language].tag;
  return `<dl>${typed
    .map(
      ([name, value]) =>
        `<div><dt>${name}</dt><dd lang="${lang}" data-value="${escape(value)}">${escape(value)}</dd><button type="button" data-copy="field" data-name="${name}" aria-label="Copy ${name.toLowerCase()}">Copy</button></div>`,
    )
    .join("")}${chosen
    .map(
      ([name, value]) => `<div><dt>${name}</dt><dd>${escape(value)}</dd></div>`,
    )
    .join("")}</dl>`;
}

export function postPage(post: PostFile, others: PostFile[]): string {
  const { tag, label } = POST_LANGUAGE[post.language];
  const title = post.meta?.title ?? post.slug;
  const links = others.map(
    (other) =>
      `<a href="${escape(postPath(other))}" lang="${POST_LANGUAGE[other.language].tag}">${POST_LANGUAGE[other.language].label}</a>`,
  );
  return page(
    title,
    `<header class="bar"><nav aria-label="Posts"><a href="/">All posts</a>${links.join("")}</nav><span id="status" role="status" class="note"></span><button type="button" class="main" data-copy="post" data-name="Blog">Copy blog</button></header>
<main><p class="note">${label}</p><h1 lang="${tag}">${escape(title)}</h1>${problemList(post.problems)}
<p class="note">Copy the fields one by one, then use Copy blog and paste into Post. Pictures in the text are uploaded when you save; the cover you choose by hand.</p>
${fields(post)}${post.cover ? `<p><img src="${post.cover.src}" alt="${escape(post.meta?.coverAlt ?? "")}"></p>` : ""}
<article lang="${tag}">${post.html}</article></main><script>${SCRIPT}</script>`,
  );
}
