import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import AppHeader from "./AppHeader";

vi.mock("@/auth", () => ({ useAuth: () => ({ user: { name: "Test User" } }) }));
vi.mock("@/features/Appearance/appearanceStore", () => ({ useActiveBranding: () => ({}) }));
vi.mock("../Auth/SignOutButton", () => ({ default: () => null }));

describe("AppHeader", () => {
  it("links to documentation and help", () => {
    render(<MemoryRouter><AppHeader /></MemoryRouter>);
    expect(screen.getByRole("link", { name: "Docs" })).toHaveAttribute("href", "https://docs.iot.gea.com/");
    expect(screen.getByRole("link", { name: "Help" })).toHaveAttribute("href", "https://geagroup.atlassian.net/servicedesk/customer/portal/303");
    for (const name of ["Docs", "Help"]) {
      expect(screen.getByRole("link", { name })).toHaveAttribute("target", "_blank");
      expect(screen.getByRole("link", { name })).toHaveAttribute("rel", "noopener noreferrer");
    }
  });
});
