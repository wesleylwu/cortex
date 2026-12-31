import { DropdownMenu, Tooltip } from "radix-ui";

export function ViewTabs({
  options,
  value,
  change,
  children,
}: {
  options: string[];
  value: string;
  change: (value: string) => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="tabs flex-wrap">
      {options.map((option) => (
        <button
          key={option}
          aria-pressed={value === option}
          onClick={() => change(option)}
        >
          {option}
        </button>
      ))}
      {children}
    </div>
  );
}

export function ActionMenu({
  children,
  items,
}: {
  children: React.ReactElement;
  items: { label: string; select: () => void }[];
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{children}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="action-menu"
          sideOffset={8}
          collisionPadding={8}
        >
          {items.map((item) => (
            <DropdownMenu.Item key={item.label} onSelect={item.select}>
              {item.label}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

export function IconAction({
  label,
  ...props
}: React.ComponentProps<"button"> & { label: string }) {
  return (
    <Tooltip.Provider delayDuration={400}>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <button aria-label={label} {...props} />
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content className="hint" sideOffset={6}>
            {label}
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  );
}
