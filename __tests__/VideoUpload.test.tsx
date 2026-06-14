import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mockSignAndSubmitTransaction = vi.hoisted(() => vi.fn());
const mockUseWallet = vi.hoisted(() => vi.fn());
const mockPutBlob = vi.hoisted(() => vi.fn());
const mockUseShelbyClient = vi.hoisted(() => vi.fn());
const mockGenerateCommitments = vi.hoisted(() => vi.fn());
const mockCreateDefaultErasureCodingProvider = vi.hoisted(() => vi.fn());
const mockWaitForTransaction = vi.hoisted(() => vi.fn());

vi.mock("@aptos-labs/wallet-adapter-react", () => ({
  useWallet: () => mockUseWallet(),
}));

vi.mock("@shelby-protocol/react", () => ({
  useShelbyClient: () => mockUseShelbyClient(),
}));

vi.mock("@shelby-protocol/sdk/browser", () => ({
  createDefaultErasureCodingProvider: mockCreateDefaultErasureCodingProvider,
  generateCommitments: mockGenerateCommitments,
  expectedTotalChunksets: vi.fn().mockReturnValue(1),
  ShelbyBlobClient: {
    createRegisterBlobPayload: vi.fn().mockReturnValue({}),
  },
  ERASURE_CODE_PARAMS: {
    ClayCode_16Total_10Data_13Helper: { enumIndex: 0 },
  },
}));

vi.mock("@aptos-labs/ts-sdk", () => ({
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Aptos: vi.fn(function(this: any) { this.waitForTransaction = mockWaitForTransaction; }),
  AptosConfig: vi.fn(function() {}),
  Network: { TESTNET: "testnet" },
}));

import { VideoUpload } from "../components/VideoUpload";

const connectedWallet = () => ({
  connected: true,
  account: { address: { toString: () => "0xabc123" } },
  signAndSubmitTransaction: mockSignAndSubmitTransaction,
});

const makeFile = (name = "test.mp4", size?: number) => {
  const f = new File(["video"], name, { type: "video/mp4" });
  if (size !== undefined) Object.defineProperty(f, "size", { value: size });
  return f;
};

async function selectFile(file: File) {
  const input = document.querySelector('input[type="file"]')! as HTMLInputElement;
  await userEvent.upload(input, file);
}

describe("VideoUpload", () => {
  beforeEach(() => {
    mockUseWallet.mockReturnValue(connectedWallet());
    mockUseShelbyClient.mockReturnValue({ rpc: { putBlob: mockPutBlob } });
    mockCreateDefaultErasureCodingProvider.mockResolvedValue({});
    mockGenerateCommitments.mockResolvedValue({
      blob_merkle_root: "0xmerkle",
      raw_data_size: 1024,
    });
    mockSignAndSubmitTransaction.mockResolvedValue({ hash: "0xtxhash" });
    mockWaitForTransaction.mockResolvedValue({});
    mockPutBlob.mockResolvedValue(undefined);
  });

  it("renders nothing when not connected", () => {
    mockUseWallet.mockReturnValue({ connected: false, account: null, signAndSubmitTransaction: vi.fn() });
    const { container } = render(<VideoUpload />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing when account is null", () => {
    mockUseWallet.mockReturnValue({ connected: true, account: null, signAndSubmitTransaction: vi.fn() });
    const { container } = render(<VideoUpload />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows Choose file button and disabled upload button initially", () => {
    render(<VideoUpload />);
    expect(screen.getByRole("button", { name: "Choose file" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Upload to Shelby" })).toBeDisabled();
  });

  it("shows filename and enables upload after file selection", async () => {
    render(<VideoUpload />);
    await selectFile(makeFile("myvideo.mp4"));
    expect(screen.getByText("myvideo.mp4")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Upload to Shelby" })).not.toBeDisabled();
  });

  it("shows size warning for files over 100 MB", async () => {
    render(<VideoUpload />);
    await selectFile(makeFile("big.mp4", 101 * 1024 * 1024));
    expect(screen.getByText(/may be slow on testnet/)).toBeInTheDocument();
  });

  it("no size warning for files under 100 MB", async () => {
    render(<VideoUpload />);
    await selectFile(makeFile("small.mp4", 50 * 1024 * 1024));
    expect(screen.queryByText(/may be slow on testnet/)).not.toBeInTheDocument();
  });

  it("shows Done after successful upload", async () => {
    render(<VideoUpload />);
    await selectFile(makeFile());
    await userEvent.click(screen.getByRole("button", { name: "Upload to Shelby" }));
    await screen.findByText("✓ Done!");
  });

  it("shows blob URL link after successful upload", async () => {
    render(<VideoUpload />);
    await selectFile(makeFile("clip.mp4"));
    await userEvent.click(screen.getByRole("button", { name: "Upload to Shelby" }));
    await screen.findByText("✓ Done!");
    expect(screen.getByRole("link", { name: "View blob" })).toBeInTheDocument();
  });

  it("shows rejected error and retry button when wallet rejects", async () => {
    mockSignAndSubmitTransaction.mockRejectedValue(new Error("User rejected the request"));
    render(<VideoUpload />);
    await selectFile(makeFile());
    await userEvent.click(screen.getByRole("button", { name: "Upload to Shelby" }));
    await screen.findByText(/Transaction rejected in wallet\./);
    expect(screen.getByRole("button", { name: /Retry registration/ })).toBeInTheDocument();
  });

  it("shows faucet links for funding errors", async () => {
    mockSignAndSubmitTransaction.mockRejectedValue(new Error("Insufficient balance"));
    render(<VideoUpload />);
    await selectFile(makeFile());
    await userEvent.click(screen.getByRole("button", { name: "Upload to Shelby" }));
    await screen.findByText(/Insufficient funds/);
    expect(screen.getByRole("link", { name: "Aptos Testnet Faucet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Shelby Faucet (docs)" })).toBeInTheDocument();
  });

  it("shows retry upload button when RPC upload fails", async () => {
    mockPutBlob.mockRejectedValue(new Error("Network timeout"));
    render(<VideoUpload />);
    await selectFile(makeFile());
    await userEvent.click(screen.getByRole("button", { name: "Upload to Shelby" }));
    await screen.findByText(/Network timeout/);
    expect(screen.getByRole("button", { name: /Retry upload/ })).toBeInTheDocument();
  });

  it("retry from register skips re-encoding", async () => {
    mockSignAndSubmitTransaction
      .mockRejectedValueOnce(new Error("User rejected the request"))
      .mockResolvedValue({ hash: "0xtxhash" });

    render(<VideoUpload />);
    await selectFile(makeFile());
    await userEvent.click(screen.getByRole("button", { name: "Upload to Shelby" }));
    await screen.findByText(/Transaction rejected in wallet\./);

    await userEvent.click(screen.getByRole("button", { name: /Retry registration/ }));
    await screen.findByText("✓ Done!");

    expect(mockGenerateCommitments).toHaveBeenCalledTimes(1);
  });

  it("retry from upload skips re-encoding and re-registration", async () => {
    mockPutBlob
      .mockRejectedValueOnce(new Error("Network timeout"))
      .mockResolvedValue(undefined);

    render(<VideoUpload />);
    await selectFile(makeFile());
    await userEvent.click(screen.getByRole("button", { name: "Upload to Shelby" }));
    await screen.findByText(/Network timeout/);

    await userEvent.click(screen.getByRole("button", { name: /Retry upload/ }));
    await screen.findByText("✓ Done!");

    expect(mockGenerateCommitments).toHaveBeenCalledTimes(1);
    expect(mockSignAndSubmitTransaction).toHaveBeenCalledTimes(1);
  });
});
