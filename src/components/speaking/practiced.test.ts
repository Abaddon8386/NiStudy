import { describe, expect, it } from "vitest";
import { parsePracticed, practicedKey } from "./practiced";

describe("parsePracticed", () => {
  it("đọc dãy hợp lệ, bỏ trùng và sắp tăng dần", () => {
    expect(parsePracticed("[3,1,1,2]")).toEqual([1, 2, 3]);
  });
  it("sai dạng thì rỗng", () => {
    expect(parsePracticed(null)).toEqual([]);
    expect(parsePracticed("abc")).toEqual([]);
    expect(parsePracticed('{"a":1}')).toEqual([]);
    expect(parsePracticed('[1,"x",-2,1.5,4]')).toEqual([1, 4]);
  });
  it("khóa theo người dùng và bài", () => {
    expect(practicedKey("u1", "b1")).not.toBe(practicedKey("u2", "b1"));
  });
});
