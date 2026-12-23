import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import DefaultScanPortsCard from "../DefaultScanPortsCard";

const mocks = vi.hoisted(() => ({ add: vi.fn(), refetch: vi.fn(), error: vi.fn() }));

vi.mock("react-toastify", () => ({ toast: { error: mocks.error } }));
vi.mock("@/generated/edge-administration/hooks/network/useGetDefaultScanPorts", () => ({
  default: () => ({ data: [80], refetch: mocks.refetch }),
}));
vi.mock("@/generated/edge-administration/hooks/network/usePostDefaultScanPort", () => ({
  default: () => ({ postDefaultScanPort: mocks.add, isPending: false }),
}));
vi.mock("@/generated/edge-administration/hooks/network/useDeleteDefaultScanPort", () => ({
  default: () => ({ deleteDefaultScanPort: vi.fn() }),
}));

describe("default scan ports", () => {
  beforeEach(() => {
    mocks.add.mockReset().mockResolvedValue(undefined);
    mocks.refetch.mockReset().mockResolvedValue(undefined);
    mocks.error.mockReset();
  });

  it("accepts only digits without number spinner controls", () => {
    render(<DefaultScanPortsCard />);
    const input = screen.getByRole("textbox", { name: "Port number" });
    expect(input).toHaveAttribute("inputmode", "numeric");
    for (const invalid of ["3e5", "-1", "3.5", "+80"]) {
      fireEvent.change(input, { target: { value: invalid } });
      expect(input).toHaveValue("");
    }
    fireEvent.change(input, { target: { value: "65535" } });
    expect(input).toHaveValue("65535");
  });

  it("rejects out-of-range values and adds valid ports", async () => {
    const user = userEvent.setup();
    render(<DefaultScanPortsCard />);
    const input = screen.getByRole("textbox", { name: "Port number" });
    for (const invalid of ["0", "65536"]) {
      await user.clear(input);
      await user.type(input, invalid);
      await user.click(screen.getByRole("button", { name: "Add port" }));
      expect(mocks.add).not.toHaveBeenCalled();
      expect(mocks.error).toHaveBeenLastCalledWith("Enter a valid port (1-65535)");
    }
    await user.clear(input);
    await user.type(input, "65535{Enter}");
    await waitFor(() => expect(mocks.add).toHaveBeenCalledWith({ port: 65535 }));
    expect(mocks.refetch).toHaveBeenCalled();
  });
});
