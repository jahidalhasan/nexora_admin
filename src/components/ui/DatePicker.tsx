import { forwardRef, type InputHTMLAttributes } from 'react';
import { Calendar } from 'lucide-react';
import { Input } from './Input';

export interface DatePickerProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: string;
  error?: string;
  hint?: string;
  mode?: 'date' | 'datetime-local';
}

export const DatePicker = forwardRef<HTMLInputElement, DatePickerProps>(function DatePicker(
  { mode = 'date', ...props },
  ref,
) {
  return (
    <Input
      ref={ref}
      type={mode}
      leftIcon={<Calendar className="h-4 w-4" />}
      {...props}
    />
  );
});
