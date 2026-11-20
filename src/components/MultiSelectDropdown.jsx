import React, { useState } from 'react';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Check, ChevronDown, Plus, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function MultiSelectDropdown({
  options = [],
  groups = [],
  value = [],
  onChange,
  otherMax = 0,
  placeholder = 'Select...',
}) {
  const [open, setOpen] = useState(false);
  const [customInput, setCustomInput] = useState('');
  const [query, setQuery] = useState('');

  const optionLabels = options.map((o) => o.label);
  const customCount = value.filter((v) => !optionLabels.includes(v)).length;
  const otherRemaining = otherMax - customCount;

  const q = query.trim().toLowerCase();
  const matches = (label) => !q || label.toLowerCase().includes(q);

  const toggle = (label) => {
    if (value.includes(label)) onChange(value.filter((v) => v !== label));
    else onChange([...value, label]);
  };

  const addCustom = () => {
    const v = customInput.trim();
    if (!v || value.includes(v) || otherRemaining <= 0) return;
    onChange([...value, v]);
    setCustomInput('');
  };

  return (
    <div className="space-y-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" role="combobox" type="button" className="w-full justify-between font-normal">
            {value.length ? `${value.length} selected` : placeholder}
            <ChevronDown className="w-4 h-4 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
          <div className="flex flex-col">
            <div className="border-b px-2 py-2">
              <input
                className="w-full h-8 text-sm outline-none bg-transparent placeholder:text-muted-foreground"
                placeholder="Search..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div className="max-h-60 overflow-y-auto overscroll-contain p-1">
              {groups.map((g) => {
                const items = options.filter((o) => o.group === g && matches(o.label));
                if (items.length === 0) return null;
                return (
                  <div key={g} className="pt-1">
                    <div className="px-2 pb-1 text-xs font-medium text-muted-foreground">{g}</div>
                    {items.map((o) => (
                      <button
                        key={o.label}
                        type="button"
                        onClick={() => toggle(o.label)}
                        className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-left hover:bg-accent"
                      >
                        <Check className={cn('w-4 h-4', value.includes(o.label) ? 'opacity-100' : 'opacity-0')} />
                        {o.label}
                      </button>
                    ))}
                  </div>
                );
              })}
              {groups.every((g) => options.filter((o) => o.group === g && matches(o.label)).length === 0) && (
                <div className="py-6 text-center text-sm text-muted-foreground">No options found.</div>
              )}
            </div>
            {otherMax > 0 && (
              <div className="border-t p-2">
                <div className="flex items-center gap-2">
                  <input
                    className="flex-1 h-9 rounded-md border border-input bg-transparent px-2 text-sm outline-none placeholder:text-muted-foreground disabled:opacity-50"
                    placeholder={otherRemaining > 0 ? `Add custom (${otherRemaining} left)` : 'Custom limit reached'}
                    value={customInput}
                    disabled={otherRemaining <= 0}
                    onChange={(e) => setCustomInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustom();
                      }
                    }}
                  />
                  <Button size="sm" type="button" onClick={addCustom} disabled={otherRemaining <= 0 || !customInput.trim()}>
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        </PopoverContent>
      </Popover>
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((v) => (
            <span key={v} className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full bg-neutral-100 text-neutral-700">
              {v}
              <button type="button" onClick={() => toggle(v)} className="opacity-60 hover:opacity-100">
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}