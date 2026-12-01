import * as Menu from "@radix-ui/react-dropdown-menu";
import type { ReactNode } from "react";

export function DropdownMenu({
  trigger,
  children,
  align = "end",
}: {
  trigger: ReactNode;
  children: ReactNode;
  align?: "start" | "end";
}) {
  return (
    <Menu.Root>
      <Menu.Trigger asChild>{trigger}</Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className="dropdown-content" sideOffset={8} align={align}>
          {children}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
export function DropdownItem({
  children,
  onSelect,
  destructive = false,
}: {
  children: ReactNode;
  onSelect?: () => void;
  destructive?: boolean;
}) {
  return (
    <Menu.Item className={`dropdown-item ${destructive ? "destructive" : ""}`} onSelect={onSelect}>
      {children}
    </Menu.Item>
  );
}
export const DropdownSeparator = Menu.Separator;
