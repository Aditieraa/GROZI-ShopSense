import { createFileRoute } from "@tanstack/react-router";
import { InventoryPage } from "@/components/grozi/pages";
export const Route = createFileRoute("/workspace/inventory")({ component: InventoryPage });
