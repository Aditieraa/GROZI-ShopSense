import js from "@eslint/js";
import eslintPluginPrettier from "eslint-plugin-prettier/recommended";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", ".output", ".vinxi", ".oj-cache", ".tanstack", ".wrangler", "coverage"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "server-only",
              message:
                "TanStack Start does not use the Next.js `server-only` package. Rename the module to `*.server.ts` or mark it with `@tanstack/react-start/server-only`.",
            },
          ],
        },
      ],
      "react-refresh/only-export-components": [
        "warn",
        {
          allowConstantExport: true,
          allowExportNames: [
            "chartTooltip",
            "downloadTextFile",
            "Badge",
            "badgeVariants",
            "Button",
            "buttonVariants",
            "Toggle",
            "toggleVariants",
            "navigationMenuTriggerStyle",
            "useLanguage",
            "LanguageProvider",
            "useWorkspace",
            "WorkspaceProvider",
            "useFormField",
            "Form",
            "FormItem",
            "FormLabel",
            "FormControl",
            "FormDescription",
            "FormMessage",
            "FormField",
            "NavigationMenu",
            "NavigationMenuList",
            "NavigationMenuItem",
            "NavigationMenuContent",
            "NavigationMenuTrigger",
            "NavigationMenuLink",
            "NavigationMenuIndicator",
            "NavigationMenuViewport",
            "Sidebar",
            "SidebarContent",
            "SidebarFooter",
            "SidebarGroup",
            "SidebarGroupAction",
            "SidebarGroupContent",
            "SidebarGroupLabel",
            "SidebarHeader",
            "SidebarInput",
            "SidebarInset",
            "SidebarMenu",
            "SidebarMenuAction",
            "SidebarMenuBadge",
            "SidebarMenuButton",
            "SidebarMenuItem",
            "SidebarMenuSkeleton",
            "SidebarMenuSub",
            "SidebarMenuSubButton",
            "SidebarMenuSubItem",
            "SidebarProvider",
            "SidebarRail",
            "SidebarSeparator",
            "SidebarTrigger",
            "useSidebar",
          ],
        },
      ],
      "@typescript-eslint/no-unused-vars": "off",
    },
  },
  eslintPluginPrettier,
);
