import { describe, expect, it } from "vitest";
import { GOOGLE_MESSAGES, googleEnabled, googleErrorMessage } from "./google";

const q = (s: string) => new URLSearchParams(s);

describe("googleEnabled", () => {
  it("chỉ bật khi đúng '1'", () => {
    expect(googleEnabled("1")).toBe(true);
    // Không truyền undefined: khi đó hàm lấy mặc định từ env (CI đặt NEXT_PUBLIC_AUTH_GOOGLE=1).
    for (const v of ["", "0", "true", "yes"]) expect(googleEnabled(v)).toBe(false);
  });
});

describe("googleErrorMessage", () => {
  it("hủy ở màn Google", () => {
    expect(googleErrorMessage(q("loi=google-huy"))).toBe(GOOGLE_MESSAGES.cancelled);
    expect(googleErrorMessage(q("error=access_denied&error_description=User+denied"))).toBe(GOOGLE_MESSAGES.cancelled);
  });
  it("lỗi khác", () => {
    expect(googleErrorMessage(q("loi=google"))).toBe(GOOGLE_MESSAGES.failed);
    expect(googleErrorMessage(q("error=server_error&error_description=<b>x</b>"))).toBe(GOOGLE_MESSAGES.failed);
  });
  it("không có lỗi Google thì rỗng, không lẫn lỗi khác", () => {
    expect(googleErrorMessage(q(""))).toBe("");
    expect(googleErrorMessage(q("loi=xac-nhan"))).toBe("");
  });
});
