import { describe, expect, it } from "vitest";
import { ownImages, withResponsiveImages } from "@/lib/rich-text/images";

const own = "/media/public/2026/12/a.png";

describe("pictures in a post", () => {
  it("are offered in several sizes and keep their place", () => {
    const html = withResponsiveImages(`<p>x</p><img src="${own}" alt="A" />`, {
      [own]: { width: 1600, height: 900 },
    });
    expect(html).toContain(
      `<img src="${own}" alt="A" width="1600" height="900" srcset="`,
    );
    expect(html).toContain("&amp;w=640&amp;q=75 640w");
    expect(html).not.toContain("3840w");
    expect(html).toContain('sizes="(min-width: 864px) 800px, 92vw"');
    expect(html).toContain('loading="lazy"');
  });

  it("keep the size the author chose", () => {
    const html = withResponsiveImages(
      `<img src="${own}" alt="" width="240" height="150" style="width: 240px">`,
      { [own]: { width: 1600, height: 900 } },
    );
    expect(html.match(/width="/g)).toHaveLength(1);
    expect(html).toContain('sizes="(min-width: 304px) 240px, 92vw"');
  });

  it("of other sites are left alone, and need no lookup", () => {
    const html = '<img src="https://example.com/a.png?x=1&amp;y=2" alt="B">';
    expect(withResponsiveImages(html)).not.toContain("srcset");
    expect(ownImages(`${html}<img src="${own}" alt="">`)).toEqual([own]);
  });
});
