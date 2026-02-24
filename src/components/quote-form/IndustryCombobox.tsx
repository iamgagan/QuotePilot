"use client";

// IndustryCombobox — searchable industry dropdown built with shadcn Popover + Command.
// Receives value/onChange/onBlur from a parent FormField render prop.
// Does NOT own form state — acts as a controlled combobox widget.

import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { INDUSTRIES } from "@/lib/constants/industries";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface IndustryComboboxProps {
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
}

export function IndustryCombobox({ value, onChange, onBlur }: IndustryComboboxProps) {
  const [open, setOpen] = useState(false);

  const handleSelect = (selected: string) => {
    onChange(selected);
    setOpen(false);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    // Trigger onBlur validation when popover closes after an interaction
    if (!nextOpen) {
      onBlur();
    }
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between font-normal"
        >
          <span className={cn(!value && "text-muted-foreground")}>
            {value || "Select industry..."}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
        <Command>
          <CommandInput placeholder="Search industries..." />
          <CommandList>
            <CommandEmpty>No industry found.</CommandEmpty>
            <CommandGroup>
              {INDUSTRIES.map((industry) => (
                <CommandItem
                  key={industry}
                  value={industry}
                  onSelect={handleSelect}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      value === industry ? "opacity-100" : "opacity-0"
                    )}
                  />
                  {industry}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
