import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { VideoPlayer } from "../components/VideoPlayer";

// React 19 registers media error events differently from synthetic events.
// The most reliable approach is to invoke the onError React prop directly via
// the element's internal fiber, which is what the component actually wired up.
function triggerVideoError(video: HTMLVideoElement, overrides: Record<string, unknown> = {}) {
  Object.entries(overrides).forEach(([k, v]) => {
    Object.defineProperty(video, k, { get: () => v, configurable: true });
  });
  const fiberKey = Object.keys(video).find((k) => k.startsWith("__reactFiber"));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const fiber = (video as any)[fiberKey!];
  const onError = (fiber?.pendingProps ?? fiber?.memoizedProps)?.onError;
  act(() => {
    onError?.({ currentTarget: video } as React.SyntheticEvent<HTMLVideoElement>);
  });
}

const defaultProps = {
  blobUrl: "https://api.testnet.shelby.xyz/shelby/v1/blobs/0x123/test.mp4",
  blobName: "test.mp4",
  onClose: vi.fn(),
};

beforeEach(() => {
  Object.assign(navigator, {
    clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
  });
});

describe("VideoPlayer", () => {
  it("renders a video element with the correct src", () => {
    render(<VideoPlayer {...defaultProps} />);
    const video = document.querySelector("video")!;
    expect(video).toHaveAttribute("src", defaultProps.blobUrl);
  });

  it("shows the blob name", () => {
    render(<VideoPlayer {...defaultProps} />);
    expect(screen.getByText("test.mp4")).toBeInTheDocument();
  });

  it("displays the blob URL in the URL bar", () => {
    render(<VideoPlayer {...defaultProps} />);
    expect(screen.getByText(defaultProps.blobUrl)).toBeInTheDocument();
  });

  it("copy button writes the URL to the clipboard", async () => {
    render(<VideoPlayer {...defaultProps} />);
    await userEvent.click(screen.getByRole("button", { name: "Copy" }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(defaultProps.blobUrl);
  });

  it("copy button shows Copied! after click", async () => {
    render(<VideoPlayer {...defaultProps} />);
    await userEvent.click(screen.getByRole("button", { name: "Copy" }));
    expect(screen.getByRole("button", { name: "Copied!" })).toBeInTheDocument();
  });

  it("back button calls onClose", async () => {
    const onClose = vi.fn();
    render(<VideoPlayer {...defaultProps} onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: /back/i }));
    expect(onClose).toHaveBeenCalled();
  });

  it("shows fallback error message on generic video error", () => {
    render(<VideoPlayer {...defaultProps} />);
    triggerVideoError(document.querySelector("video")!);
    expect(screen.getByText("Failed to load video.")).toBeInTheDocument();
  });

  it("shows expired-blob message when networkState is NETWORK_NO_SOURCE", () => {
    render(<VideoPlayer {...defaultProps} />);
    triggerVideoError(document.querySelector("video")!, { networkState: 3 });
    expect(screen.getByText(/blob may have expired or been deleted/)).toBeInTheDocument();
  });

  it("shows network error message for MEDIA_ERR_NETWORK", () => {
    render(<VideoPlayer {...defaultProps} />);
    triggerVideoError(document.querySelector("video")!, { error: { code: 2 } });
    expect(screen.getByText(/Network error while loading video/)).toBeInTheDocument();
  });

  it("shows decode error message for MEDIA_ERR_DECODE", () => {
    render(<VideoPlayer {...defaultProps} />);
    triggerVideoError(document.querySelector("video")!, { error: { code: 3 } });
    expect(screen.getByText(/Video format not supported/)).toBeInTheDocument();
  });

  it("Try again button clears the error and remounts the video", async () => {
    render(<VideoPlayer {...defaultProps} />);
    triggerVideoError(document.querySelector("video")!);
    expect(screen.getByText("Failed to load video.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(document.querySelector("video")).toBeInTheDocument();
    expect(screen.queryByText("Failed to load video.")).not.toBeInTheDocument();
  });
});
