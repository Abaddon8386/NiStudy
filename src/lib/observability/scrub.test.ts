import { describe, expect, it } from "vitest";
import { scrubBreadcrumb, scrubEmails, scrubEvent, stripUrl } from "./scrub";

describe("scrubEmails", () => {
  it("thay email bằng [email], nhiều cái trong một chuỗi", () => {
    expect(scrubEmails("lỗi cho a.b+c@mail.example.co.jp và x@y.vn")).toBe("lỗi cho [email] và [email]");
  });
  it("giữ nguyên chuỗi không có email", () => {
    expect(scrubEmails("Network error @ 10:00, user=42")).toBe("Network error @ 10:00, user=42");
  });
});

describe("stripUrl", () => {
  it("bỏ query và hash của URL tuyệt đối", () => {
    expect(stripUrl("https://x.test/auth/confirm?code=abc&next=/#access_token=t")).toBe("https://x.test/auth/confirm");
  });
  it("bỏ query của đường dẫn tương đối", () => {
    expect(stripUrl("/dat-lai-mat-khau?token_hash=zz")).toBe("/dat-lai-mat-khau");
  });
  it("chỉ hash", () => {
    expect(stripUrl("/a#frag")).toBe("/a");
  });
  it("không có query/hash thì giữ nguyên", () => {
    expect(stripUrl("https://x.test/on-tap")).toBe("https://x.test/on-tap");
  });
});

describe("scrubBreadcrumb", () => {
  it("bỏ breadcrumb console và ui", () => {
    expect(scrubBreadcrumb({ category: "console", message: "pw=hunter2" })).toBeNull();
    expect(scrubBreadcrumb({ category: "ui.click", message: "button#dang-nhap" })).toBeNull();
    expect(scrubBreadcrumb({ category: "ui.input", message: "input[name=email]" })).toBeNull();
    expect(scrubBreadcrumb({ category: "ui" })).toBeNull();
  });
  it("giữ category khác nhưng bắt đầu bằng 'ui' không phải tiền tố ui.", () => {
    expect(scrubBreadcrumb({ category: "uiextra", message: "ok" })).not.toBeNull();
  });
  it("bỏ query/hash của data.url, from, to", () => {
    const out = scrubBreadcrumb({
      category: "fetch",
      data: { url: "https://p.supabase.co/rest/v1/profiles?select=*&user_id=eq.1", status_code: 200 },
    });
    expect(out?.data).toEqual({ url: "https://p.supabase.co/rest/v1/profiles", status_code: 200 });
    const nav = scrubBreadcrumb({ category: "navigation", data: { from: "/a?x=1", to: "/b#h" } });
    expect(nav?.data).toEqual({ from: "/a", to: "/b" });
  });
  it("bỏ email trong message và thân yêu cầu", () => {
    const out = scrubBreadcrumb({ category: "xhr", message: "gửi tới me@x.vn", data: { body: "pw", url: "/a?b=1" } });
    expect(out?.message).toBe("gửi tới [email]");
    expect(out?.data).toEqual({ url: "/a" });
  });
  it("không sửa đối tượng gốc", () => {
    const src = { category: "fetch", data: { url: "/a?b=1" } };
    scrubBreadcrumb(src);
    expect(src.data.url).toBe("/a?b=1");
  });
});

describe("scrubEvent", () => {
  const base = () => ({
    message: "đăng nhập lỗi cho me@x.vn",
    transaction: "/auth/confirm?code=1",
    user: { id: "u1", email: "me@x.vn", ip_address: "1.2.3.4" },
    request: {
      url: "https://x.test/dat-lai-mat-khau?token_hash=zz#access_token=t",
      method: "POST",
      query_string: "token_hash=zz",
      cookies: { "sb-ref-auth-token": "secret" },
      headers: { authorization: "Bearer x", cookie: "a=b" },
      data: { password: "hunter2" },
    },
    exception: { values: [{ type: "Error", value: "bad email me@x.vn" }, { type: "Error" }] },
    breadcrumbs: [
      { category: "console", message: "x" },
      { category: "ui.click", message: "nút" },
      { category: "navigation", data: { from: "/a?x=1", to: "/b?y=2" } },
    ],
  });

  it("xóa user, cookies, headers, data, query_string", () => {
    const out = scrubEvent(base());
    expect(out.user).toBeUndefined();
    expect(out.request).toEqual({ url: "https://x.test/dat-lai-mat-khau", method: "POST" });
  });
  it("làm sạch message, transaction, exception", () => {
    const out = scrubEvent(base());
    expect(out.message).toBe("đăng nhập lỗi cho [email]");
    expect(out.transaction).toBe("/auth/confirm");
    expect(out.exception?.values?.[0]?.value).toBe("bad email [email]");
    expect(out.exception?.values?.[1]).toEqual({ type: "Error" });
  });
  it("lọc breadcrumb trong event", () => {
    const out = scrubEvent(base());
    expect(out.breadcrumbs).toEqual([{ category: "navigation", data: { from: "/a", to: "/b" } }]);
  });
  it("làm sạch logentry.message", () => {
    const out = scrubEvent({ logentry: { message: "x me@y.vn", params: [] } });
    expect(out.logentry?.message).toBe("x [email]");
  });
  it("chịu được event tối thiểu và không sửa đối tượng gốc", () => {
    expect(scrubEvent({})).toEqual({});
    const src = base();
    scrubEvent(src);
    expect(src.user.email).toBe("me@x.vn");
    expect(src.request.headers).toBeDefined();
    expect(src.breadcrumbs).toHaveLength(3);
  });
});

describe("scrubEvent contexts", () => {
  it("bỏ query/hash ở contexts.nextjs.request_path, giữ khóa khác", () => {
    const src = {
      contexts: {
        nextjs: { request_path: "/auth/confirm?token_hash=abc#x", router_kind: "App Router", router_path: "/auth/confirm" },
        os: { name: "Windows" },
      },
    };
    const out = scrubEvent(src);
    expect(out.contexts?.nextjs).toEqual({ request_path: "/auth/confirm", router_kind: "App Router", router_path: "/auth/confirm" });
    expect(out.contexts?.os).toEqual({ name: "Windows" });
    expect((src.contexts.nextjs as { request_path: string }).request_path).toContain("token_hash");
  });
});

describe("scrubEvent extra/tags", () => {
  it("bỏ email ở giá trị chuỗi, bỏ query/hash ở khóa url/path, giữ giá trị không phải chuỗi", () => {
    const src = {
      extra: { note: "lỗi của a@b.vn", page_url: "/dang-nhap?email=a@b.vn#x", count: 3 },
      tags: { who: "x@y.com", route_path: "/doc/1?token=zz" },
    };
    const out = scrubEvent(src);
    expect(out.extra).toEqual({ note: "lỗi của [email]", page_url: "/dang-nhap", count: 3 });
    expect(out.tags).toEqual({ who: "[email]", route_path: "/doc/1" });
    expect(src.extra.note).toContain("a@b.vn");
  });
});
