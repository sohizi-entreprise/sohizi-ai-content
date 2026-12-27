import * as DropdownMenu from "@radix-ui/react-dropdown-menu"
import { Chip } from "./chip"
import { Icon } from "./icon"
import { cn } from "./lib/utils"
import type { IconName } from "./icon"

export interface ChipMenuOption<TValue extends string> {
  value: TValue
  label: string
  helper?: string
  iconName?: IconName
}

export interface ChipMenuProps<TValue extends string> {
  className?: string
  label: string
  iconName: IconName
  value: TValue
  options: Array<ChipMenuOption<TValue>>
  onValueChange: (value: TValue) => void
  menuLabel?: string
  align?: "start" | "center" | "end"
}

export function ChipMenu<TValue extends string>({
  className,
  label,
  iconName,
  value,
  options,
  onValueChange,
  menuLabel,
  align = "start",
}: ChipMenuProps<TValue>) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Chip
          label={label}
          icon={<Icon name={iconName} size={14} />}
          opensMenu
          className={cn(
            "data-[state=open]:border-border-strong data-[state=open]:bg-surface-3 data-[state=open]:text-text-primary",
            className,
          )}
        />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align={align}
          sideOffset={8}
          collisionPadding={12}
          className="shadow-float z-50 flex min-w-60 flex-col gap-0.5 rounded-lg border border-border-strong bg-surface-3 p-1.5 text-text-primary"
        >
          {menuLabel ? (
            <DropdownMenu.Label className="px-3 pt-1.5 pb-1 text-[0.75rem] leading-4 font-medium tracking-[0.0015rem] text-text-tertiary">
              {menuLabel}
            </DropdownMenu.Label>
          ) : null}
          <DropdownMenu.RadioGroup
            value={value}
            onValueChange={(next) => {
              const match = options.find((option) => option.value === next)
              if (match) onValueChange(match.value)
            }}
          >
            {options.map((option) => (
              <DropdownMenu.RadioItem
                key={option.value}
                value={option.value}
                className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 outline-none select-none data-highlighted:bg-surface-hover data-[state=checked]:bg-surface-selected"
              >
                {option.iconName ? (
                  <Icon
                    name={option.iconName}
                    size={18}
                    className="shrink-0 text-text-secondary"
                  />
                ) : null}
                <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
                  <span className="w-full truncate text-[0.875rem] leading-5 font-medium">
                    {option.label}
                  </span>
                  {option.helper ? (
                    <span className="w-full truncate text-[0.8125rem] leading-4.5 text-text-secondary">
                      {option.helper}
                    </span>
                  ) : null}
                </span>
                <DropdownMenu.ItemIndicator>
                  <Icon
                    name="check"
                    size={16}
                    className="shrink-0 text-text-fire"
                  />
                </DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
