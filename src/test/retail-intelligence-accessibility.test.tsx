import { cleanup, render, screen } from "@testing-library/react";
import type { AnchorHTMLAttributes } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/lib/language";
import { WorkspaceProvider } from "@/lib/grozi-state";
import { RetailIntelligencePage } from "@/components/grozi/retail-intelligence-page";
import { axe } from "jest-axe";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href="#" {...props}>
      {children}
    </a>
  ),
}));

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("Autonomous Store Manager accessibility", () => {
  it("exposes named controls, live status, headings, and action buttons", async () => {
    const { container } = render(
      <LanguageProvider>
        <WorkspaceProvider>
          <RetailIntelligencePage />
        </WorkspaceProvider>
      </LanguageProvider>,
    );

    expect(await screen.findByRole("heading", { name: /Autonomous Store Manager/i })).toBeTruthy();
    expect(screen.getByRole("status")).toHaveTextContent(/Online|Offline-first mode/);
    expect(screen.getByLabelText(/Authorised WhatsApp chat export/i)).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: /authorised to process/i })).toBeTruthy();
    expect(screen.getByLabelText(/Purchase order for receiving check/i)).toBeTruthy();
    expect(screen.getByLabelText(/Delivery receipt lines/i)).toBeTruthy();
    expect(screen.getByLabelText(/Supplier invoice lines/i)).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /^Accept$/i }).length).toBeGreaterThan(0);
    const accessibility = await axe(container);
    expect(accessibility.violations).toEqual([]);
  });
});
