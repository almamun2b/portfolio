import { describe, expect, it } from "vitest";
import { sanitizePostHtml } from "@/server/core/rich-text";
import {
  parsePost,
  readPosts,
  splitFolder,
} from "../../scripts/blog/post-file";
import { renderPost } from "../../scripts/blog/render";

const picture = (name: string) =>
  name === "gone.png" ? null : `data:image/png;base64,${name}`;
const render = (markdown: string) =>
  renderPost(markdown, { cover: "cover.png", picture });

describe("a post on its way to the editor", () => {
  it("leaves out the cover and the title, which the page shows itself", () => {
    const { html } = render("![Cover](cover.png)\n\n# Title\n\nText\n\n# More");
    expect(html).toBe("<p>Text</p>\n<h1>More</h1>");
  });

  it("writes checklists the way the editor reads them", () => {
    const { html } = render("- [ ] use `rcptTo`\n- [x] **done**");
    expect(html).toBe(
      '<ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>use <code>rcptTo</code></p></li><li data-type="taskItem" data-checked="true"><p><strong>done</strong></p></li></ul>',
    );
  });

  it("keeps plain lists, line breaks, and tables", () => {
    expect(render("- one\n- two").html).toMatch(/<li>one<\/li>/);
    expect(render("**Q?**\nA.").html).toBe("<p><strong>Q?</strong><br>A.</p>");
    expect(render("| a | b |\n|---|---|\n| 1 | 2 |").html).toContain(
      "<th>a</th>",
    );
  });

  it("uses the editor's names for code languages and escapes code", () => {
    const { html } = render("```js\na < b && '<CRLF>'\n```");
    expect(html).toBe(
      "<pre><code class=\"language-javascript\">a &lt; b &amp;&amp; '&lt;CRLF&gt;'</code></pre>",
    );
    expect(render("```\nx\n```").html).toBe("<pre><code>x</code></pre>");
  });

  it("carries pictures inside the page and reports missing ones", () => {
    const { html, missing } = render(
      'A\n\n![One](one.png)\n\n![Two](two.png "Caption")\n\n![No](gone.png)',
    );
    expect(html).toContain(
      '<img src="data:image/png;base64,one.png" alt="One" data-name="one.png">',
    );
    expect(html).toContain("<figcaption>Caption</figcaption></figure>");
    expect(missing).toEqual(["gone.png"]);
  });
});

describe("the fields above a post", () => {
  it("must match the live form, the folder, and the file", () => {
    const source =
      '---\ntitle: "T"\nslug: other\nlanguage: EN\nsummary: "Long enough to pass."\ncategories: [Backend]\ntags: [email]\ncover: gone.png\ncoverAlt: "A"\nseoTitle: "S"\nseoDescription: "D"\nstatus: DRAFT\n---\n\nText\n';
    const { problems } = parsePost(source, "mine", "BN", picture);
    expect(problems.join("\n")).toMatch(/title: Enter a title/);
    expect(problems.join("\n")).toMatch(/slug: must be the folder's name/);
    expect(problems.join("\n")).toMatch(/language: must be BN in post\.bn\.md/);
    expect(problems.join("\n")).toMatch(/Cover not found: gone\.png/);
  });

  it("must all be there, and nothing else", () => {
    const { problems } = parsePost(
      "---\nauthor: me\n---\nx",
      "a",
      "EN",
      picture,
    );
    expect(problems.join("\n")).toMatch(/title: /);
    expect(problems.join("\n")).toMatch(/tags: /);
    expect(problems.join("\n")).toMatch(/author/);
  });
});

describe("the folder of a post", () => {
  it("starts with a number that is no part of the slug", () => {
    expect(splitFolder("04-my-post")).toEqual({
      number: "04",
      slug: "my-post",
    });
    expect(splitFolder("my-post")).toEqual({ number: null, slug: "my-post" });
  });

  it("is numbered from 01 on, with no gap and no number used twice", () => {
    const all = readPosts();
    expect(all.map(({ number }) => number)).toEqual(
      all.map((_, index) => String(index + 1).padStart(2, "0")),
    );
    expect(new Set(all.map(({ slug }) => slug)).size).toBe(all.length);
  });
});

describe("the posts in content/blog", () => {
  // A folder without any copy is a post that hasn't been started.
  const posts = readPosts().filter(({ copies }) => copies.some((c) => c.post));

  it.each(posts.map((post) => [post.slug, post] as const))(
    "%s is ready in both languages",
    (_slug, { copies }) => {
      for (const { language, post } of copies) {
        expect(post, language).not.toBeNull();
        expect(post?.problems, language).toEqual([]);
        // Saving on the live site must not lose a checklist, table, or code.
        const saved = sanitizePostHtml(post?.html ?? "");
        for (const tag of ["<table", "<pre", "<h2", 'data-type="taskItem"']) {
          expect(saved.split(tag).length, `${language} ${tag}`).toBe(
            post?.html.split(tag).length,
          );
        }
      }
    },
  );
});
