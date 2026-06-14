import { describe, it, expect } from "vitest";
import { classifyError, formatBytes, isVideo, shorten } from "../lib/utils";

describe("classifyError", () => {
  it("classifies user-rejected errors", () => {
    expect(classifyError(new Error("User rejected the request"))).toMatchObject({ kind: "rejected" });
    expect(classifyError(new Error("Transaction denied"))).toMatchObject({ kind: "rejected" });
    expect(classifyError(new Error("user cancelled"))).toMatchObject({ kind: "rejected" });
    expect(classifyError("Rejected by wallet")).toMatchObject({ kind: "rejected" });
  });

  it("returns fixed message for rejected errors", () => {
    const { message } = classifyError(new Error("user rejected"));
    expect(message).toBe("Transaction rejected in wallet.");
  });

  it("classifies funding errors", () => {
    expect(classifyError(new Error("Insufficient balance"))).toMatchObject({ kind: "funding" });
    expect(classifyError(new Error("out of gas"))).toMatchObject({ kind: "funding" });
    expect(classifyError(new Error("EINSUFFICIENT_BALANCE"))).toMatchObject({ kind: "funding" });
    expect(classifyError(new Error("balance too low"))).toMatchObject({ kind: "funding" });
  });

  it("classifies unknown errors as generic", () => {
    expect(classifyError(new Error("Network timeout"))).toMatchObject({ kind: "generic" });
    expect(classifyError(new Error("something went wrong"))).toMatchObject({ kind: "generic" });
  });

  it("extracts message from Error objects", () => {
    const { message } = classifyError(new Error("Network timeout"));
    expect(message).toBe("Network timeout");
  });

  it("stringifies non-Error values", () => {
    const { message, kind } = classifyError("plain string error");
    expect(message).toBe("plain string error");
    expect(kind).toBe("generic");
  });
});

describe("formatBytes", () => {
  it("formats bytes under 1 KB", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1)).toBe("1 B");
    expect(formatBytes(1023)).toBe("1023 B");
  });

  it("formats kilobytes", () => {
    expect(formatBytes(1024)).toBe("1.0 KB");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(1024 * 1024 - 1)).toBe("1024.0 KB");
  });

  it("formats megabytes", () => {
    expect(formatBytes(1024 * 1024)).toBe("1.0 MB");
    expect(formatBytes(1024 * 1024 * 2.5)).toBe("2.5 MB");
    expect(formatBytes(1024 * 1024 * 100)).toBe("100.0 MB");
  });
});

describe("isVideo", () => {
  it("recognises common video extensions", () => {
    expect(isVideo("movie.mp4")).toBe(true);
    expect(isVideo("clip.webm")).toBe(true);
    expect(isVideo("recording.mov")).toBe(true);
    expect(isVideo("film.mkv")).toBe(true);
    expect(isVideo("video.avi")).toBe(true);
  });

  it("is case-insensitive", () => {
    expect(isVideo("MOVIE.MP4")).toBe(true);
    expect(isVideo("Clip.WebM")).toBe(true);
  });

  it("rejects non-video files", () => {
    expect(isVideo("photo.jpg")).toBe(false);
    expect(isVideo("document.pdf")).toBe(false);
    expect(isVideo("archive.zip")).toBe(false);
    expect(isVideo("audio.mp3")).toBe(false);
    expect(isVideo("noextension")).toBe(false);
  });

  it("requires the extension to be at the end", () => {
    expect(isVideo("mp4.jpg")).toBe(false);
    expect(isVideo("my.mp4.bak")).toBe(false);
  });
});

describe("shorten", () => {
  it("shows first 6 and last 4 characters", () => {
    expect(shorten("0x1234567890abcdef")).toBe("0x1234…cdef");
  });

  it("joins with an ellipsis character", () => {
    const result = shorten("abcdefghijklmnopqrst");
    expect(result).toBe("abcdef…qrst");
  });
});
