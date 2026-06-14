import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mockUseWallet = vi.hoisted(() => vi.fn());

vi.mock("@aptos-labs/wallet-adapter-react", () => ({
  useWallet: () => mockUseWallet(),
}));

import { WalletConnect } from "../components/WalletConnect";

const makeWallet = (overrides = {}) => ({
  connected: false,
  account: null,
  connect: vi.fn(),
  disconnect: vi.fn(),
  wallets: [],
  ...overrides,
});

describe("WalletConnect", () => {
  beforeEach(() => {
    mockUseWallet.mockReturnValue(makeWallet());
  });

  it("shows Connect Wallet button when disconnected", () => {
    render(<WalletConnect />);
    expect(screen.getByRole("button", { name: "Connect Wallet" })).toBeInTheDocument();
  });

  it("opens dropdown when Connect Wallet is clicked", async () => {
    render(<WalletConnect />);
    await userEvent.click(screen.getByRole("button", { name: "Connect Wallet" }));
    expect(screen.getByText("No wallets detected")).toBeInTheDocument();
  });

  it("lists available wallets in dropdown", async () => {
    mockUseWallet.mockReturnValue(
      makeWallet({ wallets: [{ name: "Petra", icon: "data:image/png;base64,abc" }] })
    );
    render(<WalletConnect />);
    await userEvent.click(screen.getByRole("button", { name: "Connect Wallet" }));
    expect(screen.getByText("Petra")).toBeInTheDocument();
  });

  it("calls connect with wallet name and closes dropdown on wallet click", async () => {
    const connect = vi.fn();
    mockUseWallet.mockReturnValue(
      makeWallet({ connect, wallets: [{ name: "Petra", icon: "data:image/png;base64,abc" }] })
    );
    render(<WalletConnect />);
    await userEvent.click(screen.getByRole("button", { name: "Connect Wallet" }));
    await userEvent.click(screen.getByText("Petra"));
    expect(connect).toHaveBeenCalledWith("Petra");
    expect(screen.queryByText("Petra")).not.toBeInTheDocument();
  });

  it("closes dropdown when clicking outside", async () => {
    render(<WalletConnect />);
    await userEvent.click(screen.getByRole("button", { name: "Connect Wallet" }));
    expect(screen.getByText("No wallets detected")).toBeInTheDocument();
    await userEvent.click(document.body);
    expect(screen.queryByText("No wallets detected")).not.toBeInTheDocument();
  });

  it("shows shortened address when connected", () => {
    mockUseWallet.mockReturnValue(
      makeWallet({
        connected: true,
        account: { address: { toString: () => "0x1234567890abcdef" } },
      })
    );
    render(<WalletConnect />);
    expect(screen.getByText("0x1234…cdef")).toBeInTheDocument();
  });

  it("shows Disconnect button when connected", () => {
    mockUseWallet.mockReturnValue(
      makeWallet({
        connected: true,
        account: { address: { toString: () => "0x1234567890abcdef" } },
      })
    );
    render(<WalletConnect />);
    expect(screen.getByRole("button", { name: "Disconnect" })).toBeInTheDocument();
  });

  it("calls disconnect when Disconnect is clicked", async () => {
    const disconnect = vi.fn();
    mockUseWallet.mockReturnValue(
      makeWallet({
        connected: true,
        account: { address: { toString: () => "0x1234567890abcdef" } },
        disconnect,
      })
    );
    render(<WalletConnect />);
    await userEvent.click(screen.getByRole("button", { name: "Disconnect" }));
    expect(disconnect).toHaveBeenCalled();
  });
});
