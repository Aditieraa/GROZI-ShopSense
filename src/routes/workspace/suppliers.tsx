import { createFileRoute } from "@tanstack/react-router";
import { SuppliersPage } from "@/components/grozi/pages";
export const Route = createFileRoute("/workspace/suppliers")({ component: SuppliersPage });
