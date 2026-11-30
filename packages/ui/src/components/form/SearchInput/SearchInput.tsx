'use client';

import type { ChangeEvent, CSSProperties } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FaMagnifyingGlass } from 'react-icons/fa6';

import { TextInput } from '../TextInput/TextInput';

export type SearchInputProps = {
  clearButtonAriaLabel: string;
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
  onSearch: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  readOnly?: boolean;
  className?: string;
  style?: CSSProperties;
  id?: string;
  /** Shown on mount. A seeded value does not call `onSearch` until the field changes. */
  initialValue?: string;
  name?: string;
  autoFocus?: boolean;
  tabIndex?: number;
  'aria-label'?: string;
  'aria-describedby'?: string;
};

export function SearchInput({
  clearButtonAriaLabel,
  onChange,
  onSearch,
  placeholder,
  disabled = false,
  readOnly = false,
  className,
  style,
  id,
  initialValue,
  name,
  autoFocus,
  tabIndex,
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
}: SearchInputProps) {
  const [inputValue, setInputValue] = useState<string | null>(initialValue ?? null);
  const debounceTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSearchedRef = useRef<string | null>(initialValue ?? null);
  const onSearchRef = useRef(onSearch);
  onSearchRef.current = onSearch;

  useEffect(() => {
    if (inputValue === null || inputValue === lastSearchedRef.current) {
      return;
    }

    if (debounceTimeout.current) {
      clearTimeout(debounceTimeout.current);
    }
    debounceTimeout.current = setTimeout(() => {
      lastSearchedRef.current = inputValue;
      onSearchRef.current(inputValue);
    }, 1000);
    return () => {
      if (debounceTimeout.current) {
        clearTimeout(debounceTimeout.current);
      }
    };
  }, [inputValue]);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value);
    onChange?.(e);
  };

  const handleButtonClick = useCallback(() => {
    if (debounceTimeout.current) {
      clearTimeout(debounceTimeout.current);
    }
    if (inputValue === null) {
      return;
    }
    lastSearchedRef.current = inputValue;
    onSearchRef.current(inputValue);
  }, [inputValue]);

  const handleClear = useCallback(() => {
    if (debounceTimeout.current) {
      clearTimeout(debounceTimeout.current);
    }
    lastSearchedRef.current = '';
    setInputValue('');
    onSearchRef.current('');
  }, []);

  return (
    <TextInput
      value={inputValue ?? ''}
      onChange={handleChange}
      placeholder={placeholder}
      disabled={disabled}
      readOnly={readOnly}
      className={className}
      style={style}
      id={id}
      name={name}
      autoFocus={autoFocus}
      tabIndex={tabIndex}
      aria-label={ariaLabel}
      aria-describedby={ariaDescribedBy}
      clearButton={{ ariaLabel: clearButtonAriaLabel, onClear: handleClear }}
      buttonIcon={{
        position: 'start',
        icon: <FaMagnifyingGlass />,
        onClick: handleButtonClick,
      }}
      type="text"
    />
  );
}
