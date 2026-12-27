import { describe, expect, it } from "vitest";
import { clearedIntent, nextIntent, withoutFilters } from "@/lib/url-intent";

describe("nextIntent", () => {
  it("adds up changes made while the address still shows the old list", () => {
    const search = nextIntent(null, "/users", "page=3", { searchTerm: "foo" });
    expect(search.query).toBe("searchTerm=foo");
    const filter = nextIntent(search, "/users", "page=3", { status: "OFF" });
    expect(filter.query).toBe("searchTerm=foo&status=OFF");
    // The first answer arrived, the second is still on its way.
    const sort = nextIntent(filter, "/users", "searchTerm=foo", {
      sortBy: "name",
    });
    expect(sort.query).toBe("searchTerm=foo&status=OFF&sortBy=name");
  });

  it("starts from the address once it changed otherwise, or on another page", () => {
    const last = nextIntent(null, "/users", "", { searchTerm: "foo" });
    // Back button or "Clear filters".
    expect(nextIntent(last, "/users", "status=ON", { page: "2" }).query).toBe(
      "status=ON&page=2",
    );
    expect(nextIntent(last, "/posts", "", { page: "2" }).query).toBe("page=2");
  });
});

describe("clearing the filters", () => {
  it("keeps the order and the rows per page", () => {
    expect(
      withoutFilters("searchTerm=a&kind=IMAGE&sortBy=name&limit=50&page=3"),
    ).toEqual({ query: "sortBy=name&limit=50", filtered: true });
    expect(withoutFilters("sortBy=name&page=2").filtered).toBe(false);
  });

  it("does not bring an old filter back with the next one", () => {
    const image = nextIntent(null, "/media", "", { kind: "IMAGE" });
    const cleared = clearedIntent(image, "/media", "kind=IMAGE");
    expect(cleared.query).toBe("");
    const unused = nextIntent(cleared, "/media", "", { usage: "UNUSED" });
    expect(unused.query).toBe("usage=UNUSED");
  });

  it("takes a filter that is still on its way along", () => {
    const image = nextIntent(null, "/media", "usage=USED", { kind: "IMAGE" });
    expect(clearedIntent(image, "/media", "usage=USED").query).toBe("");
  });
});
