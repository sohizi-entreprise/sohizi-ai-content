import * as DropdownMenu from "@radix-ui/react-dropdown-menu"
import { Button } from "./button"
import { Icon } from "./icon"
import type { ButtonVariant } from "./button"
import type { IconName } from "./icon"

export interface ActionMenuOption<TValue extends string> {
  value: TValue
  label: string
  iconName: IconName
}

export interface ActionMenuProps<TValue extends string> {
  label: string
  iconName: IconName
  variant?: ButtonVariant
  options: Array<ActionMenuOption<TValue>>
  onSelect: (value: TValue) => void
}

/** A button that opens a menu of actions, unlike `ChipMenu`, which picks a value. */
export function ActionMenu<TValue extends string>({
  label,
  iconName,
  variant = "Dark",
  options,
  onSelect,
}: ActionMenuProps<TValue>) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button
          variant={variant}
          label={label}
          lead={<Icon name={iconName} size={16} />}
          trail={<Icon name="chevron-down" size={14} />}
        />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          className="shadow-float z-50 flex min-w-48 flex-col gap-0.5 rounded-lg border border-border-strong bg-surface-3 p-1.5 text-text-primary"
        >
          {options.map((option) => (
            <DropdownMenu.Item
              key={option.value}
              onSelect={() => onSelect(option.value)}
              className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-[0.875rem] leading-5 font-medium outline-none select-none data-highlighted:bg-surface-hover"
            >
              <Icon
                name={option.iconName}
                size={18}
                className="shrink-0 text-text-secondary"
              />
              {option.label}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
