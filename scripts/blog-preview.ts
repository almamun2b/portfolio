/**
 * Preview of the posts in content/blog, with a button that copies one into the
 * admin's editor:
 *
 *   pnpm blog              http://localhost:4400
 *   pnpm blog --port 5000
 *
 * Files are read again on every reload. Only this computer can open it, and it
 * is no part of the site. How to write and publish: content/blog/README.md.
 */
import { createServer } from "node:http";
import { parseArgs } from "node:util";
import { POST_LANGUAGE, POST_LANGUAGES } from "../src/lib/post-language";
import { indexPage, postPage } from "./blog/pages";
import { readPost, readPosts } from "./blog/post-file";

const { values } = parseArgs({
  options: { port: { type: "string", default: "4400" } },
});
const port = Number(values.port);

function respond(pathname: string): string | null {
  if (pathname === "/") return indexPage(readPosts());
  const [slug = "", tag, ...rest] = pathname.slice(1).split("/");
  const language = POST_LANGUAGES.find((l) => POST_LANGUAGE[l].tag === tag);
  if (!language || rest.length) return null;
  const post = readPost(slug, language);
  if (!post) return null;
  const others = POST_LANGUAGES.filter((l) => l !== language).flatMap(
    (l) => readPost(slug, l) ?? [],
  );
  return postPage(post, others);
}

createServer((request, response) => {
  const { pathname } = new URL(request.url ?? "/", "http://localhost");
  const html = respond(pathname);
  response.writeHead(html ? 200 : 404, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
  });
  response.end(html ?? "Not found");
}).listen(port, "127.0.0.1", () => {
  console.log(`Blog preview: http://localhost:${String(port)}`);
});
