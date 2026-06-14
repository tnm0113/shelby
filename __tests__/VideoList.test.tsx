import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mockUseWallet = vi.hoisted(() => vi.fn());
const mockUseAccountBlobs = vi.hoisted(() => vi.fn());
const mockSignAndSubmitTransaction = vi.hoisted(() => vi.fn());
const mockWaitForTransaction = vi.hoisted(() => vi.fn());
const mockRefetch = vi.hoisted(() => vi.fn());

vi.mock("@aptos-labs/wallet-adapter-react", () => ({
  useWallet: () => mockUseWallet(),
}));

vi.mock("@shelby-protocol/react", () => ({
  useAccountBlobs: (args: unknown) => mockUseAccountBlobs(args),
}));

vi.mock("@shelby-protocol/sdk/browser", () => ({
  ShelbyBlobClient: {
    createDeleteBlobPayload: vi.fn().mockReturnValue({}),
  },
}));

vi.mock("@aptos-labs/ts-sdk", () => ({
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Aptos: vi.fn(function(this: any) { this.waitForTransaction = mockWaitForTransaction; }),
  AptosConfig: vi.fn(function() {}),
  Network: { TESTNET: "testnet" },
}));

import { VideoList } from "../components/VideoList";

const connectedWallet = () => ({
  connected: true,
  account: { address: { toString: () => "0xabc" } },
  signAndSubmitTransaction: mockSignAndSubmitTransaction,
});

const makeBlob = (suffix: string, overrides: Partial<{ isDeleted: boolean; size: number }> = {}) => ({
  isDeleted: overrides.isDeleted ?? false,
  blobNameSuffix: suffix,
  owner: { toString: () => "0xabc" },
  name: { toString: () => `0xabc/${suffix}` },
  size: overrides.size ?? 2048,
});

const emptyResult = {
  data: undefined as unknown[],
  isLoading: false,
  error: null as Error | null,
  refetch: mockRefetch,
  isFetching: false,
};

const defaultProps = { onSelect: vi.fn(), onDeselect: vi.fn(), selected: null };

describe("VideoList", () => {
  beforeEach(() => {
    mockUseWallet.mockReturnValue(connectedWallet());
    mockUseAccountBlobs.mockReturnValue(emptyResult);
    mockSignAndSubmitTransaction.mockResolvedValue({ hash: "0xtx" });
    mockWaitForTransaction.mockResolvedValue({});
    mockRefetch.mockResolvedValue(undefined);
  });

  it("renders nothing when not connected", () => {
    mockUseWallet.mockReturnValue({ connected: false, account: null, signAndSubmitTransaction: vi.fn() });
    const { container } = render(<VideoList {...defaultProps} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows skeleton cards while loading", () => {
    mockUseAccountBlobs.mockReturnValue({ ...emptyResult, isLoading: true });
    render(<VideoList {...defaultProps} />);
    expect(document.querySelector(".animate-pulse")).toBeInTheDocument();
  });

  it("shows error message when fetch fails", () => {
    mockUseAccountBlobs.mockReturnValue({ ...emptyResult, error: new Error("RPC unavailable") });
    render(<VideoList {...defaultProps} />);
    expect(screen.getByText(/Failed to load videos: RPC unavailable/)).toBeInTheDocument();
  });

  it("shows empty state when there are no blobs", () => {
    mockUseAccountBlobs.mockReturnValue({ ...emptyResult, data: [] });
    render(<VideoList {...defaultProps} />);
    expect(screen.getByText("No video blobs found. Upload one above.")).toBeInTheDocument();
  });

  it("renders video cards with names and sizes", () => {
    mockUseAccountBlobs.mockReturnValue({
      ...emptyResult,
      data: [makeBlob("clip.mp4", { size: 1024 }), makeBlob("demo.webm", { size: 2048 })],
    });
    render(<VideoList {...defaultProps} />);
    expect(screen.getByText("clip.mp4")).toBeInTheDocument();
    expect(screen.getByText("demo.webm")).toBeInTheDocument();
    expect(screen.getByText("1.0 KB")).toBeInTheDocument();
    expect(screen.getByText("2.0 KB")).toBeInTheDocument();
  });

  it("filters out deleted blobs", () => {
    mockUseAccountBlobs.mockReturnValue({
      ...emptyResult,
      data: [makeBlob("gone.mp4", { isDeleted: true }), makeBlob("alive.mp4")],
    });
    render(<VideoList {...defaultProps} />);
    expect(screen.queryByText("gone.mp4")).not.toBeInTheDocument();
    expect(screen.getByText("alive.mp4")).toBeInTheDocument();
  });

  it("filters out non-video blobs", () => {
    mockUseAccountBlobs.mockReturnValue({
      ...emptyResult,
      data: [makeBlob("notes.pdf"), makeBlob("video.mp4")],
    });
    render(<VideoList {...defaultProps} />);
    expect(screen.queryByText("notes.pdf")).not.toBeInTheDocument();
    expect(screen.getByText("video.mp4")).toBeInTheDocument();
  });

  it("shows video count badge", () => {
    mockUseAccountBlobs.mockReturnValue({
      ...emptyResult,
      data: [makeBlob("a.mp4"), makeBlob("b.mp4")],
    });
    render(<VideoList {...defaultProps} />);
    expect(screen.getByText("2")).toBeInTheDocument();
  });

  it("calls onSelect with name and account when Play is clicked", async () => {
    const onSelect = vi.fn();
    mockUseAccountBlobs.mockReturnValue({ ...emptyResult, data: [makeBlob("video.mp4")] });
    render(<VideoList {...defaultProps} onSelect={onSelect} />);
    await userEvent.click(screen.getByRole("button", { name: "▶ Play" }));
    expect(onSelect).toHaveBeenCalledWith({ name: "video.mp4", account: "0xabc" });
  });

  it("shows Playing label for the selected blob", () => {
    mockUseAccountBlobs.mockReturnValue({ ...emptyResult, data: [makeBlob("video.mp4")] });
    render(
      <VideoList
        {...defaultProps}
        selected={{ name: "video.mp4", account: "0xabc" }}
      />
    );
    expect(screen.getByRole("button", { name: "▶ Playing" })).toBeInTheDocument();
  });

  it("shows delete confirm dialog when trash icon is clicked", async () => {
    mockUseAccountBlobs.mockReturnValue({ ...emptyResult, data: [makeBlob("video.mp4")] });
    render(<VideoList {...defaultProps} />);
    await userEvent.click(screen.getByTitle("Delete video"));
    expect(screen.getByText("Delete?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirm" })).toBeInTheDocument();
  });

  it("Cancel dismisses the confirm dialog", async () => {
    mockUseAccountBlobs.mockReturnValue({ ...emptyResult, data: [makeBlob("video.mp4")] });
    render(<VideoList {...defaultProps} />);
    await userEvent.click(screen.getByTitle("Delete video"));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByText("Delete?")).not.toBeInTheDocument();
  });

  it("Confirm delete submits a transaction and refetches", async () => {
    mockUseAccountBlobs.mockReturnValue({ ...emptyResult, data: [makeBlob("video.mp4")] });
    render(<VideoList {...defaultProps} />);
    await userEvent.click(screen.getByTitle("Delete video"));
    await userEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await waitFor(() => {
      expect(mockSignAndSubmitTransaction).toHaveBeenCalled();
      expect(mockRefetch).toHaveBeenCalled();
    });
  });

  it("calls onDeselect when the currently-playing blob is deleted", async () => {
    const onDeselect = vi.fn();
    mockUseAccountBlobs.mockReturnValue({ ...emptyResult, data: [makeBlob("video.mp4")] });
    render(
      <VideoList
        {...defaultProps}
        onDeselect={onDeselect}
        selected={{ name: "video.mp4", account: "0xabc" }}
      />
    );
    await userEvent.click(screen.getByTitle("Delete video"));
    await userEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(onDeselect).toHaveBeenCalled());
  });

  it("shows delete error message when transaction fails", async () => {
    mockSignAndSubmitTransaction.mockRejectedValue(new Error("gas limit exceeded"));
    mockUseAccountBlobs.mockReturnValue({ ...emptyResult, data: [makeBlob("video.mp4")] });
    render(<VideoList {...defaultProps} />);
    await userEvent.click(screen.getByTitle("Delete video"));
    await userEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await screen.findByText(/Delete failed: gas limit exceeded/);
  });
});
