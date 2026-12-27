import { deviceFont, fontOf, SITE_FONTS } from "@/lib/rich-text/fonts";
import { highlightCode } from "@/lib/rich-text/highlight-html";
import { sideFor } from "@/lib/rich-text/media-size";
import { describe, expect, it } from "vitest";
import { wrapTables } from "@/lib/rich-text/tables";
import {
  htmlToText,
  readingMinutes,
  resizeMedia,
  sanitizePostHtml,
} from "@/server/core/rich-text";

describe("resizeMedia", () => {
  const picture = (src: string, width: number, height: number) =>
    `<img src="${src}" alt="A" width="${String(width)}" height="${String(height)}" style="width: ${String(width)}px; aspect-ratio: ${String(width)} / ${String(height)}" />`;

  it("keeps the width an author chose and follows the new file's shape", () => {
    const html = `${picture("/media/a.png", 600, 400)}<p>x</p>${picture("/media/b.png", 600, 400)}`;
    const next = resizeMedia(html, "/media/a.png", { width: 800, height: 800 });
    expect(next).toBe(
      `${picture("/media/a.png", 600, 600)}<p>x</p>${picture("/media/b.png", 600, 400)}`,
    );
    // Still what the sanitizer would write.
    expect(sanitizePostHtml(next)).toContain('height="600"');
  });

  it("leaves a picture without a size alone", () => {
    const html = '<img src="/media/a.png" alt="A" />';
    expect(resizeMedia(html, "/media/a.png", { width: 8, height: 4 })).toBe(
      html,
    );
  });
});

describe("sanitizePostHtml", () => {
  it("keeps what the editor can produce", () => {
    const html =
      '<h2>Title</h2><p>Some <strong>bold</strong>, <em>italic</em> and <code>code</code>.</p><ul><li>one</li></ul><blockquote>quote</blockquote><pre><code class="language-ts">const a = 1;</code></pre><hr>';
    const out = sanitizePostHtml(html);
    expect(out).toContain("<h2>Title</h2>");
    expect(out).toContain("<strong>bold</strong>");
    expect(out).toContain("<ul><li>one</li></ul>");
    expect(out).toContain('<code class="language-ts">');
    expect(out).toContain("<hr />");
  });

  it("removes scripts, handlers, iframes, and styles", () => {
    const out = sanitizePostHtml(
      '<p onclick="x()">hi</p><script>alert(1)</script><iframe src="https://evil.test"></iframe><img src="https://a.test/x.png" onerror="alert(1)" style="x:y">',
    );
    expect(out).not.toMatch(/script|iframe|onclick|onerror|style/i);
    expect(out).toContain("<p>hi</p>");
    expect(out).toContain('<img src="https://a.test/x.png" />');
  });

  it("drops javascript: and data: URLs", () => {
    const out = sanitizePostHtml(
      '<a href="javascript:alert(1)">x</a><a href="data:text/html;base64,AAAA">y</a><img src="data:image/png;base64,AAAA"><img src="http://insecure.test/a.png">',
    );
    expect(out).not.toMatch(/javascript:|data:|http:\/\/insecure/);
  });

  it("opens a link in a new window only when the author chose that", () => {
    const here = sanitizePostHtml('<a href="https://example.com">x</a>');
    expect(here).not.toContain("target");
    expect(here).toContain('rel="noopener noreferrer"');
    const away = sanitizePostHtml(
      '<a href="https://example.com" target="_blank" title=" Docs ">x</a>',
    );
    expect(away).toContain('target="_blank"');
    expect(away).toContain('title="Docs"');
    expect(away).toContain('rel="noopener noreferrer"');
    expect(
      sanitizePostHtml('<a href="/contact" target="evil" title=" ">x</a>'),
    ).toBe('<a href="/contact" rel="noopener">x</a>');
  });

  it("keeps a phone link", () => {
    expect(sanitizePostHtml('<a href="tel:+8801">x</a>')).toContain(
      'href="tel:+8801"',
    );
  });

  it("is stable: sanitizing twice changes nothing", () => {
    const once = sanitizePostHtml(
      '<p>a <a href="https://example.com">b</a></p><img src="https://a.test/x.png" alt="x">',
    );
    expect(sanitizePostHtml(once)).toBe(once);
  });

  it("preserves extended editor blocks and safe inline styles", () => {
    const html =
      '<h1>Main</h1><p class="lede" style="text-align:center">Intro</p><div class="callout" data-icon="info"><p>Note <mark>hi</mark> <span style="font-size:20px">big</span> <sub>2</sub> <sup>3</sup></p></div><ul data-type="taskList"><li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked /></label><div><p>Done</p></div></li></ul><table><tbody><tr><th>Col</th><td>Val</td></tr></tbody></table>';
    const out = sanitizePostHtml(html);
    expect(out).toContain("<h1>Main</h1>");
    expect(out).toContain('class="lede"');
    expect(out).toContain("text-align:center");
    expect(out).toContain('class="callout"');
    expect(out).toContain("<mark>hi</mark>");
    expect(out).toContain("font-size:20px");
    expect(out).toContain('data-type="taskList"');
    expect(out).toContain("<table>");
  });

  it("makes a code block focusable so it can be scrolled from the keyboard", () => {
    const out = sanitizePostHtml(
      '<pre tabindex="-1" onfocus="x()"><code class="language-ts">a</code></pre>',
    );
    expect(out).toBe(
      '<pre tabindex="0"><code class="language-ts">a</code></pre>',
    );
    expect(sanitizePostHtml(out)).toBe(out);
  });

  it("gives every checklist box a name, makes it read-only, and drops other inputs' attributes", () => {
    const out = sanitizePostHtml(
      '<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked onclick="x()" name="a" /></label><div><p>Done</p></div></li><li data-type="taskItem" data-checked="false"><label><input type="checkbox" /></label><div><p>Open</p></div></li></ul><input type="text" value="x" />',
    );
    expect(out).toContain(
      '<input type="checkbox" disabled checked aria-label="Done" />',
    );
    expect(out).toContain(
      '<input type="checkbox" disabled aria-label="Not done" />',
    );
    expect(out).not.toMatch(/onclick|name=|value=|type="text"/);
    expect(sanitizePostHtml(out)).toBe(out);
  });
});

describe("sanitizePostHtml media from a web address", () => {
  const YT = "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ";

  it("keeps an image block, its description and its caption", () => {
    const out = sanitizePostHtml(
      '<figure data-kind="mediaImage" data-src="x" data-mediaid=""><img src="https://a.test/x.png" alt="A red kite"><figcaption>Kite day</figcaption></figure>',
    );
    expect(out).toContain('<figure data-kind="mediaImage">');
    expect(out).toContain(
      '<img src="https://a.test/x.png" alt="A red kite" />',
    );
    expect(out).toContain("<figcaption>Kite day</figcaption>");
    expect(out).not.toContain("data-src");
    expect(out).not.toContain("data-mediaid");
  });

  it("drops an unknown data-kind value", () => {
    const out = sanitizePostHtml('<figure data-kind="evil"><p>x</p></figure>');
    expect(out).not.toContain("evil");
    expect(out).not.toContain('data-kind="');
  });

  it("keeps a YouTube or Vimeo player and fixes how it is sandboxed", () => {
    for (const src of [
      YT,
      "https://player.vimeo.com/video/76979871?h=abcdef1234",
    ]) {
      const out = sanitizePostHtml(
        `<figure data-kind="videoEmbed"><iframe src="${src}" title="Demo" allow="camera; microphone" sandbox="allow-top-navigation" onload="x()"></iframe></figure>`,
      );
      expect(out).toContain(`src="${src}"`);
      expect(out).toContain('title="Demo"');
      expect(out).toContain('loading="lazy"');
      expect(out).toContain(
        'sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"',
      );
      expect(out).toContain(
        'allow="encrypted-media; picture-in-picture; fullscreen"',
      );
      expect(out).not.toMatch(/camera|top-navigation|onload/);
    }
  });

  it("gives a player without a title one, for screen readers", () => {
    expect(sanitizePostHtml(`<iframe src="${YT}"></iframe>`)).toContain(
      'title="Video"',
    );
  });

  it("removes players from other sites and unsafe addresses", () => {
    for (const src of [
      "https://evil.test/embed/x",
      "https://www.youtube-nocookie.com.evil.test/embed/x",
      "http://www.youtube-nocookie.com/embed/x",
      "//www.youtube-nocookie.com/embed/x",
      "/embed/x",
      "javascript:alert(1)",
    ]) {
      expect(sanitizePostHtml(`<iframe src="${src}"></iframe>`)).not.toContain(
        "iframe",
      );
    }
  });

  it("keeps an audio file only over https, with controls and a name", () => {
    const out = sanitizePostHtml(
      '<figure data-kind="audioFile"><audio src="https://a.test/ep.mp3" autoplay onerror="x()"></audio><figcaption>c</figcaption></figure><audio src="http://a.test/ep.mp3"></audio><audio src="javascript:x()"></audio>',
    );
    expect(out).toContain(
      '<audio src="https://a.test/ep.mp3" controls preload="metadata" aria-label="Audio">',
    );
    expect(out).toContain('data-kind="audioFile"');
    expect(out).not.toMatch(/autoplay|onerror|http:|javascript/);
    expect(out.match(/<audio/g)).toHaveLength(1);
  });

  it("keeps a video file only over https", () => {
    const out = sanitizePostHtml(
      '<video src="https://a.test/clip.mp4" autoplay onerror="x()"></video><video src="http://a.test/clip.mp4"></video><video src="javascript:x()"></video>',
    );
    expect(out).toContain(
      '<video src="https://a.test/clip.mp4" controls preload="metadata">',
    );
    expect(out).not.toMatch(/autoplay|onerror|http:|javascript/);
  });

  it("is stable: sanitizing twice changes nothing", () => {
    const once = sanitizePostHtml(
      `<figure data-kind="videoEmbed"><iframe src="${YT}" title="Demo"></iframe><figcaption>c</figcaption></figure><figure data-kind="mediaVideo"><video src="https://a.test/clip.mp4"></video></figure><figure data-kind="audioFile"><audio src="https://a.test/ep.mp3" aria-label="Episode"></audio></figure>`,
    );
    expect(sanitizePostHtml(once)).toBe(once);
  });
});

describe("htmlToText and readingMinutes", () => {
  it("returns plain, decoded, single-spaced text", () => {
    expect(htmlToText("<p>Tom &amp; Jerry</p><p>say  <b>hi</b></p>")).toBe(
      "Tom & Jerry say hi",
    );
  });

  it("never reports less than a minute", () => {
    expect(readingMinutes("")).toBe(1);
    expect(readingMinutes("a few words")).toBe(1);
    expect(readingMinutes(Array(660).fill("word").join(" "))).toBe(3);
  });
});

describe("wrapTables", () => {
  it("boxes every table and nothing written as text", () => {
    const html = sanitizePostHtml(
      '<p>a &lt;table&gt;</p><img src="https://a.test/x.png" alt="<table>"><table><tbody><tr><td>1</td></tr></tbody></table>',
    );
    const out = wrapTables(html);
    expect(out.match(/class="table-scroll"/g)).toHaveLength(1);
    expect(out).toContain('tabindex="0"><table><tbody>');
    expect(out).toContain("</table></div>");
  });
});

describe("files from the media library", () => {
  it.each([
    "/media/public/2026/12/a-1.png",
    "/media/production/public/2026/12/a-1.png",
  ])("keeps an image block from %s", (src) => {
    const html = sanitizePostHtml(
      `<figure data-kind="mediaImage"><img src="${src}" alt="A"></figure>`,
    );
    expect(html).toContain(`src="${src}"`);
    expect(html).toContain('data-kind="mediaImage"');
  });

  it("keeps a library video and rebuilds its attributes", () => {
    const html = sanitizePostHtml(
      '<figure data-kind="mediaVideo"><video src="/media/public/2026/12/a-1.mp4" autoplay onplay="x()"></video></figure>',
    );
    expect(html).toContain('src="/media/public/2026/12/a-1.mp4"');
    expect(html).not.toMatch(/autoplay|onplay/);
  });
});

describe("the size of a picture or video", () => {
  const image = (attrs: string) =>
    sanitizePostHtml(
      `<figure data-kind="mediaImage"><img src="https://x.dev/a.png" alt="a" ${attrs}></figure>`,
    );

  it("keeps width and height and adds the style that scales them", () => {
    const html = image('width="400" height="300"');
    expect(html).toContain('width="400" height="300"');
    expect(html).toMatch(
      /style="width:\s?400px;\s?aspect-ratio:\s?400 \/ 300"/,
    );
  });

  it.each([
    'width="400"',
    'width="5" height="5"',
    'width="99999" height="300"',
    'width="40%" height="300"',
    'style="position:fixed;width:400px"',
  ])("drops a size it can't trust: %s", (attrs) => {
    expect(image(attrs)).not.toMatch(/width=|style=/);
  });

  it("works for videos and players too", () => {
    const html = sanitizePostHtml(
      '<figure data-kind="mediaVideo"><video src="https://x.dev/a.mp4" width="320" height="180"></video></figure>' +
        '<figure data-kind="videoEmbed"><iframe src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ" width="640" height="360"></iframe></figure>',
    );
    expect(html).toContain('width="320" height="180"');
    expect(html).toContain('width="640" height="360"');
  });

  it("finds the other side from the proportions", () => {
    expect(sideFor("width", 400, 16 / 9)).toBe(225);
    expect(sideFor("height", 225, 16 / 9)).toBe(400);
  });
});

describe("the side media stands on", () => {
  it("keeps left and right and nothing else", () => {
    const figure = (align: string) =>
      sanitizePostHtml(
        `<figure data-kind="mediaImage" data-align="${align}"><img src="https://x.dev/a.png" alt="a"></figure>`,
      );
    expect(figure("left")).toContain('data-align="left"');
    expect(figure("right")).toContain('data-align="right"');
    expect(figure("center")).not.toMatch(/data-align=/);
    expect(figure('x" onclick="a()')).not.toMatch(/data-align="x|onclick/);
  });
});

describe("the width of an audio player", () => {
  const audio = (style: string) =>
    sanitizePostHtml(
      `<figure data-kind="audioFile"><audio src="https://x.dev/a.mp3" style="${style}"></audio></figure>`,
    );

  it("is kept", () => {
    expect(audio("width: 320px")).toMatch(/style="width:\s?320px"/);
  });

  it.each(["width: 20px", "width: 50%", "position: fixed", "width: 99999px"])(
    "is dropped when it can't be trusted: %s",
    (style) => {
      expect(audio(style)).not.toContain("style=");
    },
  );
});

describe("the font of a piece of text", () => {
  const span = (font: string) =>
    sanitizePostHtml(`<p><span style="font-family: ${font}">a</span></p>`);

  it("keeps every font the editor can write", () => {
    for (const { stack } of [
      ...SITE_FONTS,
      ...["Georgia", "Noto Sans Bengali", "Courier New"].map(deviceFont),
    ].filter((font) => font !== null)) {
      expect(fontOf(stack)?.stack).toBe(stack);
      expect(span(stack).replaceAll("&#39;", "'")).toContain(stack);
    }
  });

  it.each([
    "Georgia",
    "url(https://evil.test/x)",
    "'A'; position: fixed",
    "var(--secret), serif",
  ])("drops anything else: %s", (font) => {
    expect(fontOf(font)).toBeNull();
    expect(span(font)).not.toContain("style=");
  });

  it("refuses a font name that could leave its quotes", () => {
    expect(deviceFont("A', serif; x: '")).toBeNull();
    expect(deviceFont("")).toBeNull();
  });

  it("falls back to a font of the same sort", () => {
    expect(deviceFont("Georgia")?.stack).toBe("'Georgia', serif");
    expect(deviceFont("Fira Code")?.stack).toMatch(/monospace$/);
    expect(deviceFont("Noto Sans")?.stack).toMatch(/sans-serif$/);
  });
});

describe("styles of the editor's own", () => {
  const keeps = [
    '<p style="line-height:1.5">a</p>',
    '<p style="text-align:justify;line-height:2">a</p>',
    '<h2 data-indent="3">a</h2>',
    '<p dir="rtl">a</p>',
    '<ol style="list-style-type:lower-greek" start="4"><li>a</li></ol>',
    '<ol style="list-style-type:bengali"><li>a</li></ol>',
    '<ul style="list-style-type:square"><li>a</li></ul>',
    '<p><span style="color:var(--ink-red)">a</span></p>',
    '<p><span style="color:#12ab9f">a</span></p>',
    // What the browser makes of a hex colour.
    '<p><span style="color:rgb(18, 171, 159)">a</span></p>',
    '<p><mark style="background-color:var(--mark-yellow)">a</mark></p>',
    '<p><mark style="background-color:#ffff00;color:#000000">a</mark></p>',
  ];
  it.each(keeps)("keeps %s", (html) => {
    expect(sanitizePostHtml(html)).toBe(html);
  });

  it.each([
    '<p style="line-height:99">a</p>',
    '<p style="color:#123456">a</p>',
    '<p data-indent="7" dir="auto">a</p>',
    '<ol style="list-style-type:url(x)" type="a"><li>a</li></ol>',
    '<ul style="list-style-type:decimal"><li>a</li></ul>',
    '<p><span style="color:var(--background)">a</span></p>',
    '<p><span style="color:rgba(1,2,3,0.1);position:fixed">a</span></p>',
    '<p><mark style="background-color:red;color:#123456">a</mark></p>',
  ])("drops what is not on its list: %s", (html) => {
    expect(sanitizePostHtml(html)).not.toMatch(
      /style|data-indent="|dir="|type=/,
    );
  });
});

describe("highlightCode", () => {
  const block = (code: string, language = "javascript") =>
    sanitizePostHtml(
      `<pre><code class="language-${language}">${code}</code></pre>`,
    );

  it("colours a block the way the editor does", () => {
    const out = highlightCode(block('const a = "x"; // hi'));
    expect(out).toContain('<span class="hljs-keyword">const</span>');
    expect(out).toContain('<span class="hljs-comment">// hi</span>');
  });

  it("keeps every character of the code, and keeps it escaped", () => {
    const code = "if (a &lt; b &amp;&amp; c) x = '&amp;lt;b&gt;';\n\n  y();";
    const html = block(code, "typescript");
    const out = highlightCode(html);
    expect(out).not.toBe(html);
    expect(out.replace(/<\/?span[^>]*>/g, "")).toBe(html);
  });

  it("leaves plain text, unknown languages and the text around alone", () => {
    for (const html of [
      block("const a", "plaintext"),
      block("const a", "cobol"),
      sanitizePostHtml("<pre><code>const a</code></pre>"),
      sanitizePostHtml("<p>use <code>const a</code></p>"),
    ])
      expect(highlightCode(html)).toBe(html);
  });
});
