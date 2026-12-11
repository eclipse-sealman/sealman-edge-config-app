import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { CorePermissionsEditor } from "./CorePermissionsEditor";

function Harness({ initial }: { initial?: string[] }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <CorePermissionsEditor value={value} onChange={setValue} />
      <output data-testid="value">{JSON.stringify(value ?? null)}</output>
    </>
  );
}

const value = () => JSON.parse(screen.getByTestId("value").textContent ?? "null");

describe("core permissions editor", () => {
  it("leaves an empty list, not an unset field, when the last permission is turned off", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(value()).toBeNull();
    await user.click(screen.getByRole("switch", { name: /device\.endpoint\.read/ }));
    await user.click(screen.getByRole("switch", { name: /device\.read/ }));
    expect(value()).toEqual(["device.read", "device.endpoint.read"]);
    await user.click(screen.getByRole("switch", { name: /device\.read/ }));
    await user.click(screen.getByRole("switch", { name: /device\.endpoint\.read/ }));
    expect(value()).toEqual([]);
  });

  it("shows a permission that the API does not grant, so it can be removed", async () => {
    const user = userEvent.setup();
    render(<Harness initial={["device.delete"]} />);
    await user.click(screen.getByRole("switch", { name: /device\.delete/ }));
    expect(value()).toEqual([]);
  });
});
