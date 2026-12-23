// shadcn/ui Button adapted to the workspace palette.
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";

const variants = cva("justify-center rounded-xl px-4 py-3 font-semibold", {
  variants: {
    variant: {
      default: "bg-[#d95353] text-white hover:bg-[#b73339]",
      ghost: "hover:bg-[var(--active)]",
    },
  },
  defaultVariants: { variant: "default" },
});
export function Button({
  variant,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof variants> & { asChild?: boolean }) {
  const Component = asChild ? Slot.Root : "button";
  return (
    <Component
      data-slot="button"
      className={variants({ variant })}
      {...props}
    />
  );
}
